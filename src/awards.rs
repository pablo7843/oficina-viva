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
    pushes: u32,
    pulls: u32,
    /// Ramas creadas y cerradas desde el edificio.
    branches: u32,
    closed: u32,
    pets: u32,
    coffees: u32,
    /// Commits antes de las ocho y de madrugada.
    early: u32,
    late: u32,
    /// Días con algún commit, los que van seguidos, el récord y el último, contado desde 1970.
    days: u32,
    run: u32,
    best_run: u32,
    last_day: u32,
}

/// Lo que se hace en la ventana y también cuenta.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Deed {
    Push,
    Pull,
    Branch,
    Close,
    Pet,
    Coffee,
}

pub struct Award {
    /// El dibujo de la medalla y el premio que desbloquea se buscan por este nombre en `ui/`.
    pub id: &'static str,
    /// En español y en inglés.
    name: (&'static str, &'static str),
    how: (&'static str, &'static str),
    goal: u32,
    count: fn(&Stats) -> u32,
}

type Text = (&'static str, &'static str);
const fn award(id: &'static str, name: Text, how: Text, goal: u32, count: fn(&Stats) -> u32) -> Award {
    Award { id, name, how, goal, count }
}

pub const AWARDS: [Award; 24] = [
    award("floppy", ("Primer disquete", "First floppy"), ("Haz un commit", "Make a commit"), 1, |s| s.commits),
    award("box", ("Caja de disquetes", "Box of floppies"), ("Haz 10 commits", "Make 10 commits"), 10, |s| s.commits),
    award("archive", ("Archivo histórico", "Historic archive"), ("Haz 100 commits", "Make 100 commits"), 100, |s| {
        s.commits
    }),
    award("servers", ("Sala de servidores", "Server room"), ("Haz 500 commits", "Make 500 commits"), 500, |s| {
        s.commits
    }),
    award("habit", ("Costumbre", "Habit"), ("Commits 3 días seguidos", "Commits 3 days in a row"), 3, |s| s.best_run),
    award(
        "week",
        ("Semana redonda", "Perfect week"),
        ("Commits 7 días seguidos", "Commits 7 days in a row"),
        7,
        |s| s.best_run,
    ),
    award(
        "month",
        ("Un mes de oficio", "A month of craft"),
        ("30 días con commits", "30 days with commits"),
        30,
        |s| s.days,
    ),
    award("early", ("Madrugador", "Early bird"), ("Un commit antes de las 8", "A commit before 8 am"), 1, |s| s.early),
    award("owl", ("Búho", "Night owl"), ("Un commit de madrugada", "A commit after midnight"), 1, |s| s.late),
    award("green", ("En verde", "All green"), ("Que algo salga bien", "Get something right"), 1, |s| s.passed),
    award("lights", ("Semáforo roto", "Stuck on green"), ("50 veces en verde", "Go green 50 times"), 50, |s| s.passed),
    award("unstoppable", ("Imparable", "Unstoppable"), ("5 seguidas en verde", "5 greens in a row"), 5, |s| {
        s.best_streak
    }),
    award("untouchable", ("Intocable", "Untouchable"), ("20 seguidas en verde", "20 greens in a row"), 20, |s| {
        s.best_streak
    }),
    award("bug", ("Le pasa a todos", "Happens to us all"), ("Que algo falle", "Make something fail"), 1, |s| s.failed),
    award("comeback", ("Remontada", "Comeback"), ("Acierta tras un fallo", "Pass after a failure"), 1, |s| s.comebacks),
    award("lives", ("Siete vidas", "Seven lives"), ("7 fallos arreglados", "Fix 7 failures"), 7, |s| s.comebacks),
    award("parcel", ("Primer envío", "First delivery"), ("Sube tus commits", "Push your commits"), 1, |s| s.pushes),
    award("courier", ("Repartidor", "Courier"), ("Sube commits 15 veces", "Push 15 times"), 15, |s| s.pushes),
    award("mail", ("Ha llegado el correo", "You have mail"), ("Recoge lo nuevo", "Collect what is new"), 1, |s| {
        s.pulls
    }),
    award("brick", ("Primera planta", "First floor"), ("Construye una rama", "Build a branch"), 1, |s| s.branches),
    award("builder", ("Constructor", "Builder"), ("Construye 5 ramas", "Build 5 branches"), 5, |s| s.branches),
    award("done", ("Obra terminada", "Work finished"), ("Cierra una planta", "Close a floor"), 1, |s| s.closed),
    award("cuddles", ("Mimos", "Cuddles"), ("Acaricia al gato 25 veces", "Pet the cat 25 times"), 25, |s| s.pets),
    award("coffee", ("Cafetero", "Coffee lover"), ("Tómate 10 cafés", "Have 10 coffees"), 10, |s| s.coffees),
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

    /// Hace un cambio y devuelve los logros recién conseguidos.
    fn change(&mut self, act: impl FnOnce(&mut Self)) -> Vec<&'static Award> {
        let before = self.clone();
        act(self);
        AWARDS.iter().filter(|a| a.earned(self) && !a.earned(&before)).collect()
    }

    pub fn record(&mut self, signal: Signal) -> Vec<&'static Award> {
        self.change(|s| match signal {
            Signal::Working => {}
            Signal::Commit => s.commits += 1,
            Signal::Failed => {
                s.failed += 1;
                s.streak = 0;
            }
            Signal::Passed => {
                s.passed += 1;
                if s.failed > 0 && s.streak == 0 {
                    s.comebacks += 1;
                }
                s.streak += 1;
                s.best_streak = s.best_streak.max(s.streak);
            }
        })
    }

    pub fn did(&mut self, deed: Deed) -> Vec<&'static Award> {
        self.change(|s| {
            *match deed {
                Deed::Push => &mut s.pushes,
                Deed::Pull => &mut s.pulls,
                Deed::Branch => &mut s.branches,
                Deed::Close => &mut s.closed,
                Deed::Pet => &mut s.pets,
                Deed::Coffee => &mut s.coffees,
            } += 1;
        })
    }

    /// Un commit a esa hora de ese día. La hora local la sabe la ventana.
    pub fn commit_at(&mut self, day: u32, hour: u32) -> Vec<&'static Award> {
        self.change(|s| {
            match hour {
                0..5 => s.late += 1,
                5..8 => s.early += 1,
                _ => {}
            }
            if day <= s.last_day {
                return; // ya contado, o el reloj ha ido hacia atrás
            }
            s.run = if day - s.last_day == 1 { s.run + 1 } else { 1 };
            s.days += 1;
            s.last_day = day;
            s.best_run = s.best_run.max(s.run);
        })
    }

    /// Los seis primeros están desde la primera versión; los demás pueden faltar en un fichero antiguo.
    fn fields(&mut self) -> [(&'static str, &mut u32); 18] {
        [
            ("commits", &mut self.commits),
            ("aciertos", &mut self.passed),
            ("fallos", &mut self.failed),
            ("racha", &mut self.streak),
            ("mejor_racha", &mut self.best_streak),
            ("remontadas", &mut self.comebacks),
            ("subidas", &mut self.pushes),
            ("recogidas", &mut self.pulls),
            ("ramas", &mut self.branches),
            ("cerradas", &mut self.closed),
            ("caricias", &mut self.pets),
            ("cafes", &mut self.coffees),
            ("madrugones", &mut self.early),
            ("trasnochadas", &mut self.late),
            ("dias", &mut self.days),
            ("dias_seguidos", &mut self.run),
            ("mejor_racha_dias", &mut self.best_run),
            ("ultimo_dia", &mut self.last_day),
        ]
    }

    /// Un fichero dañado es un error, no un cero: así no se pisa el progreso guardado.
    pub fn load(path: &Path) -> io::Result<Self> {
        let text = match fs::read_to_string(path) {
            Err(e) if e.kind() == io::ErrorKind::NotFound => return Ok(Self::default()),
            other => other?,
        };
        let mut stats = Self::default();
        for (i, (name, value)) in stats.fields().into_iter().enumerate() {
            let line = text.lines().find_map(|line| line.strip_prefix(name)?.strip_prefix(' '));
            if line.is_none() && i >= 6 {
                continue;
            }
            *value = line.and_then(|n| n.trim().parse().ok()).ok_or_else(|| {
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
    fn days_in_a_row_need_a_commit_every_day() {
        let mut stats = Stats::default();
        let mut on = |day, hour| stats.commit_at(day, hour).iter().map(|a| a.id).collect::<Vec<_>>();
        assert_eq!(on(100, 12), [""; 0]);
        assert_eq!(on(100, 7), ["early"], "el mismo día no suma otro");
        assert_eq!(on(101, 3), ["owl"]);
        assert_eq!(on(103, 12), [""; 0], "un día sin commits rompe la racha");
        assert_eq!(on(102, 12), [""; 0], "el reloj hacia atrás no cuenta");
        assert_eq!((on(104, 12), on(105, 12)), (vec![], vec!["habit"]));
        assert_eq!((stats.days, stats.run, stats.best_run), (5, 3, 3));
    }

    #[test]
    fn what_you_do_in_the_window_counts() {
        let mut stats = Stats::default();
        assert_eq!(stats.did(Deed::Push)[0].id, "parcel");
        assert_eq!((0..25).flat_map(|_| stats.did(Deed::Pet)).map(|a| a.id).collect::<Vec<_>>(), ["cuddles"]);
        assert_eq!(stats.points(), 0, "los puntos solo salen de programar");
        let ids: std::collections::HashSet<_> = AWARDS.iter().map(|a| a.id).collect();
        assert_eq!(ids.len(), AWARDS.len(), "nombres sin repetir");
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
        let old = "commits 7\naciertos 3\nfallos 1\nracha 2\nmejor_racha 2\nremontadas 1\n";
        fs::write(&path, old).unwrap(); // de una versión con menos contadores: se conserva lo que hay
        let loaded = Stats::load(&path).unwrap();
        assert_eq!((loaded.commits, loaded.comebacks, loaded.pushes), (7, 1, 0));
        for bad in ["commits muchos\n".to_string(), format!("{old}subidas muchas\n")] {
            fs::write(&path, bad).unwrap();
            assert!(Stats::load(&path).is_err());
        }
        fs::remove_file(&path).unwrap();
    }
}
