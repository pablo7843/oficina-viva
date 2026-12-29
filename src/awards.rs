//! Contadores y logros. Los logros no se guardan: se deducen de los contadores.

use crate::lang::t;
use crate::signal::Signal;
use std::path::{Path, PathBuf};
use std::{fs, io};

pub fn stats_path() -> io::Result<PathBuf> {
    crate::home_file(".oficina-viva-logros.txt")
}

#[derive(Debug, Default, Clone, PartialEq, Eq)]
pub struct Stats {
    commits: u32,
    passed: u32,
    failed: u32,
    /// Veces seguidas en verde ahora mismo, y la mejor racha.
    streak: u32,
    best_streak: u32,
    /// Veces que ha salido bien justo después de fallar.
    comebacks: u32,
}

pub struct Award {
    /// En español y en inglés.
    name: (&'static str, &'static str),
    how: (&'static str, &'static str),
    goal: u32,
    count: fn(&Stats) -> u32,
}

pub const AWARDS: [Award; 8] = [
    Award {
        name: ("Primer disquete", "First floppy"),
        how: ("Haz un commit", "Make a commit"),
        goal: 1,
        count: |s| s.commits,
    },
    Award {
        name: ("Caja de disquetes", "Box of floppies"),
        how: ("Haz 10 commits", "Make 10 commits"),
        goal: 10,
        count: |s| s.commits,
    },
    Award {
        name: ("Archivo histórico", "Historic archive"),
        how: ("Haz 100 commits", "Make 100 commits"),
        goal: 100,
        count: |s| s.commits,
    },
    Award {
        name: ("En verde", "All green"),
        how: ("Que algo salga bien", "Get something right"),
        goal: 1,
        count: |s| s.passed,
    },
    Award {
        name: ("Semáforo roto", "Stuck on green"),
        how: ("50 veces en verde", "Go green 50 times"),
        goal: 50,
        count: |s| s.passed,
    },
    Award {
        name: ("Le pasa a todos", "Happens to us all"),
        how: ("Que algo falle", "Make something fail"),
        goal: 1,
        count: |s| s.failed,
    },
    Award {
        name: ("Remontada", "Comeback"),
        how: ("Acierta tras un fallo", "Pass after a failure"),
        goal: 1,
        count: |s| s.comebacks,
    },
    Award {
        name: ("Imparable", "Unstoppable"),
        how: ("5 seguidas en verde", "5 greens in a row"),
        goal: 5,
        count: |s| s.best_streak,
    },
];

impl Award {
    pub fn name(&self) -> &'static str {
        t(self.name.0, self.name.1)
    }

    pub fn how(&self) -> &'static str {
        t(self.how.0, self.how.1)
    }

    /// Progreso, sin pasar de la meta: `(3, 10)`.
    pub fn progress(&self, stats: &Stats) -> (u32, u32) {
        ((self.count)(stats).min(self.goal), self.goal)
    }

    fn earned(&self, stats: &Stats) -> bool {
        (self.count)(stats) >= self.goal
    }
}

impl Stats {
    /// Tampoco se guardan: 5 por commit, 3 por arreglar un fallo y 1 por acierto. Se gastan en nada: solo desbloquean.
    pub fn points(&self) -> u32 {
        self.commits * 5 + self.comebacks * 3 + self.passed
    }

    /// Aciertos y fallos arreglados.
    pub fn totals(&self) -> (u32, u32) {
        (self.passed, self.comebacks)
    }

    /// Apunta la señal y devuelve los logros recién conseguidos.
    pub fn record(&mut self, signal: Signal) -> Vec<&'static Award> {
        let before = self.clone();
        match signal {
            Signal::Working => {}
            Signal::Commit => self.commits += 1,
            Signal::Failed => {
                self.failed += 1;
                self.streak = 0;
            }
            Signal::Passed => {
                self.passed += 1;
                if self.failed > 0 && self.streak == 0 {
                    self.comebacks += 1;
                }
                self.streak += 1;
                self.best_streak = self.best_streak.max(self.streak);
            }
        }
        AWARDS.iter().filter(|a| a.earned(self) && !a.earned(&before)).collect()
    }

    fn fields(&mut self) -> [(&'static str, &mut u32); 6] {
        [
            ("commits", &mut self.commits),
            ("aciertos", &mut self.passed),
            ("fallos", &mut self.failed),
            ("racha", &mut self.streak),
            ("mejor_racha", &mut self.best_streak),
            ("remontadas", &mut self.comebacks),
        ]
    }

    /// Un fichero dañado es un error, no un cero: así no se pisa el progreso guardado.
    pub fn load(path: &Path) -> io::Result<Self> {
        let text = match fs::read_to_string(path) {
            Err(e) if e.kind() == io::ErrorKind::NotFound => return Ok(Self::default()),
            other => other?,
        };
        let mut stats = Self::default();
        for (name, value) in stats.fields() {
            *value = text
                .lines()
                .find_map(|line| line.strip_prefix(name)?.strip_prefix(' ')?.trim().parse().ok())
                .ok_or_else(|| {
                    io::Error::new(
                        io::ErrorKind::InvalidData,
                        format!("{} «{name}»", t("falta o está mal", "missing or wrong:")),
                    )
                })?;
        }
        Ok(stats)
    }

    /// Escribe aparte y renombra: un corte a medias no deja el fichero roto.
    pub fn save(&self, path: &Path) -> io::Result<()> {
        let text: String = self.clone().fields().iter().map(|(name, value)| format!("{name} {value}\n")).collect();
        let draft = path.with_extension("tmp");
        fs::write(&draft, text)?;
        fs::rename(&draft, path)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use Signal::*;

    fn earn(stats: &mut Stats, signals: &[Signal]) -> Vec<&'static str> {
        signals.iter().flat_map(|s| stats.record(*s)).map(|a| a.name()).collect()
    }

    #[test]
    fn each_award_is_given_once() {
        let mut stats = Stats::default();
        assert_eq!(earn(&mut stats, &[Working]), [""; 0]);
        assert_eq!(earn(&mut stats, &[Commit; 10]), ["Primer disquete", "Caja de disquetes"]);
        assert_eq!(earn(&mut stats, &[Commit; 90]), ["Archivo histórico"]);
        assert_eq!(earn(&mut stats, &[Commit; 90]), [""; 0]);
    }

    #[test]
    fn comeback_needs_a_failure_right_before() {
        let mut stats = Stats::default();
        assert_eq!(earn(&mut stats, &[Passed, Passed]), ["En verde"]);
        assert_eq!(earn(&mut stats, &[Failed, Working, Passed]), ["Le pasa a todos", "Remontada"]);
    }

    #[test]
    fn points_come_from_what_you_do() {
        let mut stats = Stats::default();
        earn(&mut stats, &[Working, Commit, Commit, Failed, Passed, Passed]);
        assert_eq!((stats.points(), stats.totals()), (15, (2, 1)));
    }

    #[test]
    fn a_failure_breaks_the_streak() {
        let mut stats = Stats::default();
        earn(&mut stats, &[Passed, Passed, Passed, Passed, Failed, Passed]);
        assert_eq!(stats.best_streak, 4);
        assert_eq!(earn(&mut stats, &[Passed; 4]), ["Imparable"]);
    }

    #[test]
    fn saves_loads_and_refuses_damaged_files() {
        let path = std::env::temp_dir().join(format!("oficina-viva-logros-{}.txt", std::process::id()));
        assert_eq!(Stats::load(&path).unwrap(), Stats::default(), "sin fichero se empieza de cero");
        let mut stats = Stats::default();
        earn(&mut stats, &[Commit, Failed, Passed, Passed]);
        stats.save(&path).unwrap();
        stats.save(&path).unwrap(); // también sobre uno existente
        assert_eq!(Stats::load(&path).unwrap(), stats);
        fs::write(&path, "commits muchos\n").unwrap();
        assert!(Stats::load(&path).is_err());
        fs::remove_file(&path).unwrap();
    }
}
