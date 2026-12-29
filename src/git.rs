//! Qué ha cambiado en un repositorio desde el último commit, cómo hacer el siguiente y cómo subirlos.
//! Usa el git instalado. Mirar no escribe nada, ni siquiera el índice, ni usa la red; solo lo hacen
//! `commit`, `push`, `fetch` y los cambios de rama.

use crate::lang::t;
use std::ffi::OsStr;
use std::fs;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::time::{SystemTime, UNIX_EPOCH};

/// A partir de aquí el diff se corta: nadie lo lee y atascaría la ventana.
const MAX_DIFF: u64 = 512 * 1024;
/// El árbol vacío de git, para comparar cuando todavía no hay ningún commit.
const EMPTY_TREE: &str = "4b825dc642cb6eb9a060e54bf8d69288fbee4904";
/// Lo que se enseña en lugar de la rama si no hay ninguna.
fn detached() -> &'static str {
    t("sin rama", "no branch")
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Kind {
    New,
    Modified,
    Deleted,
    Renamed,
    Conflict,
}

impl Kind {
    /// Nombre que usa la ventana (`ui/git.js`).
    pub fn name(self) -> &'static str {
        match self {
            Self::New => "new",
            Self::Modified => "modified",
            Self::Deleted => "deleted",
            Self::Renamed => "renamed",
            Self::Conflict => "conflict",
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Change {
    pub kind: Kind,
    pub path: String,
    /// Cómo se llamaba antes, si se ha renombrado.
    pub from: Option<String>,
    /// Git todavía no lo conoce.
    untracked: bool,
}

#[derive(Debug, PartialEq, Eq)]
pub struct Status {
    pub branch: String,
    pub changes: Vec<Change>,
    has_commits: bool,
}

/// Git para mirar: rutas literales, sin tocar el índice y sin lanzar programas configurados en el repositorio.
fn git(folder: &Path) -> Command {
    let mut git = plain(folder);
    git.args(["--literal-pathspecs", "--no-optional-locks", "-c", "core.fsmonitor=false"]).stdin(Stdio::null());
    git
}

/// Git tal cual lo usarías en la terminal. Las opciones de `git` pasarían a los hooks y podrían romperlos.
fn plain(folder: &Path) -> Command {
    let mut git = quiet("git");
    // Los errores se reconocen por su texto en inglés, tenga Git el idioma que tenga.
    git.arg("-C").arg(folder).env("LANGUAGE", "en");
    git
}

fn quiet(program: &str) -> Command {
    #[allow(unused_mut)]
    let mut command = Command::new(program);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        command.creation_flags(CREATE_NO_WINDOW); // sin una consola negra parpadeando
    }
    command
}

fn cannot_run(e: std::io::Error) -> String {
    format!("{}: {e}", t("no puedo ejecutar git", "cannot run git"))
}

/// Se lo preguntamos a git: así valen subcarpetas y worktrees, y se rechaza lo que no es un repositorio.
pub fn git_dir(folder: &Path) -> Result<PathBuf, String> {
    let output = git(folder).args(["rev-parse", "--absolute-git-dir"]).output().map_err(cannot_run)?;
    if !output.status.success() {
        return Err(format!("{} {}", folder.display(), t("no es un repositorio de git", "is not a git repository")));
    }
    let path = String::from_utf8(output.stdout)
        .map_err(|_| t("la ruta del repositorio no es UTF-8", "the repository path is not UTF-8"))?;
    Ok(PathBuf::from(path.trim_end()))
}

/// La carpeta del proyecto a la que pertenece un `.git`.
// ponytail: los submódulos no se resuelven; leer su `core.worktree` si alguien los vigila.
pub fn work_tree(git_dir: &Path) -> Result<PathBuf, String> {
    let dot_git = if git_dir.file_name() == Some(OsStr::new(".git")) {
        git_dir.to_owned()
    } else {
        // En un worktree añadido, `gitdir` apunta al fichero `.git` de su carpeta.
        let link = fs::read_to_string(git_dir.join("gitdir")).map_err(|_| {
            format!("{} {}", git_dir.display(), t("no tiene una carpeta de trabajo", "has no working folder"))
        })?;
        git_dir.join(link.trim_end())
    };
    dot_git
        .parent()
        .map(Path::to_owned)
        .ok_or_else(|| t("la carpeta del proyecto no existe", "the project folder does not exist").into())
}

pub fn status(folder: &Path) -> Result<Status, String> {
    read(folder, &["status", "--porcelain=v1", "-z", "--branch", "--untracked-files=all"]).map(|t| parse_status(&t))
}

fn read(folder: &Path, args: &[&str]) -> Result<String, String> {
    let output = git(folder).args(args).output().map_err(cannot_run)?;
    if !output.status.success() {
        return Err(without_passwords(String::from_utf8_lossy(&output.stderr).trim()));
    }
    Ok(String::from_utf8_lossy(&output.stdout).into_owned())
}

/// Entradas `XY ruta` separadas por NUL; tras un renombrado viene además la ruta antigua.
fn parse_status(text: &str) -> Status {
    let mut status = Status { branch: String::new(), changes: Vec::new(), has_commits: true };
    let mut entries = text.split_terminator('\0');
    while let Some(entry) = entries.next() {
        let Some((code, path)) = entry.split_at_checked(3) else { continue };
        if code == "## " {
            let name = path.strip_prefix("No commits yet on ");
            status.has_commits = name.is_none();
            let name = name.unwrap_or(path);
            status.branch = match name.split("...").next() {
                Some("HEAD (no branch)") | None => detached().into(),
                Some(branch) => branch.to_owned(),
            };
            continue;
        }
        let code = code.trim_end();
        let from = if code.contains(['R', 'C']) { entries.next().map(str::to_owned) } else { None };
        let kind = match code {
            "AA" | "DD" => Kind::Conflict,
            c if c.contains('U') => Kind::Conflict,
            c if c.contains('D') => Kind::Deleted,
            c if c.contains('R') => Kind::Renamed,
            c if c.contains(['A', 'C', '?']) => Kind::New,
            _ => Kind::Modified,
        };
        status.changes.push(Change { kind, path: path.to_owned(), from, untracked: code == "??" });
    }
    status
}

/// Diff de un archivo contra el último commit, y si se ha cortado por largo.
pub fn diff(folder: &Path, status: &Status, change: &Change) -> Result<(String, bool), String> {
    if change.path.ends_with('/') {
        return Err(t(
            "Es otro repositorio dentro de este: sus cambios se ven en él.",
            "This is another repository inside this one: look at its changes there.",
        )
        .into());
    }
    let mut git = git(folder);
    git.args(["diff", "--no-color", "--no-ext-diff", "--no-textconv", "-M"]);
    if change.untracked {
        // El `./` evita que un archivo llamado `-` se entienda como la entrada estándar.
        git.args(["--no-index", "--", "/dev/null"]).arg(format!("./{}", change.path));
    } else {
        git.args([if status.has_commits { "HEAD" } else { EMPTY_TREE }, "--"]).args(&change.from).arg(&change.path);
    }
    let mut child = git.stdout(Stdio::piped()).stderr(Stdio::piped()).spawn().map_err(cannot_run)?;
    let (stdout, mut stderr) = (child.stdout.take().unwrap(), child.stderr.take().unwrap());
    // Los errores se leen aparte: si se llenara su tubería, git se quedaría esperando.
    let errors = std::thread::spawn(move || {
        let mut text = Vec::new();
        stderr.read_to_end(&mut text).map(|_| text)
    });
    let mut bytes = Vec::new();
    let read = stdout.take(MAX_DIFF + 1).read_to_end(&mut bytes);
    let cut = bytes.len() as u64 > MAX_DIFF;
    if cut || read.is_err() {
        let _ = child.kill(); // Si ya había terminado, mejor.
    }
    let exit = child.wait().map_err(|e| e.to_string())?;
    read.map_err(|e| e.to_string())?;
    // Con `--no-index`, git sale con 1 cuando hay diferencias.
    if !cut && !exit.success() && !(change.untracked && exit.code() == Some(1)) {
        let errors = errors.join().ok().and_then(Result::ok).unwrap_or_default();
        return Err(String::from_utf8_lossy(&errors).trim().to_owned());
    }
    if cut {
        let end = bytes.iter().rposition(|b| *b == b'\n').map_or(0, |i| i + 1);
        bytes.truncate(end);
    }
    Ok((String::from_utf8_lossy(&bytes).into_owned(), cut))
}

/// Lanza una orden de git sobre esas rutas. Van por la entrada estándar: en Windows, muchas no cabrían como argumentos.
fn on_paths(folder: &Path, args: &[&str], paths: &[&str]) -> Result<(), String> {
    let mut git = plain(folder);
    git.args(args).args(["--pathspec-from-file=-", "--pathspec-file-nul"]);
    let pipes = git.stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::piped());
    let mut child = pipes.spawn().map_err(cannot_run)?;
    let list: String = paths.iter().map(|p| format!(":(top,literal){p}\0")).collect();
    // Si git se va antes de leerlas, lo que interesa es su error, no el de la tubería.
    let _ = child.stdin.take().unwrap().write_all(list.as_bytes());
    let output = child.wait_with_output().map_err(|e| e.to_string())?;
    if output.status.success() {
        return Ok(());
    }
    let text = [output.stdout, output.stderr].map(|t| String::from_utf8_lossy(&t).trim().to_owned());
    Err(text.join("\n").trim().to_owned())
}

/// Hace un commit con esos archivos, tal como están en el disco, y nada más: lo que hubiera preparado
/// de otros sigue preparado. `branch` es la rama que se estaba viendo; si ya es otra, no se hace.
pub fn commit(folder: &Path, branch: &str, paths: &[String], message: &str) -> Result<(), String> {
    if message.trim().is_empty() {
        return Err(t("Falta el mensaje del commit.", "The commit message is missing.").into());
    }
    if paths.is_empty() {
        return Err(t("No has marcado ningún archivo.", "You have not selected any files.").into());
    }
    still_on(folder, branch)?;
    let status = status(folder)?;
    if status.branch == detached() {
        return Err(t(
            "No estás en ninguna rama y el commit se podría perder. Cambia a una desde la terminal.",
            "You are not on any branch and the commit could get lost. Switch to one from the terminal.",
        )
        .into());
    }
    let (mut all, mut new) = (Vec::new(), Vec::new());
    for path in paths {
        let Some(change) = status.changes.iter().find(|c| c.path == *path) else {
            return Err(format!(
                "{path} {}",
                t(
                    "ya no tiene cambios. Revisa la lista y vuelve a intentarlo.",
                    "no longer has changes. Check the list and try again."
                )
            ));
        };
        if change.kind == Kind::Conflict || path.ends_with('/') {
            return Err(format!(
                "{path} {}",
                t(
                    "no se puede incluir desde aquí: resuélvelo antes en la terminal o en el editor.",
                    "cannot be included from here: sort it out first in the terminal or the editor."
                )
            ));
        }
        all.push(path.as_str());
        all.extend(change.from.as_deref()); // un renombrado son dos rutas: la que llega y la que se va
        if change.untracked {
            new.push(path.as_str());
        }
    }
    if !new.is_empty() {
        on_paths(folder, &["add", "--intent-to-add"], &new)?;
    }
    let done = on_paths(folder, &["commit", "--quiet", "--only", "-m", message], &all);
    if done.is_err() && !new.is_empty() {
        // Se deja como estaba. `--cached`: solo se olvida del archivo, no lo borra del disco.
        if let Err(e) = on_paths(folder, &["rm", "--cached", "--force", "--quiet"], &new) {
            eprintln!(
                "{}: {e}",
                t("los archivos nuevos se han quedado preparados", "the new files have been left staged")
            );
        }
    }
    done
}

/// Lo que falta por subir de la rama actual, y adónde iría.
#[derive(Debug, PartialEq, Eq)]
pub struct Pending {
    pub branch: String,
    pub head: String,
    /// El destino en legible y sin contraseñas: `github.com/usuario/repo`.
    pub place: String,
    /// La rama todavía no existe allí.
    pub fresh: bool,
    /// Hash corto y primera línea, del más nuevo al más viejo. Como mucho, `MAX_LOG`.
    pub commits: Vec<(String, String)>,
    remote: String,
    /// Al subirla, seguirá a la de destino.
    track: bool,
}

/// Igual que en `ui/git.js`.
const MAX_LOG: &str = "100";

/// Compara con lo último que se sabe del servidor, sin conectarse. `None` si no hay rama o commits.
pub fn pending(folder: &Path) -> Result<Option<Pending>, String> {
    let fields = ["HEAD", "refname", "objectname", "upstream", "upstream:remotename"];
    let format = fields.map(|f| format!("%({f})%00")).concat();
    let refs = read(folder, &["for-each-ref", &format!("--format={format}%(push:remotename)"), "refs/heads"])?;
    // La rama en la que estás es la del asterisco.
    let Some(current) = refs.lines().find(|l| l.starts_with('*')) else { return Ok(None) };
    let fields: Vec<&str> = current.split('\0').collect();
    let &[_, own, head, upstream, from, to] = &fields[..] else {
        return Err(t("no entiendo la rama", "cannot make sense of the branch").into());
    };
    let branch = own.trim_start_matches("refs/heads/");
    // El remoto «.» es este mismo repositorio: una rama que sigue a otra local.
    let named = |name: &str| if name == "." { None } else { Some(name.to_owned()).filter(|n| !n.is_empty()) };
    let remote = match named(to).or(named(from)) {
        Some(remote) => remote,
        None => default_remote(&read(folder, &["remote"])?)?,
    };
    // Siempre a la rama que se llama igual que aquí, aunque siga a otra: una creada desde `origin/main`
    // sigue a `main`, y subirla allí sería una sorpresa.
    let seen = format!("refs/remotes/{remote}/{branch}");
    let track = upstream.is_empty() || (remote == from && upstream != seen);
    let fresh = read(folder, &["for-each-ref", "--format=%(objectname)", &seen])?.is_empty();
    let known = if fresh { format!("--remotes={remote}") } else { seen };
    let log = ["log", "--no-show-signature", "--format=%h%x09%s", "-n", MAX_LOG, head, "--not", &known, "--"];
    let commits = read(folder, &log)?;
    let commits = commits.lines().filter_map(|l| l.split_once('\t')).map(|(h, s)| (h.into(), s.into())).collect();
    let urls = read(folder, &["remote", "get-url", "--push", "--all", &remote])?;
    let place = urls.lines().map(place).collect::<Vec<_>>().join(", ");
    Ok(Some(Pending { branch: branch.into(), head: head.into(), place, fresh, commits, remote, track }))
}

fn default_remote(list: &str) -> Result<String, String> {
    let all: Vec<&str> = list.lines().collect();
    match all[..] {
        [] => {
            Err(t("Este proyecto aún no está conectado a GitHub.", "This project is not connected to GitHub yet.")
                .into())
        }
        [only] => Ok(only.to_owned()),
        _ if all.contains(&"origin") => Ok("origin".into()),
        _ => Err(t(
            "Hay varios remotos: haz la primera subida de esta rama desde la terminal.",
            "There are several remotes: do the first push of this branch from the terminal.",
        )
        .into()),
    }
}

/// Quita el `usuario:clave@` de las direcciones, para que no salga nunca en pantalla.
fn without_passwords(text: &str) -> String {
    let mut parts = text.split("://");
    let mut clean = parts.next().unwrap_or_default().to_owned();
    for part in parts {
        let end = part.find(|c: char| c == '/' || c.is_whitespace()).unwrap_or(part.len());
        let (host, rest) = part.split_at(end);
        clean = clean + "://" + host.rsplit('@').next().unwrap_or(host) + rest;
    }
    clean
}

fn place(url: &str) -> String {
    let clean = without_passwords(url);
    let short = match (clean.split_once("://"), clean.split_once(':')) {
        (Some((_, rest)), _) => rest.to_owned(),
        // `git@github.com:usuario/repo`
        (None, Some((host, path))) if host.contains('@') => {
            format!("{}/{path}", host.rsplit('@').next().unwrap_or(host))
        }
        _ => clean,
    };
    let short = short.trim_end_matches('/');
    short.strip_suffix(".git").unwrap_or(short).to_owned()
}

/// Sube la rama actual, sin forzar nunca. `branch`, `head` y `place` son lo que se estaba viendo:
/// si algo ha cambiado desde entonces no se sube, para no publicar nada que no hayas visto.
pub fn push(folder: &Path, branch: &str, head: &str, place: &str) -> Result<(), String> {
    let now = pending(folder)?.ok_or(t("No hay nada que subir.", "There is nothing to push."))?;
    if (now.branch.as_str(), now.head.as_str(), now.place.as_str()) != (branch, head, place) {
        return Err(t(
            "El proyecto ha cambiado mientras tanto. Revisa los commits y vuelve a pulsar.",
            "The project has changed in the meantime. Check the commits and press again.",
        )
        .into());
    }
    let mut git = plain(folder);
    git.args(["push", "--no-follow-tags"]).args(now.track.then_some("--set-upstream"));
    git.arg("--").arg(&now.remote).arg(format!("refs/heads/{branch}:refs/heads/{branch}"));
    online(git)
}

/// Lanza una orden que usa la red y, si falla, lo explica.
fn online(mut git: Command) -> Result<(), String> {
    // Sin terminal nadie podría contestar y se quedaría esperando. Las ventanas de acceso sí funcionan.
    git.env("GIT_TERMINAL_PROMPT", "0").env("SSH_ASKPASS_REQUIRE", "force").stdin(Stdio::null());
    let output = git.output().map_err(cannot_run)?;
    if output.status.success() { Ok(()) } else { Err(explain(&String::from_utf8_lossy(&output.stderr))) }
}

/// Lo que ha pasado, en palabras sencillas, y debajo lo que ha dicho Git.
fn explain(error: &str) -> String {
    let error = without_passwords(error.trim());
    let has = |texts: &[&str]| texts.iter().any(|t| error.contains(t));
    let plain = if has(&["[rejected]"]) {
        t(
            "No se ha subido: allí hay commits que aquí no tienes. Recógelos antes o sube lo tuyo a una rama nueva.",
            "Not pushed: there are commits there that you do not have here. Collect them first or push yours to a new branch.",
        )
    } else if has(&["Push cannot contain secrets"]) {
        t(
            "No se ha subido: GitHub ha encontrado una clave o contraseña dentro de los commits.",
            "Not pushed: GitHub found a key or password inside the commits.",
        )
    } else if has(&["GH006", "GH013", "protected branch"]) {
        t(
            "No se ha subido: esa rama está protegida y no admite subidas directas. Súbelo a una rama nueva.",
            "Not pushed: that branch is protected and does not take direct pushes. Push to a new branch.",
        )
    } else if has(&["[remote rejected]"]) {
        t("No se ha subido: el servidor no lo ha aceptado.", "Not pushed: the server did not accept it.")
    } else if has(&["Permission", "Authentication failed", "could not read Username", "error: 401", "error: 403"]) {
        t(
            "El servidor no te reconoce o no tienes permiso en este proyecto. Entra con tu cuenta y vuelve a intentarlo.",
            "The server does not recognise you or you have no permission on this project. Sign in and try again.",
        )
    } else if has(&["not found", "does not appear to be a git repository", "does not exist"]) {
        t(
            "No encuentro el proyecto en el servidor, o tu cuenta no puede verlo.",
            "I cannot find the project on the server, or your account cannot see it.",
        )
    } else if has(&["Could not resolve host", "Failed to connect", "Could not connect", "timed out", "Connection"]) {
        t(
            "No llego al servidor. Mira la conexión y vuelve a intentarlo.",
            "I cannot reach the server. Check the connection and try again.",
        )
    } else {
        t("Git no ha podido hacerlo.", "Git could not do it.")
    };
    format!("{plain}\n\n{error}")
}

/// Una rama, esté aquí, en el servidor o en los dos sitios.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Branch {
    pub name: String,
    pub here: bool,
    /// La principal del proyecto: antes de subir a ella hay que confirmarlo.
    pub main: bool,
    pub local: bool,
    pub remote: bool,
    /// Cuántos commits tiene que no están en el servidor.
    pub ahead: usize,
    /// Cuántos hay en el servidor que aquí no están.
    pub behind: usize,
    /// Todo lo suyo está ya en la principal: se puede cerrar sin perder nada.
    pub done: bool,
    /// Días desde su último commit.
    pub days: u64,
}

/// El remoto al que se suben las ramas, si hay uno claro.
fn main_remote(folder: &Path) -> Option<String> {
    let chosen = read(folder, &["config", "--get", "remote.pushDefault"]).ok().map(|t| t.trim().to_owned());
    chosen.or_else(|| default_remote(&read(folder, &["remote"]).ok()?).ok())
}

/// Todas las ramas, la principal al final. No se conecta: las del servidor son las que se vieron la última vez.
pub fn branches(folder: &Path) -> Result<Vec<Branch>, String> {
    let remote = main_remote(folder);
    // Sin remoto, un prefijo que no casa con nada.
    let prefix = format!("refs/remotes/{}/", remote.as_deref().unwrap_or(":"));
    let format = "--format=%(HEAD)%00%(refname)%00%(objectname)%00%(symref)%00%(committerdate:unix)";
    let refs = read(folder, &["for-each-ref", "--sort=-committerdate", format, "refs/heads/", &prefix])?;
    let (mut here, mut there, mut default) = (Vec::new(), Vec::new(), None);
    for line in refs.lines() {
        let fields: Vec<&str> = line.split('\0').collect();
        let &[star, full, hash, symref, date] = &fields[..] else { continue };
        if let Some(name) = full.strip_prefix("refs/heads/") {
            here.push((star == "*", name, full, hash, date));
        } else if let Some(name) = full.strip_prefix(&prefix) {
            if name == "HEAD" {
                default = symref.strip_prefix(&prefix);
            } else {
                there.push((false, name, full, hash, date));
            }
        }
    }
    let is_main = |name: &str| matches!(name, "main" | "master") || default == Some(name);
    // Lo que ya está en la principal; mejor la del servidor, que es la que ven los demás.
    let find = |name: &str| there.iter().chain(&here).find(|r| r.1 == name);
    let base = default.and_then(find).or_else(|| find("main")).or_else(|| find("master"));
    let merged = match base {
        Some(base) => {
            read(folder, &["for-each-ref", "--format=%(refname)", "--merged", base.3, "refs/heads/", &prefix])?
        }
        None => String::new(),
    };
    let done = |name: &str, full: &str, hash: &str| {
        // Una rama recién creada está en el mismo commit que la principal: eso no es haber terminado.
        !is_main(name) && base.is_some_and(|b| b.3 != hash) && merged.lines().any(|l| l == full)
    };
    let now = SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_secs());
    let days = |date: &str| now.saturating_sub(date.parse().unwrap_or(now)) / 86_400;
    let mut all = Vec::new();
    for (_, name, full, hash, date) in there.iter().filter(|t| !here.iter().any(|h| h.1 == t.1)) {
        all.push(Branch {
            name: name.to_string(),
            here: false,
            main: is_main(name),
            local: false,
            remote: true,
            ahead: 0,
            behind: 0,
            done: done(name, full, hash),
            days: days(date),
        });
    }
    for (on, name, full, hash, date) in &here {
        let seen = there.iter().find(|t| t.1 == *name).map(|t| t.3);
        // ponytail: un proceso por rama que no esté al día; si alguien tiene cientos, contarlas al seleccionarlas.
        let (ahead, behind) = match (&remote, seen) {
            (Some(_), Some(seen)) if seen != *hash => apart(folder, hash, seen)?,
            (Some(remote), None) => {
                let known = format!("--remotes={remote}");
                let count = read(folder, &["rev-list", "--count", hash, "--not", &known, "--"])?;
                (count.trim().parse().unwrap_or(0), 0)
            }
            _ => (0, 0),
        };
        all.push(Branch {
            name: name.to_string(),
            here: *on,
            main: is_main(name),
            local: true,
            remote: seen.is_some(),
            ahead,
            behind,
            done: done(name, full, hash),
            days: days(date),
        });
    }
    all.sort_by_key(|b| b.main); // es estable: el resto conserva el orden
    Ok(all)
}

/// Cuántos commits tiene cada uno que no tiene el otro.
fn apart(folder: &Path, mine: &str, theirs: &str) -> Result<(usize, usize), String> {
    let count = read(folder, &["rev-list", "--left-right", "--count", &format!("{mine}...{theirs}"), "--"])?;
    let (ahead, behind) = count.trim().split_once('\t').unwrap_or_default();
    Ok((ahead.parse().unwrap_or(0), behind.parse().unwrap_or(0)))
}

/// Comprueba que sigues en la rama que se estaba viendo.
fn still_on(folder: &Path, from: &str) -> Result<(), String> {
    let now = status(folder)?.branch;
    if now == from {
        return Ok(());
    }
    Err(t(
        format!("La rama ha cambiado: ahora estás en {now}. Revísalo y vuelve a intentarlo."),
        format!("The branch has changed: you are now on {now}. Check it and try again."),
    ))
}

/// Pasa a otra rama llevándose los cambios sin guardar. Si chocan con ella, no se mueve ni toca nada.
pub fn switch(folder: &Path, from: &str, to: &str) -> Result<(), String> {
    still_on(folder, from)?;
    if from == detached()
        && !read(folder, &["rev-list", "-n", "1", "HEAD", "--not", "--branches", "--remotes", "--tags"])?.is_empty()
    {
        return Err(t(
            "Aquí hay commits que no están en ninguna rama y se podrían perder. Crea antes una rama nueva.",
            "There are commits here that are not on any branch and could get lost. Create a new branch first.",
        )
        .into());
    }
    let all = branches(folder)?;
    let Some(branch) = all.iter().find(|b| b.name == to) else {
        return Err(t(format!("La rama «{to}» ya no existe."), format!("The branch “{to}” no longer exists.")));
    };
    if branch.local {
        return go(folder, to, &["--no-guess", to]);
    }
    let remote = main_remote(folder).unwrap_or_default();
    go(folder, to, &["--create", to, "--track", &format!("refs/remotes/{remote}/{to}")])
}

/// Crea una rama a partir de donde estás y entra en ella, con los cambios sin guardar.
pub fn create(folder: &Path, from: &str, name: &str) -> Result<(), String> {
    if read(folder, &["check-ref-format", "--branch", name]).is_err() || name.eq_ignore_ascii_case("HEAD") {
        return Err(t(format!("«{name}» no vale como nombre."), format!("“{name}” is not a valid name.")));
    }
    still_on(folder, from)?;
    // En Windows y macOS, dos ramas que solo cambian en las mayúsculas serían el mismo fichero.
    if branches(folder)?.iter().any(|b| b.name.to_lowercase() == name.to_lowercase()) {
        return Err(t(format!("Ya hay una rama «{name}»."), format!("There is already a branch “{name}”.")));
    }
    go(folder, name, &["--no-track", "--create", name])
}

fn go(folder: &Path, to: &str, args: &[&str]) -> Result<(), String> {
    // Por defecto, Git pisa sin avisar los archivos ignorados, como un `.env`.
    let output = plain(folder)
        .args(["switch", "--quiet", "--no-overwrite-ignore"])
        .args(args)
        .stdin(Stdio::null())
        .output()
        .map_err(cannot_run)?;
    // Si solo ha fallado un hook posterior, ya estás en la otra rama.
    if output.status.success() || status(folder)?.branch == to {
        return Ok(());
    }
    let error = without_passwords(String::from_utf8_lossy(&output.stderr).trim());
    let plain = if error.contains("would be overwritten") {
        t(
            "No te he movido: tienes cambios sin guardar que chocan con esa rama. Siguen intactos. Haz un commit antes y vuelve a probar.",
            "I have not moved you: you have unsaved changes that clash with that branch. They are intact. Commit first and try again.",
        )
    } else if error.contains("cannot lock ref") {
        t(
            "Ese nombre choca con el de otra rama. Prueba con uno distinto, sin la barra.",
            "That name clashes with another branch. Try a different one, without the slash.",
        )
    } else if error.contains("used by worktree") || error.contains("already checked out") {
        t(
            "No te he movido: esa rama ya está abierta en otra carpeta de este ordenador.",
            "I have not moved you: that branch is already open in another folder on this computer.",
        )
    } else if ["merging", "rebasing", "cherry-pick", "revert", "resolve your current index", "am session"]
        .iter()
        .any(|t| error.contains(t))
    {
        t(
            "No te he movido: hay una mezcla a medias. Termínala antes en la terminal.",
            "I have not moved you: there is a half-finished merge. Finish it first in the terminal.",
        )
    } else {
        t("No te he movido: Git no ha podido cambiar de rama.", "I have not moved you: Git could not switch branches.")
    };
    Err(format!("{plain}\n\n{error}"))
}

/// Pregunta al servidor qué ramas y commits hay. No cambia tus archivos ni tus ramas.
pub fn fetch(folder: &Path) -> Result<(), String> {
    let remote = main_remote(folder)
        .ok_or(t("Este proyecto aún no está conectado a GitHub.", "This project is not connected to GitHub yet."))?;
    let mut git = plain(folder);
    git.args(["fetch", "--quiet", "--"]).arg(remote);
    online(git)
}

/// Trae a la rama actual los commits nuevos del servidor y dice cuántos eran. Si algo choca, no toca nada.
pub fn pull(folder: &Path, branch: &str) -> Result<usize, String> {
    still_on(folder, branch)?;
    let pending = pending(folder)?.ok_or(t("No estás en ninguna rama.", "You are not on any branch."))?;
    let mut git = plain(folder);
    git.args(["fetch", "--quiet", "--"]).arg(&pending.remote);
    online(git)?;
    let seen = format!("refs/remotes/{}/{branch}", pending.remote);
    if read(folder, &["for-each-ref", "--format=%(refname)", &seen])?.is_empty() {
        return Err(t(
            "Esta rama aún no está en el servidor: no hay nada que recoger.",
            "This branch is not on the server yet: there is nothing to collect.",
        )
        .into());
    }
    let (ahead, behind) = apart(folder, "HEAD", &seen)?;
    if behind == 0 {
        return Ok(0);
    }
    let clash = || {
        t(
            "No he tocado nada: tienes cambios sin guardar que chocan con lo nuevo. Haz un commit antes y vuelve a probar.",
            "I have not touched anything: you have unsaved changes that clash with what is new. Commit first and try again.",
        )
    };
    // Al mezclar, Git pisa sin avisar los archivos ignorados. Se miran antes los que llegan nuevos.
    let new = read(folder, &["diff", "--name-only", "-z", "--no-renames", "--diff-filter=A", "HEAD", &seen, "--"])?;
    if let Some(path) = new.split_terminator('\0').find(|p| folder.join(p).symlink_metadata().is_ok()) {
        return Err(format!("{}\n\n{path}", clash()));
    }
    if ahead > 0 {
        // Hay commits en los dos lados. Con todo guardado, dar marcha atrás no puede perder nada.
        if status(folder)?.changes.iter().any(|c| !c.untracked) {
            return Err(t(
                "No he tocado nada: hay commits nuevos aquí y allí, y para juntarlos necesito que no quede nada sin guardar. Haz un commit antes.",
                "I have not touched anything: there are new commits here and there, and to join them nothing can be left unsaved. Commit first.",
            )
            .into());
        }
        // Ensayo que no escribe en la carpeta: sale con 1 si hay conflictos.
        let trial = plain(folder).args(["merge-tree", "--write-tree", "--name-only", "HEAD", &seen]).output();
        let trial = trial.map_err(cannot_run)?;
        if !trial.status.success() {
            let said = [trial.stdout, trial.stderr].map(|t| String::from_utf8_lossy(&t).trim().to_owned()).concat();
            let plain = if trial.status.code() == Some(1) {
                t(
                    "No he tocado nada: lo nuevo y lo tuyo cambian las mismas líneas, y eso hay que decidirlo a mano en el editor.",
                    "I have not touched anything: what is new and what is yours change the same lines, and that has to be decided by hand in the editor.",
                )
            } else {
                t(
                    "No he tocado nada: Git no ha podido ensayar la mezcla.",
                    "I have not touched anything: Git could not rehearse the merge.",
                )
            };
            return Err(format!("{plain}\n\n{said}"));
        }
    }
    let output = plain(folder)
        .args([
            "-c",
            "merge.autoStash=false",
            "merge",
            "--quiet",
            "--no-edit",
            "--ff",
            "--commit",
            "--no-squash",
            &seen,
        ])
        .stdin(Stdio::null())
        .output()
        .map_err(cannot_run)?;
    if output.status.success() {
        return Ok(behind);
    }
    if ahead > 0 && read(folder, &["rev-parse", "--quiet", "--verify", "MERGE_HEAD"]).is_ok() {
        let _ = plain(folder).args(["merge", "--abort"]).stdin(Stdio::null()).output(); // p. ej., la ha parado un hook
    }
    let error = without_passwords(String::from_utf8_lossy(&output.stderr).trim());
    let plain = if error.contains("would be overwritten") {
        clash()
    } else {
        t("Git no ha podido traer lo nuevo.", "Git could not bring what is new.")
    };
    Err(format!("{plain}\n\n{error}"))
}

/// Deshace el último commit y devuelve su mensaje. Los archivos se quedan como están. Si ya se ha subido, no.
pub fn undo(folder: &Path, branch: &str, head: &str) -> Result<String, String> {
    still_on(folder, branch)?;
    let line = read(folder, &["rev-list", "--parents", "-n", "1", "HEAD", "--"])?;
    let line: Vec<&str> = line.split_whitespace().collect();
    if branch == detached() || line.first() != Some(&head) {
        return Err(t(
            "El proyecto ha cambiado mientras tanto. Míralo y vuelve a pulsar.",
            "The project has changed in the meantime. Check it and press again.",
        )
        .into());
    }
    let &[_, parent] = &line[..] else {
        return Err(t(
            "Este commit no se puede deshacer desde aquí: es el primero o junta dos ramas.",
            "This commit cannot be undone from here: it is the first one or it joins two branches.",
        )
        .into());
    };
    if read(folder, &["rev-list", "-n", "1", head, "--not", "--remotes", "--"])?.is_empty() {
        return Err(t(
            "Ese commit ya está subido: deshacerlo aquí no lo quitaría de allí.",
            "That commit is already pushed: undoing it here would not remove it from there.",
        )
        .into());
    }
    let message = read(folder, &["log", "-1", "--no-show-signature", "--format=%B", head, "--"])?;
    let output = plain(folder).args(["reset", "--soft", parent]).stdin(Stdio::null()).output().map_err(cannot_run)?;
    if output.status.success() {
        return Ok(message.trim().to_owned());
    }
    let error = String::from_utf8_lossy(&output.stderr).trim().to_owned();
    Err(format!("{}\n\n{error}", t("Git no ha podido deshacerlo.", "Git could not undo it.")))
}

/// Borra de este ordenador una rama terminada. La del servidor no se toca.
pub fn close(folder: &Path, name: &str) -> Result<(), String> {
    let all = branches(folder)?;
    if !all.iter().any(|b| b.name == name && b.local && !b.here && !b.main && b.done) {
        return Err(t(
            format!("No he cerrado «{name}»: tiene cosas que no están en la principal, o estás en ella."),
            format!("I have not closed “{name}”: it has things that are not on the main branch, or you are on it."),
        ));
    }
    let output = plain(folder).args(["branch", "-D", "--quiet", "--", name]).output().map_err(cannot_run)?;
    if output.status.success() {
        return Ok(());
    }
    let error = String::from_utf8_lossy(&output.stderr).trim().to_owned();
    Err(format!("{}\n\n{error}", t("Git no ha podido cerrarla.", "Git could not close it.")))
}

/// Mensajes de los commits que has hecho tú desde ese momento (segundos de Unix), en cualquier rama de aquí.
/// Se leen del historial, así que los deshechos no salen.
pub fn commits_since(folder: &Path, since: u64) -> Result<Vec<String>, String> {
    let since = format!("--since=@{since} +0000");
    let me = read(folder, &["config", "--get", "user.email"]).unwrap_or_default();
    let me = format!("--author=<{}>", me.trim());
    let mut args = vec!["log", "--branches", "--no-show-signature", "--no-merges", "--format=%s", &since];
    if me != "--author=<>" {
        args.extend(["--fixed-strings", &me]);
    }
    Ok(read(folder, &args)?.lines().map(str::to_owned).collect())
}

/// Lo que dice GitHub de las últimas pruebas automáticas, en JSON. Es una consulta pública, sin claves: con un
/// proyecto privado no contesta.
pub fn checks(place: &str) -> Result<String, String> {
    let repo = github_repo(place).ok_or(t("Este proyecto no está en GitHub.", "This project is not on GitHub."))?;
    let output = quiet("curl")
        .args(["-sSfL", "--proto", "=https", "--max-time", "15", "-H", "Accept: application/vnd.github+json"])
        .arg(format!("https://api.github.com/repos/{repo}/actions/runs?per_page=100"))
        .stdin(Stdio::null())
        .output()
        .map_err(|e| format!("{} ({e})", t("Sin semáforo: hace falta «curl».", "No checks: “curl” is needed.")))?;
    if output.status.success() {
        return Ok(String::from_utf8_lossy(&output.stdout).into_owned());
    }
    let error = String::from_utf8_lossy(&output.stderr);
    Err(if error.contains(" 404") {
        t("Sin semáforo: solo se ve en proyectos públicos.", "No checks: they only show on public projects.").into()
    } else if error.contains(" 403") || error.contains(" 429") {
        t("Sin semáforo: demasiadas consultas, prueba en un rato.", "No checks: too many requests, try again later.")
            .into()
    } else {
        format!("{}\n\n{}", t("Sin semáforo: GitHub no contesta.", "No checks: GitHub does not answer."), error.trim())
    })
}

fn is_plain(b: u8) -> bool {
    b.is_ascii_alphanumeric() || b"-._/".contains(&b)
}

/// `dueño/proyecto`, solo si está en GitHub.
fn github_repo(place: &str) -> Option<&str> {
    let repo = place.strip_prefix("github.com/")?;
    (repo.split('/').count() == 2 && repo.bytes().all(is_plain)).then_some(repo)
}

/// La página de GitHub para pedir que la rama entre en la principal. `None` si el proyecto no está en GitHub.
pub fn review_url(place: &str, branch: &str) -> Option<String> {
    let repo = github_repo(place)?;
    let branch: String =
        branch.bytes().map(|b| if is_plain(b) { (b as char).to_string() } else { format!("%{b:02X}") }).collect();
    Some(format!("https://github.com/{repo}/compare/{branch}?expand=1"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_every_kind_of_change() {
        let status = parse_status(
            "## main...origin/main [ahead 2]\0 M a.txt\0M  b con espacios.txt\0?? ñ.txt\0A  c\0 D d\0R  nuevo\0viejo\0UU e\0AA f\0",
        );
        assert_eq!((status.branch.as_str(), status.has_commits), ("main", true));
        let seen: Vec<_> = status.changes.iter().map(|c| (c.kind, c.path.as_str(), c.from.as_deref())).collect();
        use Kind::*;
        assert_eq!(
            seen,
            [
                (Modified, "a.txt", None),
                (Modified, "b con espacios.txt", None),
                (New, "ñ.txt", None),
                (New, "c", None),
                (Deleted, "d", None),
                (Renamed, "nuevo", Some("viejo")),
                (Conflict, "e", None),
                (Conflict, "f", None),
            ]
        );
        assert_eq!(parse_status("## No commits yet on dev\0").branch, "dev");
        assert!(!parse_status("## No commits yet on dev\0").has_commits);
        assert_eq!(parse_status("## HEAD (no branch)\0").branch, "sin rama");
    }

    #[test]
    fn diffs_a_real_repository_without_touching_it() {
        let dir = std::env::temp_dir().join(format!("oficina viva ñ {}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        let run = |args: &[&str]| {
            let who = ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "core.autocrlf=false"];
            assert!(git(&dir).args(who).args(args).output().unwrap().status.success(), "{args:?}");
        };
        let write = |name: &str, text: &str| fs::write(dir.join(name), text).unwrap();
        let look = |name: &str| {
            let status = status(&dir).unwrap();
            let change = status.changes.iter().find(|c| c.path == name).unwrap_or_else(|| panic!("falta {name}"));
            (change.kind, diff(&dir, &status, change).unwrap())
        };
        run(&["init", "-q"]);
        write("a.txt", "uno\n");
        run(&["add", "a.txt"]);
        assert!(look("a.txt").1.0.contains("\n+uno\n"), "preparado y sin ningún commit todavía");
        write("mudanza.txt", "1\n2\n3\n4\n5\n");
        run(&["add", "."]);
        run(&["commit", "-q", "-m", "primero"]);
        assert_eq!(status(&dir).unwrap().changes, []);

        write("a.txt", "dos\n");
        run(&["add", "a.txt"]);
        write("a.txt", "tres\n");
        let (kind, (text, cut)) = look("a.txt");
        assert!(text.contains("\n-uno\n+tres\n") && !cut, "junta lo preparado y lo que no: {text}");
        assert_eq!(kind, Kind::Modified);
        write("[raro] #.txt", "nuevo\n");
        assert!(look("[raro] #.txt").1.0.contains("\n+nuevo\n"));
        run(&["mv", "mudanza.txt", "casa.txt"]);
        let (kind, (text, _)) = look("casa.txt");
        assert!(kind == Kind::Renamed && text.contains("rename from mudanza.txt"), "{text}");
        write("largo.txt", &"línea larga\n".repeat(100_000));
        let (text, cut) = look("largo.txt").1;
        assert!(cut && text.len() as u64 <= MAX_DIFF && text.ends_with('\n'));

        // Mirar no cambia nada: el índice sigue byte a byte igual.
        let index = fs::read(dir.join(".git/index")).unwrap();
        look("a.txt");
        assert_eq!(fs::read(dir.join(".git/index")).unwrap(), index);

        assert_eq!(work_tree(&git_dir(&dir).unwrap()).unwrap().file_name(), dir.file_name());
        let other = dir.join("otro árbol");
        run(&["worktree", "add", "-q", "--detach", other.to_str().unwrap()]);
        assert_eq!(work_tree(&git_dir(&other).unwrap()).unwrap().file_name(), other.file_name());
        fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn commits_only_what_was_chosen() {
        let dir = std::env::temp_dir().join(format!("oficina viva commit ñ {}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        let run = |args: &[&str]| {
            let output = plain(&dir).args(args).output().unwrap();
            assert!(output.status.success(), "{args:?}: {}", String::from_utf8_lossy(&output.stderr));
            String::from_utf8(output.stdout).unwrap()
        };
        let write = |name: &str, text: &str| fs::write(dir.join(name), text).unwrap();
        let make = |paths: &[&str], message: &str| {
            commit(&dir, "main", &paths.iter().map(|p| p.to_string()).collect::<Vec<_>>(), message)
        };
        let last =
            || run(&["-c", "core.quotepath=false", "show", "--name-status", "--no-renames", "--format=%B", "HEAD"]);
        run(&["init", "-q", "-b", "main"]);
        for (key, value) in [("user.name", "t"), ("user.email", "t@example.com"), ("core.autocrlf", "false")] {
            run(&["config", key, value]);
        }
        for name in ["a.txt", "b.txt", "borrar.txt", "mover.txt"] {
            write(name, &format!("{name}\n1\n2\n3\n"));
        }
        make(&["a.txt", "b.txt", "borrar.txt", "mover.txt"], "primero").unwrap(); // sin ningún commit previo

        // Entra lo marcado, con su versión del disco; `b.txt` sigue preparado y `otro.txt`, sin añadir.
        write("a.txt", "preparado\n");
        write("b.txt", "de otro commit\n");
        run(&["add", "."]);
        write("a.txt", "en el disco\n");
        write("[ñ] #1.txt", "nuevo\n");
        write("otro.txt", "nuevo\n");
        fs::remove_file(dir.join("borrar.txt")).unwrap();
        run(&["mv", "mover.txt", "movido.txt"]);
        let message = "-m \"raro\" ñ\n\n# no es un comentario";
        make(&["a.txt", "[ñ] #1.txt", "borrar.txt", "movido.txt"], message).unwrap();
        assert_eq!(
            last().trim(),
            format!("{message}\n\n\nA\t[ñ] #1.txt\nM\ta.txt\nD\tborrar.txt\nD\tmover.txt\nA\tmovido.txt")
        );
        assert_eq!(run(&["show", "HEAD:a.txt"]), "en el disco\n");
        assert_eq!(run(&["status", "--porcelain"]), "M  b.txt\n?? otro.txt\n");

        // Si no sale, todo queda igual: ni commit, ni archivos preparados de más, ni nada borrado.
        let head = run(&["rev-parse", "HEAD"]);
        let hook = dir.join(".git/hooks/pre-commit");
        fs::create_dir_all(hook.parent().unwrap()).unwrap();
        fs::write(&hook, "#!/bin/sh\necho no me gusta >&2\nexit 1\n").unwrap();
        #[cfg(unix)]
        fs::set_permissions(&hook, std::os::unix::fs::PermissionsExt::from_mode(0o755)).unwrap();
        assert!(make(&["otro.txt", "b.txt"], "no").unwrap_err().contains("no me gusta"));
        fs::remove_file(&hook).unwrap();
        for (paths, message) in [(&["otro.txt"][..], "  \n"), (&[], "x"), (&["otro.txt", "no existe"], "x")] {
            assert!(make(paths, message).is_err());
        }
        assert!(commit(&dir, "otra", &["otro.txt".into()], "x").unwrap_err().contains("rama"));
        run(&["checkout", "-q", "--detach"]);
        assert!(commit(&dir, detached(), &["otro.txt".into()], "x").is_err());
        assert_eq!(run(&["rev-parse", "HEAD"]), head);
        assert_eq!(run(&["status", "--porcelain"]), "M  b.txt\n?? otro.txt\n");
        assert_eq!(fs::read_to_string(dir.join("otro.txt")).unwrap(), "nuevo\n");
        fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn never_shows_passwords() {
        for (url, shown) in [
            ("https://github.com/pablo/repo.git", "github.com/pablo/repo"),
            ("https://pablo:cl@ve@github.com/pablo/repo", "github.com/pablo/repo"),
            ("git@github.com:pablo/repo.git", "github.com/pablo/repo"),
            ("ssh://git@github.com:22/pablo/repo.git/", "github.com:22/pablo/repo"),
            ("C:/copias/repo.git", "C:/copias/repo"),
        ] {
            assert_eq!(place(url), shown);
        }
        let error = "fatal: unable to access 'https://ficha@github.com/a/b.git/': no\nvisita https://u:p@x";
        assert_eq!(
            without_passwords(error),
            "fatal: unable to access 'https://github.com/a/b.git/': no\nvisita https://x"
        );
    }

    #[test]
    fn pushes_only_what_was_seen_and_never_forces() {
        let root = std::env::temp_dir().join(format!("oficina viva push ñ {}", std::process::id()));
        let _ = fs::remove_dir_all(&root);
        fs::create_dir_all(&root).unwrap();
        let run = |folder: &str, args: &[&str]| {
            let who = ["-c", "user.name=t", "-c", "user.email=t@example.com"];
            let output = plain(&root.join(folder)).args(who).args(args).output().unwrap();
            assert!(output.status.success(), "{args:?}: {}", String::from_utf8_lossy(&output.stderr));
            String::from_utf8(output.stdout).unwrap().trim().to_owned()
        };
        let save = |folder: &str, text: &str| run(folder, &["commit", "-q", "--allow-empty", "-m", text]);
        for bare in ["server.git", "fork.git"] {
            run("", &["init", "-q", "--bare", "-b", "main", bare]);
        }
        run("", &["init", "-q", "-b", "main", "mine"]);
        let mine = root.join("mine");
        let look = || pending(&mine);
        let titles = |p: &Pending| p.commits.iter().map(|c| c.1.clone()).collect::<Vec<_>>();
        let send = |p: &Pending| push(&mine, "main", &p.head, &p.place);
        assert_eq!(look(), Ok(None), "sin commits no hay nada que subir");
        save("mine", "uno");
        assert!(look().unwrap_err().contains("conectado"));

        // Primera subida: crea la rama, la deja enlazada y no se lleva las etiquetas.
        run("mine", &["remote", "add", "origin", "../server.git"]);
        run("mine", &["config", "push.followTags", "true"]);
        run("mine", &["tag", "-a", "v1", "-m", "privada"]);
        let first = look().unwrap().unwrap();
        assert!(first.fresh && titles(&first) == ["uno"], "{first:?}");
        save("mine", "dos");
        assert!(send(&first).unwrap_err().contains("ha cambiado"));
        assert_eq!(run("server.git", &["for-each-ref"]), "", "no se sube lo que no se ha visto");
        send(&look().unwrap().unwrap()).unwrap();
        assert_eq!(run("server.git", &["for-each-ref", "--format=%(refname)"]), "refs/heads/main");
        assert_eq!(run("mine", &["rev-parse", "--symbolic-full-name", "@{upstream}"]), "refs/remotes/origin/main");
        let done = look().unwrap().unwrap();
        assert!(!done.fresh && done.commits.is_empty(), "{done:?}");

        // Alguien ha subido antes: se rechaza y lo suyo sigue allí, aunque la configuración pida forzar.
        run("", &["clone", "-q", "server.git", "other"]);
        save("other", "de otra persona");
        run("other", &["push", "-q"]);
        let theirs = run("server.git", &["rev-parse", "main"]);
        save("mine", "tres");
        run("mine", &["config", "remote.origin.push", "+refs/heads/*:refs/heads/*"]);
        let next = look().unwrap().unwrap();
        assert_eq!(titles(&next), ["tres"]);
        assert!(send(&next).unwrap_err().contains("Recógelos"));
        assert_eq!(run("server.git", &["rev-parse", "main"]), theirs);

        // Con un fork configurado para subir, va al fork.
        run("mine", &["remote", "add", "fork", "../fork.git"]);
        run("mine", &["config", "remote.pushDefault", "fork"]);
        let fork = look().unwrap().unwrap();
        assert!(fork.fresh && fork.remote == "fork" && fork.commits.len() == 3, "{fork:?}");
        send(&fork).unwrap();
        assert_eq!(run("fork.git", &["rev-parse", "main"]), run("mine", &["rev-parse", "HEAD"]));
        run("mine", &["checkout", "-q", "--detach"]);
        assert_eq!(look(), Ok(None));
        fs::remove_dir_all(&root).unwrap();
    }

    /// Repositorio `mine` con un servidor propio, los dos de usar y tirar.
    fn sandbox(name: &str) -> (PathBuf, impl Fn(&str, &[&str]) -> String) {
        let root = std::env::temp_dir().join(format!("oficina viva {name} ñ {}", std::process::id()));
        let _ = fs::remove_dir_all(&root);
        fs::create_dir_all(&root).unwrap();
        let base = root.clone();
        let run = move |folder: &str, args: &[&str]| {
            let who = ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "core.autocrlf=false"];
            let output = plain(&base.join(folder)).args(who).args(args).output().unwrap();
            assert!(output.status.success(), "{args:?}: {}", String::from_utf8_lossy(&output.stderr));
            String::from_utf8(output.stdout).unwrap().trim().to_owned()
        };
        run("", &["init", "-q", "--bare", "-b", "main", "server.git"]);
        run("", &["init", "-q", "-b", "main", "mine"]);
        run("mine", &["config", "core.autocrlf", "false"]);
        run("mine", &["remote", "add", "origin", "../server.git"]);
        fs::write(root.join("mine/a.txt"), "uno\n").unwrap();
        run("mine", &["add", "."]);
        run("mine", &["commit", "-q", "-m", "uno"]);
        run("mine", &["push", "-q", "-u", "origin", "main"]);
        (root, run)
    }

    #[test]
    fn a_branch_made_from_main_never_pushes_to_main() {
        let (root, run) = sandbox("destino");
        let mine = root.join("mine");
        run("mine", &["switch", "-q", "-c", "arreglo", "origin/main"]); // sigue a origin/main
        run("mine", &["commit", "-q", "--allow-empty", "-m", "a medias"]);
        let main = run("server.git", &["rev-parse", "main"]);
        let seen = pending(&mine).unwrap().unwrap();
        assert!(seen.fresh && seen.commits.len() == 1, "{seen:?}");
        push(&mine, "arreglo", &seen.head, &seen.place).unwrap();
        assert_eq!(run("server.git", &["rev-parse", "main"]), main);
        assert_eq!(run("server.git", &["rev-parse", "arreglo"]), seen.head);
        assert_eq!(run("mine", &["rev-parse", "--symbolic-full-name", "@{upstream}"]), "refs/remotes/origin/arreglo");

        // Rama protegida: se explica y no se pierde nada.
        let hook = root.join("server.git/hooks/pre-receive");
        fs::create_dir_all(hook.parent().unwrap()).unwrap();
        fs::write(&hook, "#!/bin/sh\necho 'error: GH006: Protected branch update failed' >&2\nexit 1\n").unwrap();
        #[cfg(unix)]
        fs::set_permissions(&hook, std::os::unix::fs::PermissionsExt::from_mode(0o755)).unwrap();
        run("mine", &["commit", "-q", "--allow-empty", "-m", "otro"]);
        let seen = pending(&mine).unwrap().unwrap();
        assert!(push(&mine, "arreglo", &seen.head, &seen.place).unwrap_err().contains("protegida"));
        assert_eq!(run("mine", &["rev-parse", "HEAD"]), seen.head);
        fs::remove_dir_all(&root).unwrap();
    }

    #[test]
    fn lists_creates_and_enters_branches() {
        let (root, run) = sandbox("ramas");
        let mine = root.join("mine");
        let names = || branches(&mine).unwrap().into_iter().map(|b| b.name).collect::<Vec<_>>();
        let find = |name: &str| branches(&mine).unwrap().into_iter().find(|b| b.name == name).unwrap();
        run("", &["clone", "-q", "server.git", "other"]);
        run("other", &["switch", "-q", "-c", "de/otra-persona"]);
        run("other", &["push", "-q", "-u", "origin", "HEAD"]);
        assert_eq!(names(), ["main"], "no se conecta sola");
        fetch(&mine).unwrap();
        let theirs = find("de/otra-persona");
        assert!(theirs.remote && !theirs.local && !theirs.main, "{theirs:?}");

        // Crear se lleva lo que no está guardado y no toca el servidor.
        fs::write(mine.join("a.txt"), "sin guardar\n").unwrap();
        fs::write(mine.join("nuevo.txt"), "nuevo\n").unwrap();
        create(&mine, "main", "nueva").unwrap();
        run("mine", &["commit", "-q", "--allow-empty", "-m", "dos"]);
        let new = find("nueva");
        assert!(new.here && new.local && !new.remote && new.ahead == 1, "{new:?}");
        assert_eq!(names().last().unwrap(), "main");
        assert!(find("main").main && !find("main").here);
        assert_eq!(status(&mine).unwrap().changes.len(), 2);
        for bad in ["NUEVA", "de/otra-persona", "con espacio", "-x", "HEAD", ""] {
            assert!(create(&mine, "nueva", bad).is_err(), "{bad}");
        }
        assert!(create(&mine, "main", "x").unwrap_err().contains("ha cambiado"));
        assert!(create(&mine, "nueva", "main/algo").unwrap_err().contains("choca"));

        fs::remove_dir_all(&root).unwrap();
    }

    #[test]
    fn enters_a_branch_that_is_only_on_the_server() {
        let (root, run) = sandbox("entrar");
        let mine = root.join("mine");
        run("mine", &["push", "-q", "origin", "main:refs/heads/de/otra-persona"]);
        fs::write(mine.join("a.txt"), "sin guardar\n").unwrap();
        let find = |name: &str| branches(&mine).unwrap().into_iter().find(|b| b.name == name).unwrap();
        switch(&mine, "main", "de/otra-persona").unwrap();
        assert!(find("de/otra-persona").here);
        assert_eq!(fs::read_to_string(mine.join("a.txt")).unwrap(), "sin guardar\n");
        assert!(switch(&mine, "de/otra-persona", "no-existe").unwrap_err().contains("ya no existe"));
        fs::remove_dir_all(&root).unwrap();
    }

    #[test]
    fn switching_never_loses_anything() {
        let (root, run) = sandbox("sin perder");
        let mine = root.join("mine");
        let write = |name: &str, text: &str| fs::write(mine.join(name), text).unwrap();
        let text = |name: &str| fs::read_to_string(mine.join(name)).unwrap();
        let here = || status(&mine).unwrap().branch;
        create(&mine, "main", "otra").unwrap();
        write("a.txt", "de otra\n");
        write(".env", "de otra\n");
        write("suelto.txt", "de otra\n");
        run("mine", &["add", "."]);
        run("mine", &["commit", "-q", "-m", "otra"]);
        switch(&mine, "otra", "main").unwrap();
        fs::write(root.join("mine/.git/info/exclude"), ".env\n").unwrap();

        // Un archivo cambiado, uno que Git no conoce y uno ignorado: los tres chocan y los tres siguen ahí.
        for name in ["a.txt", "suelto.txt", ".env"] {
            write(name, "mío\n");
            let error = switch(&mine, "main", "otra").unwrap_err();
            assert!(error.contains("chocan"), "{name}: {error}");
            assert_eq!((here().as_str(), text(name).as_str()), ("main", "mío\n"));
            if name == "a.txt" { write(name, "uno\n") } else { fs::remove_file(mine.join(name)).unwrap() }
        }

        fs::remove_dir_all(&root).unwrap();
    }

    #[test]
    fn does_not_leave_things_half_done() {
        let (root, run) = sandbox("a medias");
        let mine = root.join("mine");
        let write = |name: &str, text: &str| fs::write(mine.join(name), text).unwrap();
        run("mine", &["switch", "-q", "-c", "otra"]);
        write("a.txt", "de otra\n");
        run("mine", &["commit", "-q", "-a", "-m", "otra"]);
        run("mine", &["switch", "-q", "main"]);

        // Una mezcla a medias.
        write("a.txt", "de main\n");
        run("mine", &["commit", "-q", "-a", "-m", "main"]);
        let merge =
            plain(&mine).args(["-c", "user.name=t", "-c", "user.email=t@example.com", "merge", "otra"]).output();
        assert!(!merge.unwrap().status.success());
        let error = switch(&mine, "main", "otra").unwrap_err();
        assert!(error.contains("a medias"), "{error}");
        run("mine", &["merge", "--abort"]);

        // Commits que no están en ninguna rama: primero hay que darles una.
        run("mine", &["switch", "-q", "--detach"]);
        run("mine", &["commit", "-q", "--allow-empty", "-m", "suelto"]);
        let head = run("mine", &["rev-parse", "HEAD"]);
        assert!(switch(&mine, detached(), "main").unwrap_err().contains("perder"));
        create(&mine, detached(), "rescate").unwrap();
        assert_eq!(run("mine", &["rev-parse", "rescate"]), head);

        run("mine", &["worktree", "add", "-q", "../aparte", "otra"]);
        assert!(switch(&mine, "rescate", "otra").unwrap_err().contains("otra carpeta"));
        fs::remove_dir_all(&root).unwrap();
    }

    #[test]
    fn explains_errors_in_plain_words() {
        for (error, word) in [
            (" ! [rejected] main -> main (fetch first)", "Recógelos"),
            (
                "remote: error: GH013: Repository rule violations\nremote: Push cannot contain secrets\n ! [remote rejected] a",
                "clave",
            ),
            ("remote: error: GH013: Repository rule violations\n ! [remote rejected] a", "protegida"),
            ("fatal: unable to access 'https://u:p@github.com/a/b/': Could not resolve host: github.com", "conexión"),
            (
                "remote: Permission to a/b.git denied to c.\nfatal: unable to access 'x': The requested URL returned error: 403",
                "permiso",
            ),
            ("remote: Repository not found.\nfatal: repository 'https://github.com/a/b/' not found", "No encuentro"),
            ("raro", "Git no ha podido"),
        ] {
            let text = explain(error);
            assert!(text.split("\n\n").next().unwrap().contains(word) && !text.contains("u:p@"), "{text}");
        }
    }

    #[test]
    fn collects_what_is_new_without_losing_anything() {
        let (root, run) = sandbox("recoger");
        let mine = root.join("mine");
        let write = |folder: &str, name: &str, text: &str| fs::write(root.join(folder).join(name), text).unwrap();
        let text = |name: &str| fs::read_to_string(mine.join(name)).unwrap();
        run("mine", &["config", "user.name", "t"]);
        run("mine", &["config", "user.email", "t@example.com"]);
        run("", &["clone", "-q", "server.git", "other"]);
        let theirs = |name: &str, body: &str| {
            write("other", name, body);
            run("other", &["add", "."]);
            run("other", &["commit", "-q", "-m", name]);
            run("other", &["push", "-q"]);
        };
        assert_eq!(pull(&mine, "main"), Ok(0));

        // Solo hay cosas allí: llegan, y lo que tienes a medias en otro archivo se queda.
        write("mine", "mio.txt", "a medias\n");
        theirs("b.txt", "de otra persona\n");
        fetch(&mine).unwrap();
        assert_eq!(branches(&mine).unwrap()[0].behind, 1);
        assert_eq!(pull(&mine, "main"), Ok(1));
        assert_eq!((text("b.txt").as_str(), text("mio.txt").as_str()), ("de otra persona\n", "a medias\n"));

        // Chocan con algo sin guardar o ignorado: no se toca nada.
        theirs("a.txt", "de otra persona\n");
        theirs(".env", "de otra persona\n");
        fs::write(mine.join(".git/info/exclude"), ".env\n").unwrap();
        let head = run("mine", &["rev-parse", "HEAD"]);
        for (name, before) in [(".env", None), ("a.txt", Some("uno\n"))] {
            write("mine", name, "mío\n");
            assert!(pull(&mine, "main").unwrap_err().contains("chocan"), "{name}");
            assert_eq!((text(name).as_str(), run("mine", &["rev-parse", "HEAD"])), ("mío\n", head.clone()));
            match before {
                Some(before) => write("mine", name, before),
                None => fs::remove_file(mine.join(name)).unwrap(),
            }
        }
        assert_eq!(pull(&mine, "main"), Ok(2));
        fs::remove_dir_all(&root).unwrap();
    }

    #[test]
    fn joins_both_sides_only_when_it_is_safe() {
        let (root, run) = sandbox("juntar");
        let mine = root.join("mine");
        run("mine", &["config", "user.name", "t"]);
        run("mine", &["config", "user.email", "t@example.com"]);
        run("", &["clone", "-q", "server.git", "other"]);
        let save = |folder: &str, name: &str, body: &str| {
            fs::write(root.join(folder).join(name), body).unwrap();
            run(folder, &["add", "."]);
            run(folder, &["commit", "-q", "-m", name]);
        };
        save("other", "b.txt", "suyo\n");
        run("other", &["push", "-q"]);
        save("mine", "c.txt", "mío\n");
        fs::write(mine.join("a.txt"), "a medias\n").unwrap();
        assert!(pull(&mine, "main").unwrap_err().contains("sin guardar"));
        fs::write(mine.join("a.txt"), "uno\n").unwrap();
        assert_eq!(pull(&mine, "main"), Ok(1));
        assert!(mine.join("b.txt").exists() && mine.join("c.txt").exists());

        // Las mismas líneas en los dos lados.
        save("other", "a.txt", "suyo\n");
        run("other", &["push", "-q"]);
        save("mine", "a.txt", "mío\n");
        let head = run("mine", &["rev-parse", "HEAD"]);
        assert!(pull(&mine, "main").unwrap_err().contains("mismas líneas"));
        assert_eq!(run("mine", &["rev-parse", "HEAD"]), head);
        assert_eq!(status(&mine).unwrap().changes, []);
        assert_eq!(fs::read_to_string(mine.join("a.txt")).unwrap(), "mío\n");
        fs::remove_dir_all(&root).unwrap();
    }

    #[test]
    fn undoes_only_what_is_not_pushed() {
        let (root, run) = sandbox("deshacer");
        let mine = root.join("mine");
        let head = || run("mine", &["rev-parse", "HEAD"]);
        let first = head();
        assert!(undo(&mine, "main", &first).is_err(), "es el primero");
        run("mine", &["commit", "-q", "--allow-empty", "-m", "subido"]);
        run("mine", &["push", "-q"]);
        let pushed = head();
        assert!(undo(&mine, "main", &pushed).unwrap_err().contains("ya está subido"));
        fs::write(mine.join("a.txt"), "dos\n").unwrap();
        fs::write(mine.join("nuevo.txt"), "nuevo\n").unwrap();
        run("mine", &["add", "."]);
        run("mine", &["commit", "-q", "-m", "título\n\ncuerpo"]);
        fs::write(mine.join("a.txt"), "tres\n").unwrap();
        assert!(undo(&mine, "main", &pushed).unwrap_err().contains("ha cambiado"));
        assert_eq!(undo(&mine, "main", &head()), Ok("título\n\ncuerpo".into()));
        assert_eq!(head(), pushed);
        assert_eq!(fs::read_to_string(mine.join("a.txt")).unwrap(), "tres\n");
        assert_eq!(status(&mine).unwrap().changes.len(), 2);
        fs::remove_dir_all(&root).unwrap();
    }

    #[test]
    fn closes_only_finished_branches() {
        let (root, run) = sandbox("cerrar");
        let mine = root.join("mine");
        let done = |name: &str| branches(&mine).unwrap().into_iter().find(|b| b.name == name).unwrap().done;
        run("mine", &["branch", "vacia"]);
        run("mine", &["switch", "-q", "-c", "hecha"]);
        run("mine", &["commit", "-q", "--allow-empty", "-m", "hecha"]);
        run("mine", &["branch", "a-medias"]);
        assert!(!done("vacia") && !done("hecha"));
        run("mine", &["switch", "-q", "main"]);
        run("mine", &["merge", "-q", "--no-ff", "--no-edit", "hecha"]);
        assert!(!done("hecha"), "la principal del servidor aún no la tiene");
        assert!(close(&mine, "hecha").is_err());
        run("mine", &["push", "-q", "origin", "main", "hecha"]);
        run("mine", &["switch", "-q", "a-medias"]);
        run("mine", &["commit", "-q", "--allow-empty", "-m", "más"]);
        run("mine", &["switch", "-q", "hecha"]);
        assert!(done("hecha") && !done("a-medias") && !done("main"));
        assert!(close(&mine, "hecha").is_err(), "estás en ella");
        run("mine", &["switch", "-q", "main"]);
        assert!(close(&mine, "a-medias").is_err() && close(&mine, "main").is_err());
        close(&mine, "hecha").unwrap();
        assert_eq!(run("mine", &["branch", "--list", "hecha"]), "");
        assert_ne!(run("server.git", &["branch", "--list", "hecha"]), "", "la del servidor sigue");
        fs::remove_dir_all(&root).unwrap();
    }

    #[test]
    fn reads_what_you_did_today() {
        let (root, run) = sandbox("hoy");
        let mine = root.join("mine");
        run("mine", &["config", "user.email", "yo@example.com"]);
        let now = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_secs();
        for (who, message) in [("yo@example.com", "feat: mío"), ("noyo@example.com", "feat: ajeno")] {
            run("mine", &["commit", "-q", "--allow-empty", "-m", message, "--author", &format!("X <{who}>")]);
        }
        assert_eq!(commits_since(&mine, now - 60).unwrap(), ["feat: mío"]);
        assert_eq!(commits_since(&mine, now + 3600).unwrap(), [""; 0]);
        fs::remove_dir_all(&root).unwrap();
    }

    #[test]
    fn asks_for_a_review_only_on_github() {
        let url = |place, branch| review_url(place, branch);
        assert_eq!(
            url("github.com/a/b.c", "feat/ñ&x").as_deref(),
            Some("https://github.com/a/b.c/compare/feat/%C3%B1%26x?expand=1")
        );
        for place in [
            "gitlab.com/a/b",
            "github.com:22/a/b",
            "github.com/a",
            "github.com/a/b, github.com/a/c",
            "github.com/a/b?x",
        ] {
            assert_eq!(url(place, "x"), None, "{place}");
        }
    }
}
