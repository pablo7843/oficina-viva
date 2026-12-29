// Sin consola negra detrás de la ventana en la versión final.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use oficina_core::awards::{self, AWARDS, Award, Deed, Stats};
use oficina_core::lang::t;
use oficina_core::office::{Mood, Office};
use oficina_core::{git, signal, signal::Signal, watch};
use std::path::PathBuf;
use std::sync::Mutex;
use std::sync::mpsc::{Receiver, RecvTimeoutError, Sender, channel};
use std::thread;
use std::time::Instant;
use tauri::menu::{CheckMenuItem, Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{
    AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, State, WebviewWindow, WindowEvent, generate_handler,
};

#[tauri::command]
fn poke(tx: State<Sender<Signal>>) {
    // Solo falla si el hilo de la oficina ha terminado, y entonces la app se está cerrando.
    let _ = tx.send(Signal::Working);
}

/// Nombre, cómo se consigue, progreso, meta e identificador de cada logro.
type AwardRow = (&'static str, &'static str, u32, u32, &'static str);

#[tauri::command]
fn list_awards(stats: State<Mutex<Stats>>) -> Vec<AwardRow> {
    let stats = stats.lock().unwrap();
    let row = |a: &Award| {
        let (done, goal) = a.progress(&stats);
        (a.name(), a.how(), done, goal, a.id)
    };
    AWARDS.iter().map(row).collect()
}

/// Un mimo al gato o un café. Lo demás lo apunta Rust al hacerlo.
#[tauri::command]
fn treat(app: AppHandle, coffee: bool) {
    reward(&app, |s| s.did(if coffee { Deed::Coffee } else { Deed::Pet }));
}

/// Día y hora local del commit que se acaba de ver, para las rachas de días.
#[tauri::command]
fn commit_day(app: AppHandle, day: u32, hour: u32) {
    reward(&app, |s| s.commit_at(day, hour));
}

/// Puntos, aciertos y fallos arreglados.
#[tauri::command]
fn tally(stats: State<Mutex<Stats>>) -> (u32, u32, u32) {
    let stats = stats.lock().unwrap();
    let (passed, fixed) = stats.totals();
    (stats.points(), passed, fixed)
}

/// Nombre del proyecto y mensajes de los commits, o por qué no se han podido mirar.
type Today = (String, Result<Vec<String>, String>);

/// Tus commits desde `since` (medianoche, que la sabe la ventana) en cada proyecto.
#[tauri::command(async)]
fn today(since: u64) -> Result<Vec<Today>, String> {
    let rows = projects()?.into_iter();
    Ok(rows.map(|(_, name, folder)| (name, git::commits_since(folder.as_ref(), since))).collect())
}

/// Cómo han ido las pruebas automáticas en GitHub. Solo cuando pulsas «Buscar en GitHub».
#[tauri::command(async)]
fn checks(repo: String) -> Result<String, String> {
    git::checks(&git::pending(&folder_of(&repo)?)?.map(|p| p.place).unwrap_or_default())
}

fn watched() -> Result<Vec<PathBuf>, String> {
    watch::list_path().and_then(|list| watch::load(&list)).map_err(|e| e.to_string())
}

/// `.git`, nombre y carpeta de cada proyecto vigilado.
#[tauri::command(async)]
fn projects() -> Result<Vec<(String, String, String)>, String> {
    let row = |repo: PathBuf| {
        let folder = git::work_tree(&repo).unwrap_or_else(|_| repo.clone());
        let name = folder.file_name().unwrap_or(folder.as_os_str()).to_string_lossy().into_owned();
        (repo.to_string_lossy().into_owned(), name, folder.to_string_lossy().into_owned())
    };
    Ok(watched()?.into_iter().map(row).collect())
}

/// Abre el selector de carpetas del sistema. `None` si se cancela.
#[tauri::command(async)]
fn add_project(window: WebviewWindow) -> Result<Option<String>, String> {
    let picker = rfd::FileDialog::new()
        .set_title(t("Elige la carpeta del proyecto", "Choose the project folder"))
        .set_parent(&window);
    let Some(folder) = picker.pick_folder() else { return Ok(None) };
    watch::set_watched(&folder, true).map(|repo| Some(repo.to_string_lossy().into_owned()))
}

/// La página solo puede tocar proyectos que has añadido tú.
fn folder_of(repo: &str) -> Result<PathBuf, String> {
    let known = watched()?.into_iter().find(|r| r.to_string_lossy() == repo);
    git::work_tree(&known.ok_or(t("ese proyecto ya no está en la lista", "that project is no longer in the list"))?)
}

/// La celebración no sale de aquí: llega al ver el commit en el historial, como con cualquier otro.
#[tauri::command(async)]
fn commit(repo: String, branch: String, paths: Vec<String>, message: String) -> Result<(), String> {
    git::commit(&folder_of(&repo)?, &branch, &paths, &message)
}

/// Rama, último commit, destino, si allí falta la rama y los commits sin subir.
type Pending = (String, String, String, bool, Vec<(String, String)>);

/// Aparte de `changes` para que el diff no espere.
#[tauri::command(async)]
fn pending(repo: String) -> Result<Option<Pending>, String> {
    Ok(git::pending(&folder_of(&repo)?)?.map(|p| (p.branch, p.head, p.place, p.fresh, p.commits)))
}

/// Sube lo que se está viendo. `head` y `place` son los de la lista de pendientes.
#[tauri::command(async)]
fn push(app: AppHandle, repo: String, branch: String, head: String, place: String) -> Result<(), String> {
    git::push(&folder_of(&repo)?, &branch, &head, &place)?;
    reward(&app, |s| s.did(Deed::Push));
    Ok(())
}

/// Nombre, si estás en ella, si es la principal, si está aquí, si está en el servidor, commits sin subir,
/// commits por recoger, si está terminada y días desde el último commit.
type Branch = (String, bool, bool, bool, bool, usize, usize, bool, u64);

/// Rama en la que estás, todas las ramas y cuántos archivos hay sin guardar.
#[tauri::command(async)]
fn branches(repo: String) -> Result<(String, Vec<Branch>, usize), String> {
    let folder = folder_of(&repo)?;
    let status = git::status(&folder)?;
    let rows = git::branches(&folder)?
        .into_iter()
        .map(|b| (b.name, b.here, b.main, b.local, b.remote, b.ahead, b.behind, b.done, b.days));
    Ok((status.branch, rows.collect(), status.changes.len()))
}

#[tauri::command(async)]
fn switch_branch(repo: String, from: String, to: String) -> Result<(), String> {
    git::switch(&folder_of(&repo)?, &from, &to)
}

#[tauri::command(async)]
fn create_branch(app: AppHandle, repo: String, from: String, name: String) -> Result<(), String> {
    git::create(&folder_of(&repo)?, &from, &name)?;
    reward(&app, |s| s.did(Deed::Branch));
    Ok(())
}

/// Solo cuando lo pides: la app no se conecta sola.
#[tauri::command(async)]
fn fetch(repo: String) -> Result<(), String> {
    git::fetch(&folder_of(&repo)?)
}

#[tauri::command(async)]
fn pull(app: AppHandle, repo: String, branch: String) -> Result<usize, String> {
    let count = git::pull(&folder_of(&repo)?, &branch)?;
    if count > 0 {
        reward(&app, |s| s.did(Deed::Pull));
    }
    Ok(count)
}

/// Devuelve el mensaje, para no tener que escribirlo otra vez.
#[tauri::command(async)]
fn undo_commit(repo: String, branch: String, head: String) -> Result<String, String> {
    git::undo(&folder_of(&repo)?, &branch, &head)
}

#[tauri::command(async)]
fn close_branch(app: AppHandle, repo: String, name: String) -> Result<(), String> {
    git::close(&folder_of(&repo)?, &name)?;
    reward(&app, |s| s.did(Deed::Close));
    Ok(())
}

/// Abre en el navegador la página de GitHub para pedir que la rama entre en la principal. Crearla es cosa tuya.
#[tauri::command(async)]
fn open_review(repo: String, branch: String) -> Result<(), String> {
    let place = git::pending(&folder_of(&repo)?)?.map(|p| p.place).unwrap_or_default();
    let url = git::review_url(&place, &branch)
        .ok_or(t("Este proyecto no está en GitHub.", "This project is not on GitHub."))?;
    let (program, args): (&str, &[&str]) = if cfg!(windows) {
        ("rundll32", &["url.dll,FileProtocolHandler"])
    } else if cfg!(target_os = "macos") {
        ("open", &[])
    } else {
        ("xdg-open", &[])
    };
    let opened = std::process::Command::new(program).args(args).arg(url).spawn();
    opened.map(|_| ()).map_err(|e| format!("{}: {e}", t("no puedo abrir el navegador", "cannot open the browser")))
}

type Row = (&'static str, String, Option<String>);
type Diff = Result<(String, bool), String>;
type View = (String, Vec<Row>, Option<usize>, Option<Diff>);

/// Rama, archivos cambiados, cuál se enseña (el pedido o, si ya no está, el primero) y su diff.
#[tauri::command(async)]
fn changes(repo: String, path: Option<String>) -> Result<View, String> {
    let folder = folder_of(&repo)?;
    let status = git::status(&folder)?;
    let asked = status.changes.iter().position(|c| Some(&c.path) == path.as_ref());
    let selected = asked.or(if status.changes.is_empty() { None } else { Some(0) });
    let diff = selected.map(|i| git::diff(&folder, &status, &status.changes[i]));
    let rows = status.changes.into_iter().map(|c| (c.kind.name(), c.path, c.from)).collect();
    Ok((status.branch, rows, selected, diff))
}

fn emit(app: &AppHandle, event: &str, text: &str) {
    if let Err(e) = app.emit(event, text) {
        eprintln!("{}: {e}", t("no se pudo avisar a la ventana", "could not reach the window"));
    }
}

/// Si se pueden guardar los contadores.
struct CanSave(bool);

/// Cambia los contadores, los guarda y anuncia los logros nuevos.
fn reward(app: &AppHandle, act: impl FnOnce(&mut Stats) -> Vec<&'static Award>) {
    let state = app.state::<Mutex<Stats>>();
    let mut stats = state.lock().unwrap();
    let earned = act(&mut stats);
    if app.state::<CanSave>().0
        && let Err(e) = awards::stats_path().and_then(|path| stats.save(&path))
    {
        eprintln!("{}: {e}", t("no puedo guardar los logros", "cannot save the achievements"));
    }
    drop(stats);
    for award in earned {
        emit(app, "award", award.name());
    }
}

/// Hilo dueño del estado: duerme hasta que llega una señal o toca cambiar, sin sondear.
fn run_office(app: AppHandle, rx: Receiver<Signal>) {
    let mut office = Office::new(Instant::now());
    let mut shown = Mood::Resting;
    loop {
        // Una sola lectura del reloj por vuelta: con dos, el estado podría cambiar entre
        // ambas y el hilo se dormiría sin haber avisado del cambio.
        let now = Instant::now();
        let mood = office.mood(now);
        if mood != shown {
            shown = mood;
            emit(&app, "mood", mood.name());
        }
        let next = match office.next_change(now) {
            Some(left) => rx.recv_timeout(left),
            None => rx.recv().map_err(|_| RecvTimeoutError::Disconnected),
        };
        match next {
            Ok(signal) => {
                office.receive(signal, Instant::now());
                // «Trabajando» no cuenta para nada y llega cada pocos segundos.
                if signal != Signal::Working {
                    reward(&app, |s| s.record(signal));
                }
            }
            Err(RecvTimeoutError::Timeout) => {}
            Err(RecvTimeoutError::Disconnected) => return,
        }
    }
}

fn window(app: &AppHandle) -> tauri::Result<WebviewWindow> {
    app.get_webview_window("main").ok_or(tauri::Error::WindowNotFound)
}

fn show(app: &AppHandle) -> tauri::Result<()> {
    let window = window(app)?;
    window.show()?;
    app.emit("visible", true)?; // el navegador integrado no se entera solo
    window.unminimize()?;
    window.set_focus()
}

/// Tamaño múltiplo exacto del dibujo (320×200), sin marco negro alrededor.
fn resize(window: &WebviewWindow, zoom: f64) -> tauri::Result<PhysicalSize<u32>> {
    let k = (zoom * window.scale_factor()?).round().max(1.0) as u32;
    let size = PhysicalSize::new(320 * k, 200 * k);
    window.set_size(size)?;
    Ok(size)
}

/// Modo mini: pequeña, por encima de todo y en la esquina, junto al reloj.
fn set_mini(app: &AppHandle, mini: bool) -> tauri::Result<()> {
    show(app)?;
    let window = window(app)?;
    window.set_always_on_top(mini)?;
    let frame = (window.outer_size()?, window.inner_size()?);
    let size = resize(&window, if mini { 1.5 } else { 3.0 })?;
    if !mini {
        return window.center();
    }
    if let Some(monitor) = window.current_monitor()? {
        let area = monitor.work_area();
        let width = size.width + frame.0.width - frame.1.width;
        let height = size.height + frame.0.height - frame.1.height;
        window.set_position(PhysicalPosition::new(
            area.position.x + area.size.width as i32 - width as i32,
            area.position.y + area.size.height as i32 - height as i32,
        ))?;
    }
    Ok(())
}

fn tray(app: &AppHandle) -> tauri::Result<()> {
    let open = MenuItem::with_id(app, "open", t("Mostrar la oficina", "Show the office"), true, None::<&str>)?;
    let mini = CheckMenuItem::with_id(
        app,
        "mini",
        t("Mini y siempre visible", "Mini and always on top"),
        true,
        false,
        None::<&str>,
    )?;
    let quit = MenuItem::with_id(app, "quit", t("Salir", "Quit"), true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&open, &mini, &quit])?;
    let mut tray = TrayIconBuilder::new().tooltip("Oficina viva").menu(&menu).show_menu_on_left_click(false);
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    let warn = |done: tauri::Result<()>| {
        if let Err(e) = done {
            eprintln!("{}: {e}", t("la ventana no responde", "the window is not responding"));
        }
    };
    tray.on_menu_event(move |app, event| match event.id().as_ref() {
        "open" => warn(show(app)),
        "mini" => warn(mini.is_checked().and_then(|on| set_mini(app, on))),
        "quit" => app.exit(0),
        _ => {}
    })
    .on_tray_icon_event(move |tray, event| {
        if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = event {
            warn(show(tray.app_handle()));
        }
    })
    .build(app)?;
    Ok(())
}

fn main() {
    let socket = match signal::open() {
        Ok(Some(socket)) => Some(socket),
        Ok(None) => return, // Ya hay una oficina abierta y se está mostrando ella.
        Err(e) => {
            eprintln!("{}: {e}", t("no puedo escuchar a la terminal", "cannot listen to the terminal"));
            None
        }
    };
    // Si el fichero de logros está dañado se juega sin guardar, para no pisarlo.
    let (stats, can_save) = match awards::stats_path().and_then(|path| Stats::load(&path)) {
        Ok(stats) => (stats, true),
        Err(e) => {
            eprintln!(
                "{}: {e}",
                t("no puedo leer los logros, no se guardarán", "cannot read the achievements, they will not be saved")
            );
            (Stats::default(), false)
        }
    };

    let (tx, rx) = channel();
    // Se define antes de que corra el primer script de la página (`ui/lang.js`).
    let lang = format!("globalThis.OFICINA_LANG = '{}'", t("es", "en"));
    tauri::Builder::default()
        .plugin(tauri::plugin::Builder::<_, ()>::new("lang").js_init_script(lang).build())
        .manage(tx.clone())
        .manage(Mutex::new(stats))
        .manage(CanSave(can_save))
        .invoke_handler(generate_handler![
            poke,
            list_awards,
            tally,
            treat,
            commit_day,
            today,
            checks,
            projects,
            add_project,
            changes,
            commit,
            pending,
            push,
            branches,
            switch_branch,
            create_branch,
            fetch,
            pull,
            undo_commit,
            close_branch,
            open_review
        ])
        .on_window_event(|window, event| {
            // Cerrar la ventana la guarda en la bandeja; se sale desde su menú.
            if let WindowEvent::CloseRequested { api, .. } = event
                && window.hide().is_ok()
            {
                api.prevent_close();
                if let Err(e) = window.emit("visible", false) {
                    eprintln!("{}: {e}", t("no se pudo avisar a la ventana", "could not reach the window"));
                }
            }
        })
        .setup(move |app| {
            let handle = app.handle().clone();
            tray(&handle)?;
            resize(&window(&handle)?, 3.0)?;
            let (app, git) = (handle.clone(), tx.clone());
            thread::spawn(move || match watch::list_path() {
                Ok(list) => watch::commits(&list, |commit| {
                    // Primero los datos y luego la señal: la ventana ya sabe qué enseñar.
                    if let Err(e) = app.emit("commit", (commit.hash, commit.message)) {
                        eprintln!("{}: {e}", t("no se pudo avisar a la ventana", "could not reach the window"));
                    }
                    git.send(Signal::Commit).is_ok()
                }),
                Err(e) => eprintln!("{}: {e}", t("no puedo vigilar repositorios", "cannot watch repositories")),
            });
            if let Some(socket) = socket {
                let app = handle.clone();
                let on_show = move || {
                    if let Err(e) = show(&app) {
                        eprintln!("{}: {e}", t("no puedo mostrar la ventana", "cannot show the window"));
                    }
                };
                thread::spawn(move || signal::listen(socket, |s| tx.send(s).is_ok(), on_show));
            }
            thread::spawn(move || run_office(handle, rx));
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("no se pudo arrancar Oficina viva");
}
