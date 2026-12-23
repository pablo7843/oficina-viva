//! Señales que recibe la oficina y cómo viajan desde la terminal hasta la ventana.

use std::io;
use std::net::{Ipv4Addr, SocketAddrV4, UdpSocket};
use std::time::Duration;

/// Solo en este equipo: nada escucha ni sale a la red.
const ADDR: SocketAddrV4 = SocketAddrV4::new(Ipv4Addr::LOCALHOST, 47813);

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Signal {
    Working,
    Passed,
    Failed,
    Commit,
}

impl Signal {
    pub const ALL: [Signal; 4] = [Self::Working, Self::Passed, Self::Failed, Self::Commit];

    /// Nombre que usan tanto el mensaje como la ventana (`ui/main.js`).
    pub fn name(self) -> &'static str {
        match self {
            Self::Working => "working",
            Self::Passed => "passed",
            Self::Failed => "failed",
            Self::Commit => "commit",
        }
    }

    pub fn parse(message: &[u8]) -> Option<Self> {
        Self::ALL.into_iter().find(|s| s.name().as_bytes() == message)
    }

    /// Cuánto se nota cada señal si no llega otra.
    pub fn lasts(self) -> Duration {
        Duration::from_secs(match self {
            Self::Working | Self::Failed => 8,
            Self::Passed | Self::Commit => 6,
        })
    }

    /// Envía y olvida: si la ventana está cerrada, el aviso se pierde sin molestar.
    pub fn send(self) -> io::Result<()> {
        UdpSocket::bind((Ipv4Addr::LOCALHOST, 0))?.send_to(self.name().as_bytes(), ADDR)?;
        Ok(())
    }
}

/// Mensaje de una segunda ventana a la primera: «enséñate tú, que yo me voy».
const SHOW: &[u8] = b"show";

/// El puerto hace también de cerrojo: quien lo tiene es la única oficina abierta.
/// Si ya hay otra, le pide que se muestre y devuelve `None`.
// ponytail: si otro programa ocupara el puerto, la app no se abriría; elegir otro puerto si llega a pasar.
pub fn open() -> io::Result<Option<UdpSocket>> {
    match UdpSocket::bind(ADDR) {
        Ok(socket) => Ok(Some(socket)),
        Err(e) if e.kind() == io::ErrorKind::AddrInUse => {
            UdpSocket::bind((Ipv4Addr::LOCALHOST, 0))?.send_to(SHOW, ADDR)?;
            Ok(None)
        }
        Err(e) => Err(e),
    }
}

/// Atiende los avisos de la terminal hasta que `on_signal` devuelve `false`.
pub fn listen(socket: UdpSocket, on_signal: impl Fn(Signal) -> bool, on_show: impl Fn()) {
    let mut buffer = [0; 16];
    loop {
        // Un mensaje raro o demasiado largo no debe tumbar la escucha: se ignora.
        let Ok(size) = socket.recv(&mut buffer) else { continue };
        match Signal::parse(&buffer[..size]) {
            Some(signal) if !on_signal(signal) => return,
            None if &buffer[..size] == SHOW => on_show(),
            _ => {}
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn names_round_trip_and_junk_is_ignored() {
        for signal in Signal::ALL {
            assert_eq!(Signal::parse(signal.name().as_bytes()), Some(signal));
        }
        for junk in [&b""[..], b"passed\n", b"PASSED", b"POST / HTTP/1.1", &[0xff; 16]] {
            assert_eq!(Signal::parse(junk), None);
        }
    }
}
