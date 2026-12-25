//! Qué ha cambiado en un repositorio desde el último commit, cómo hacer el siguiente y cómo subirlos.
//! Usa el git instalado. Mirar no escribe nada, ni siquiera el índice, ni usa la red; solo lo hacen `commit` y `push`.

use crate::lang::t;
use std::ffi::OsStr;
use std::fs;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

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
    let mut git = Command::new("git");
    git.arg("-C").arg(folder);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        git.creation_flags(CREATE_NO_WINDOW); // sin una consola negra parpadeando
    }
    git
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
    let status = status(folder)?;
    if status.branch != branch {
        let now = status.branch;
        return Err(t(
            format!("La rama ha cambiado: ahora estás en {now}. Revísalo y vuelve a intentarlo."),
            format!("The branch has changed: you are now on {now}. Check it and try again."),
        ));
    }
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
    target: String,
    /// La rama no sigue a ninguna: al subirla, seguirá a la de destino.
    track: bool,
}

/// Igual que en `ui/git.js`.
const MAX_LOG: &str = "100";

/// Compara con lo último que se sabe del servidor, sin conectarse. `None` si no hay rama o commits.
pub fn pending(folder: &Path) -> Result<Option<Pending>, String> {
    let fields = ["HEAD", "refname", "objectname", "upstream", "upstream:remotename", "upstream:remoteref"];
    let format = fields.map(|f| format!("%({f})%00")).concat();
    let refs = read(folder, &["for-each-ref", &format!("--format={format}%(push:remotename)"), "refs/heads"])?;
    // La rama en la que estás es la del asterisco.
    let Some(current) = refs.lines().find(|l| l.starts_with('*')) else { return Ok(None) };
    let fields: Vec<&str> = current.split('\0').collect();
    let &[_, own, head, upstream, from, from_ref, to] = &fields[..] else {
        return Err(t("no entiendo la rama", "cannot make sense of the branch").into());
    };
    let branch = own.trim_start_matches("refs/heads/");
    // El remoto «.» es este mismo repositorio: una rama que sigue a otra local.
    let named = |name: &str| if name == "." { None } else { Some(name.to_owned()).filter(|n| !n.is_empty()) };
    let remote = match named(to).or(named(from)) {
        Some(remote) => remote,
        None => default_remote(&read(folder, &["remote"])?)?,
    };
    // Si se sube a otro sitio que del que se baja (un fork), allí la rama se llama igual que aquí.
    let (target, seen) = if remote == from && !from_ref.is_empty() && !upstream.is_empty() {
        (from_ref.to_owned(), upstream.to_owned())
    } else {
        (own.to_owned(), format!("refs/remotes/{remote}/{branch}"))
    };
    let fresh = read(folder, &["for-each-ref", "--format=%(objectname)", &seen])?.is_empty();
    let known = if fresh { format!("--remotes={remote}") } else { seen };
    let log = ["log", "--no-show-signature", "--format=%h%x09%s", "-n", MAX_LOG, head, "--not", &known, "--"];
    let commits = read(folder, &log)?;
    let commits = commits.lines().filter_map(|l| l.split_once('\t')).map(|(h, s)| (h.into(), s.into())).collect();
    let urls = read(folder, &["remote", "get-url", "--push", "--all", &remote])?;
    let place = urls.lines().map(place).collect::<Vec<_>>().join(", ");
    Ok(Some(Pending {
        branch: branch.into(),
        head: head.into(),
        place,
        fresh,
        commits,
        remote,
        target,
        track: upstream.is_empty(),
    }))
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
    git.arg("--").arg(&now.remote).arg(format!("refs/heads/{branch}:{}", now.target));
    // Sin terminal nadie podría contestar y se quedaría esperando. Las ventanas de acceso sí funcionan.
    git.env("GIT_TERMINAL_PROMPT", "0").env("SSH_ASKPASS_REQUIRE", "force").stdin(Stdio::null());
    let output = git.output().map_err(cannot_run)?;
    if output.status.success() {
        return Ok(());
    }
    let error = without_passwords(String::from_utf8_lossy(&output.stderr).trim());
    if error.contains("[rejected]") {
        return Err(format!(
            "{}\n\n{error}",
            t(
                "Allí hay commits que aquí no tienes. Tráelos antes con «git pull» en la terminal.",
                "There are commits there that you do not have here. Get them first with “git pull” in the terminal."
            )
        ));
    }
    Err(error)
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
        assert!(send(&next).unwrap_err().contains("git pull"));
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
}
