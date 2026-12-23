//! Qué está pasando en la oficina. No sabe nada de ventanas ni de Tauri, y recibe la hora
//! desde fuera: así los tests no tienen que esperar segundos reales.

use crate::signal::Signal;
use std::time::{Duration, Instant};

/// Descanso seguido antes de quedarse dormido.
pub const NAP_AFTER: Duration = Duration::from_secs(10 * 60);

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Mood {
    Resting,
    Asleep,
    Busy(Signal),
}

impl Mood {
    /// Nombre que usa la ventana (`ui/office.js`).
    pub fn name(self) -> &'static str {
        match self {
            Self::Resting => "idle",
            Self::Asleep => "asleep",
            Self::Busy(signal) => signal.name(),
        }
    }
}

/// La última señal manda hasta que caduca; después el personaje descansa y acaba durmiéndose.
pub struct Office {
    signal: Option<Signal>,
    /// Cuándo caduca la señal, que es cuando empieza el descanso.
    rest_from: Instant,
}

impl Office {
    pub fn new(now: Instant) -> Self {
        Self { signal: None, rest_from: now }
    }

    pub fn receive(&mut self, signal: Signal, now: Instant) {
        self.signal = Some(signal);
        self.rest_from = now + signal.lasts();
    }

    pub fn mood(&self, now: Instant) -> Mood {
        match self.signal {
            Some(signal) if now < self.rest_from => Mood::Busy(signal),
            _ if now < self.rest_from + NAP_AFTER => Mood::Resting,
            _ => Mood::Asleep,
        }
    }

    /// Tiempo hasta el próximo cambio; dormido no hay ninguno previsto.
    pub fn next_change(&self, now: Instant) -> Option<Duration> {
        match self.mood(now) {
            Mood::Busy(_) => Some(self.rest_from - now),
            Mood::Resting => Some(self.rest_from + NAP_AFTER - now),
            Mood::Asleep => None,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use Signal::*;

    const NANO: Duration = Duration::from_nanos(1);

    #[test]
    fn rests_and_then_falls_asleep() {
        let now = Instant::now();
        let office = Office::new(now);
        assert_eq!(office.mood(now), Mood::Resting);
        assert_eq!(office.mood(now + NAP_AFTER - NANO), Mood::Resting);
        assert_eq!(office.mood(now + NAP_AFTER), Mood::Asleep);
        assert_eq!(office.next_change(now + NAP_AFTER), None);
    }

    #[test]
    fn every_signal_wakes_shows_and_then_rests() {
        for signal in Signal::ALL {
            let start = Instant::now();
            let (mut office, now) = (Office::new(start), start + NAP_AFTER * 2);
            office.receive(signal, now);
            assert_eq!(office.mood(now + signal.lasts() - NANO), Mood::Busy(signal));
            assert_eq!(office.mood(now + signal.lasts()), Mood::Resting);
        }
    }

    #[test]
    fn repeated_work_extends_the_shift() {
        let now = Instant::now();
        let mut office = Office::new(now);
        office.receive(Working, now);
        office.receive(Working, now + Working.lasts() / 2);
        assert_eq!(office.mood(now + Working.lasts()), Mood::Busy(Working));
    }

    #[test]
    fn the_latest_signal_wins() {
        let now = Instant::now();
        let mut office = Office::new(now);
        for signal in [Working, Failed, Working, Passed, Commit] {
            office.receive(signal, now);
            assert_eq!(office.mood(now), Mood::Busy(signal));
        }
    }

    #[test]
    fn next_change_lands_exactly_on_a_different_mood() {
        // Si esto falla, el hilo puede dormirse para siempre con el personaje a medias.
        let mut now = Instant::now();
        let mut office = Office::new(now);
        office.receive(Working, now);
        let mut seen = vec![office.mood(now)];
        while let Some(left) = office.next_change(now) {
            assert_eq!(office.mood(now + left - NANO), office.mood(now));
            now += left;
            seen.push(office.mood(now));
        }
        assert_eq!(seen, [Mood::Busy(Working), Mood::Resting, Mood::Asleep]);
    }
}
