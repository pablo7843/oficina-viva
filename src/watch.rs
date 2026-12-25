//! Repositorios vigilados y detección de commits.
//!
//! Git anota cada movimiento de HEAD en `logs/HEAD`. Basta con leer lo que se añade ahí:
//! no se miran los archivos del proyecto ni se guarda nada de los commits: el hash y el mensaje
//! solo pasan a la ventana para enseñarlos.

use std::collections::HashMap;
use std::fs::{self, File};
use std::io::{self, Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use std::time::Duration;

/// Lista de carpetas `.git` vigiladas, una por línea.
pub fn list_path() -> io::Result<PathBuf> {
    crate::home_file(".oficina-viva.txt")
}

pub fn load(list: &Path) -> io::Result<Vec<PathBuf>> {
    match fs::read_to_string(list) {
        Ok(text) => Ok(text.lines().filter(|l| !l.trim().is_empty()).map(PathBuf::from).collect()),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(Vec::new()),
        Err(e) => Err(e),
    }
}

pub fn save(list: &Path, repos: &[PathBuf]) -> io::Result<()> {
    fs::write(list, repos.iter().map(|r| format!("{}\n", r.display())).collect::<String>())
}

/// Empieza o deja de vigilar el repositorio de esa carpeta. Devuelve su `.git`.
pub fn set_watched(folder: &Path, wanted: bool) -> Result<PathBuf, String> {
    let repo = crate::git::git_dir(folder)?;
    let file = list_path().map_err(|e| e.to_string())?;
    let mut repos = load(&file).map_err(|e| e.to_string())?;
    repos.retain(|r| *r != repo);
    if wanted {
        repos.push(repo.clone());
    }
    save(&file, &repos)
        .map_err(|e| format!("{} {}: {e}", crate::lang::t("no puedo guardar", "cannot save"), file.display()))?;
    Ok(repo)
}

/// Lo que se enseña de un commit.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Commit {
    /// Los siete primeros caracteres.
    pub hash: String,
    /// Primera línea del mensaje.
    pub message: String,
}

/// Lee por dónde iba el historial de un repositorio.
struct Reflog {
    path: PathBuf,
    read: u64,
}

impl Reflog {
    /// Empieza por el final: los commits antiguos no se celebran.
    fn new(git_dir: &Path) -> Self {
        let path = git_dir.join("logs").join("HEAD");
        let read = fs::metadata(&path).map_or(0, |m| m.len());
        Self { path, read }
    }

    /// Los commits que ha habido desde la última vez.
    fn new_commits(&mut self) -> io::Result<Vec<Commit>> {
        let size = match fs::metadata(&self.path) {
            Ok(meta) => meta.len(),
            // Repositorio recién creado, sin commits todavía.
            Err(e) if e.kind() == io::ErrorKind::NotFound => 0,
            Err(e) => return Err(e),
        };
        if size <= self.read {
            self.read = size; // Si ha encogido, git ha limpiado el historial.
            return Ok(Vec::new());
        }
        let mut file = File::open(&self.path)?;
        file.seek(SeekFrom::Start(self.read))?;
        let mut added = Vec::new();
        file.read_to_end(&mut added)?;
        // Una línea a medio escribir se deja para la próxima vuelta.
        let complete = added.iter().rposition(|b| *b == b'\n').map_or(0, |i| i + 1);
        self.read += complete as u64;
        Ok(added[..complete].split(|b| *b == b'\n').filter_map(parse).collect())
    }
}

/// Formato: `<antes> <después> <autor> <fecha>\t<acción>: <mensaje>`.
/// `None` si no es un commit, sino un cambio de rama, un `reset`...
fn parse(line: &[u8]) -> Option<Commit> {
    let line = String::from_utf8_lossy(line);
    let (head, entry) = line.split_once('\t')?;
    if !entry.starts_with("commit:") && !entry.starts_with("commit (") {
        return None;
    }
    let hash = head.split(' ').nth(1)?.chars().take(7).collect();
    let message = entry.split_once(':')?.1.trim().to_owned();
    Some(Commit { hash, message })
}

/// Avisa de cada commit hasta que `on_commit` devuelve `false`. Relee la lista en cada vuelta,
/// así que `oficina watch` surte efecto sin reiniciar la ventana.
// ponytail: un sondeo por segundo; pasar a avisos del sistema (crate notify) si hay cientos de repos.
pub fn commits(list: &Path, on_commit: impl Fn(Commit) -> bool) {
    let mut logs: HashMap<PathBuf, Reflog> = HashMap::new();
    loop {
        // Si la lista no se puede leer ahora mismo, se sigue con la que había.
        if let Ok(repos) = load(list) {
            logs.retain(|repo, _| repos.contains(repo));
            for repo in repos {
                logs.entry(repo).or_insert_with_key(|repo| Reflog::new(repo));
            }
        }
        for (repo, log) in &mut logs {
            match log.new_commits() {
                Ok(new) => {
                    if !new.into_iter().all(&on_commit) {
                        return;
                    }
                }
                Err(e) => eprintln!("{} {}: {e}", crate::lang::t("no puedo leer", "cannot read"), repo.display()),
            }
        }
        std::thread::sleep(Duration::from_secs(1));
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    const WHO: &str = "0000000000 1a2b3c4d5e Ana <ana@example.com> 1766480000 +0100";

    #[test]
    fn only_commits_count() {
        for action in ["commit: algo", "commit (initial): algo", "commit (amend): algo", "commit (merge): algo"] {
            let commit = parse(format!("{WHO}\t{action}").as_bytes()).expect(action);
            assert_eq!((commit.hash.as_str(), commit.message.as_str()), ("1a2b3c4", "algo"), "{action}");
        }
        for action in ["checkout: moving from commit: a to b", "reset: moving to HEAD~1", "pull: Fast-forward", ""] {
            assert_eq!(parse(format!("{WHO}\t{action}").as_bytes()), None, "{action}");
        }
        assert_eq!(parse(b"commit: sin tabulador"), None);
        let message = |line: String| parse(line.as_bytes()).unwrap().message;
        assert_eq!(message(format!("{WHO}\tcommit: feat: añade: cosas")), "feat: añade: cosas");
        assert_eq!(message(format!("{WHO}\tcommit:")), "", "mensaje vacío");
    }

    #[test]
    fn reads_only_what_is_new() {
        let dir = std::env::temp_dir().join(format!("oficina-viva-test-{}", std::process::id()));
        let path = dir.join("logs").join("HEAD");
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        let add = |text: String| {
            let mut file = File::options().create(true).append(true).open(&path).unwrap();
            file.write_all(text.as_bytes()).unwrap();
        };

        let new =
            |log: &mut Reflog| -> Vec<String> { log.new_commits().unwrap().into_iter().map(|c| c.message).collect() };

        add(format!("{WHO}\tcommit (initial): viejo\n"));
        let mut log = Reflog::new(&dir);
        assert_eq!(new(&mut log), [""; 0], "los antiguos no cuentan");

        add(format!("{WHO}\tcheckout: moving from a to b\n"));
        assert_eq!(new(&mut log), [""; 0]);

        add(format!("{WHO}\tcommit: a me"));
        assert_eq!(new(&mut log), [""; 0], "línea incompleta");
        add("dias\n".into());
        assert_eq!(new(&mut log), ["a medias"]);
        assert_eq!(new(&mut log), [""; 0], "cada commit se avisa una vez");

        fs::write(&path, "").unwrap();
        assert_eq!(new(&mut log), [""; 0], "historial limpiado");
        add(format!("{WHO}\tcommit: uno\n{WHO}\tcommit: dos\n"));
        assert_eq!(new(&mut log), ["uno", "dos"]);

        fs::remove_dir_all(&dir).unwrap();
    }
}
