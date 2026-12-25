//! `oficina`: el comando de terminal que avisa a la ventana.

use oficina_core::{lang::t, signal::Signal, watch};
use std::ffi::{OsStr, OsString};
use std::io;
use std::path::Path;
use std::process::{Child, Command, ExitCode};
use std::sync::mpsc::{RecvTimeoutError, channel};
use std::time::Duration;

const HELP_ES: &str = "Uso:
  oficina run <comando> [argumentos]   Ejecuta el comando y cuenta a la oficina cómo va
  oficina watch [carpeta]              Celebra los commits de ese repositorio
  oficina unwatch [carpeta]            Deja de vigilarlo
  oficina list                         Muestra los repositorios vigilados";
const HELP_EN: &str = "Usage:
  oficina run <command> [arguments]    Runs the command and tells the office how it goes
  oficina watch [folder]               Celebrates the commits of that repository
  oficina unwatch [folder]             Stops watching it
  oficina list                         Shows the watched repositories";

/// Menor que lo que dura `Working`, para que un comando largo no parezca un descanso.
const HEARTBEAT: Duration = Duration::from_secs(3);

type Result<T> = std::result::Result<T, String>;

fn main() -> ExitCode {
    let mut args = std::env::args_os().skip(1);
    let action = args.next().unwrap_or_default();
    let rest: Vec<OsString> = args.collect();
    let done = match (action.to_str(), rest.as_slice()) {
        (Some("run"), [program, args @ ..]) => {
            return run(program, args).unwrap_or_else(|e| {
                eprintln!("oficina: {e}");
                ExitCode::from(127)
            });
        }
        (Some("watch"), [] | [_]) => set_watched(rest.first(), true),
        (Some("unwatch"), [] | [_]) => set_watched(rest.first(), false),
        (Some("list"), []) => list(),
        (Some("help" | "--help" | "-h"), _) => {
            println!("{}", t(HELP_ES, HELP_EN));
            Ok(())
        }
        _ => Err(format!("{}\n{}", t("no entiendo la orden", "unknown command"), t(HELP_ES, HELP_EN))),
    };
    match done {
        Ok(()) => ExitCode::SUCCESS,
        Err(e) => {
            eprintln!("oficina: {e}");
            ExitCode::from(2)
        }
    }
}

/// Avisar es un extra: si falla, el comando del usuario sigue igual.
fn tell(signal: Signal) {
    let _ = signal.send();
}

fn run(program: &OsString, args: &[OsString]) -> Result<ExitCode> {
    let mut child = spawn(program, args)
        .map_err(|e| format!("{} {}: {e}", t("no puedo ejecutar", "cannot run"), program.display()))?;
    let lost = t("he perdido el comando", "lost track of the command");
    let (tx, rx) = channel();
    std::thread::spawn(move || tx.send(child.wait()));
    let status = loop {
        tell(Signal::Working);
        match rx.recv_timeout(HEARTBEAT) {
            Ok(status) => break status.map_err(|e| format!("{lost}: {e}"))?,
            Err(RecvTimeoutError::Timeout) => {}
            Err(RecvTimeoutError::Disconnected) => return Err(lost.into()),
        }
    };
    tell(if status.success() { Signal::Passed } else { Signal::Failed });
    // Mismo código de salida que el comando, para no romper scripts. `ExitCode` recortaría a un byte los de Windows.
    std::process::exit(status.code().unwrap_or(1))
}

/// En Windows, `npm` y compañía son ficheros `.cmd` y hay que nombrarlos enteros.
fn spawn(program: &OsString, args: &[OsString]) -> io::Result<Child> {
    let first = Command::new(program).args(args).spawn();
    match first {
        Err(e) if cfg!(windows) && e.kind() == io::ErrorKind::NotFound => {
            let mut script = program.clone();
            script.push(".cmd");
            Command::new(script).args(args).spawn().map_err(|_| e)
        }
        other => other,
    }
}

fn set_watched(folder: Option<&OsString>, wanted: bool) -> Result<()> {
    let repo = watch::set_watched(Path::new(folder.map_or(OsStr::new("."), |f| f)), wanted)?;
    let done = if wanted { t("Vigilando", "Watching") } else { t("Ya no vigilo", "No longer watching") };
    println!("{done} {}", repo.display());
    Ok(())
}

fn list() -> Result<()> {
    let file = watch::list_path().map_err(|e| e.to_string())?;
    let repos = watch::load(&file).map_err(|e| e.to_string())?;
    if repos.is_empty() {
        println!(
            "{}",
            t(
                "No vigilo ningún repositorio. Añade uno con: oficina watch <carpeta>",
                "Not watching any repository. Add one with: oficina watch <folder>"
            )
        );
    }
    for repo in repos {
        println!("{}", repo.display());
    }
    Ok(())
}
