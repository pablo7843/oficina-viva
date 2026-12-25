//! Lo que comparten la ventana (`oficina-viva`) y el comando de terminal (`oficina`).

pub mod awards;
pub mod git;
pub mod lang;
pub mod office;
pub mod signal;
pub mod watch;

use std::io;
use std::path::PathBuf;

/// Fichero propio en la carpeta del usuario.
fn home_file(name: &str) -> io::Result<PathBuf> {
    std::env::home_dir().map(|home| home.join(name)).ok_or_else(|| {
        io::Error::new(
            io::ErrorKind::NotFound,
            lang::t("no encuentro tu carpeta de usuario", "cannot find your home folder"),
        )
    })
}
