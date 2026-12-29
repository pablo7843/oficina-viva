// El Git de mentira de la demo: hace en memoria lo que en la app hace src/git.rs, con las mismas reglas y los mismos avisos.
// Nada sale del navegador y todo se olvida al cerrar la página.
import { t } from '../ui/lang.js';

const DAY = 86_400_000;
export const REPO = 'demo', NAME = t('cafeteria', 'coffee-shop'), PLACE = `github.com/${t('tu-usuario', 'your-user')}/${NAME}`;
const START = t('arreglo-del-menu', 'menu-fix');

/** Lo que se va programando: `[tipo, archivo, diff]`. */
const WORK = [
  [['modified', 'src/menu.js', `@@ -12,5 +12,6 @@ export function menu(items) {
   const list = document.querySelector('#menu');
-  list.innerHTML = items;
+  list.replaceChildren(...items.map(row));
+  list.hidden = !items.length;
   return list;
 }`], ['modified', 'css/menu.css', `@@ -3,4 +3,4 @@
 #menu {
-  color: grey;
+  color: #4a2c18;
   padding: 12px;
 }`]],
  [['new', 'src/offers.js', `@@ -0,0 +1,4 @@
+${t('// Dos por uno los lunes', '// Two for one on Mondays')}
+export const offer = day => day === 1;
+
+export const price = (euros, day) => offer(day) ? euros / 2 : euros;`]],
  [['modified', 'index.html', `@@ -8,4 +8,5 @@
 <header>
-  <h1>${t('Cafe', 'Cofee')}</h1>
+  <h1>${t('Café', 'Coffee')}</h1>
+  <p>${t('Abierto desde las 8', 'Open from 8')}</p>
 </header>`], ['deleted', 'old.css', `@@ -1,2 +0,0 @@
-.banner { display: none; }
-.popup { display: none; }`]],
  [['modified', 'src/cart.js', `@@ -20,4 +20,4 @@ export function total(cart) {
   let sum = 0;
-  for (let i = 0; i <= cart.length; i++) sum += cart[i].price;
+  for (const item of cart) sum += item.price;
   return sum;
 }`], ['new', 'tests/cart.test.js', `@@ -0,0 +1,3 @@
+import { total } from '../src/cart.js';
+
+console.assert(total([]) === 0);`]],
];
const THEIRS = [t('fix: horario de los domingos', 'fix: Sunday opening hours'), t('feat: foto del capuchino', 'feat: cappuccino photo'), t('docs: cómo hacer un pedido', 'docs: how to order')];

export class Git {
  /** `now`: reloj en milisegundos, para poder probarlo. */
  constructor(now = Date.now) {
    this.now = now; this.serial = 0; this.next = 0; this.theirs = 0; this.red = false; this.runs = {};
    const old = (message, days) => this.make(message, { mine: false, at: now() - days * DAY });
    const base = [old(t('feat: primera versión', 'feat: first version'), 60), old(t('feat: carta de cafés', 'feat: coffee menu'), 40)];
    const idea = [...base, old(t('prueba: pedidos por voz', 'try: voice orders'), 35)], foot = [...base, old(t('feat: pie de página', 'feat: footer'), 6)], main = [...foot, old(t('Junta el pie de página', 'Merge the footer'), 5)];
    const english = [...main, old(t('feat: carta en inglés', 'feat: menu in Spanish'), 2)], footer = t('pie-de-pagina', 'footer');
    this.local = { main, [START]: [...main], [footer]: foot, [t('pedidos-por-voz', 'voice-orders')]: idea };
    this.server = { main: [...main], [footer]: [...foot], [t('carta-en-ingles', 'spanish-menu')]: english };
    this.here = START; this.files = []; this.fetch(); this.program();
  }

  make(message, { mine = true, at = this.now(), files = null, merge = false } = {}) {
    const hash = (Math.imul(++this.serial, 0x9e3779b1) >>> 4).toString(16).padStart(7, '0').slice(0, 7);
    return { hash, message, mine, at, files, merge };
  }
  get tip() { return this.local[this.here].at(-1); }
  still(branch) { if (branch !== this.here) throw t('El proyecto ha cambiado mientras tanto. Míralo y vuelve a pulsar.', 'The project has changed in the meantime. Check it and press again.'); }

  /** Un rato programando: aparecen archivos cambiados. */
  program() { for (const f of WORK[this.next++ % WORK.length]) { this.files = this.files.filter(o => o[1] !== f[1]); this.files.push(f); } }

  changes(path) {
    const at = this.files.findIndex(f => f[1] === path), selected = at >= 0 ? at : this.files.length ? 0 : null;
    return [this.here, this.files.map(([kind, name]) => [kind, name, null]), selected, selected === null ? null : { Ok: [this.files[selected][2], false] }];
  }
  commit(branch, paths, message) {
    this.still(branch); const files = this.files.filter(f => paths.includes(f[1]));
    if (!files.length || !message.trim()) throw t('No hay nada que guardar.', 'There is nothing to commit.');
    this.files = this.files.filter(f => !files.includes(f));
    const made = this.make(message.trim(), { files }); this.local[branch].push(made); return made;
  }
  undo(branch, head) {
    this.still(branch); const { tip } = this; if (tip.hash !== head) this.still(null);
    if (tip.merge || this.local[branch].length < 2) throw t('Este commit no se puede deshacer desde aquí: es el primero o junta dos ramas.', 'This commit cannot be undone from here: it is the first one or it joins two branches.');
    if (Object.values(this.seen).some(list => list.includes(tip))) throw t('Ese commit ya está subido: deshacerlo aquí no lo quitaría de allí.', 'That commit is already pushed: undoing it here would not remove it from there.');
    this.local[branch].pop(); this.files.push(...(tip.files ?? []).filter(f => !this.files.some(o => o[1] === f[1]))); return tip.message;
  }

  pending() {
    const known = new Set(Object.values(this.seen).flat()), there = this.seen[this.here];
    const commits = this.local[this.here].filter(c => (there ? !there.includes(c) : !known.has(c))).reverse();
    return [this.here, this.tip.hash, PLACE, !there, commits.map(c => [c.hash, c.message.split('\n')[0]])];
  }
  branches() {
    const base = this.seen.main, known = new Set(Object.values(this.seen).flat());
    const row = name => {
      const mine = this.local[name], there = this.seen[name], list = mine ?? there, last = list.at(-1);
      return [name, name === this.here, name === 'main', !!mine, !!there, mine ? mine.filter(c => (there ? !there.includes(c) : !known.has(c))).length : 0, mine && there ? there.filter(c => !mine.includes(c)).length : 0,
        name !== 'main' && last !== base.at(-1) && list.every(c => base.includes(c)), Math.floor((this.now() - last.at) / DAY)];
    };
    const remote = Object.keys(this.seen).filter(n => !this.local[n]), local = Object.keys(this.local).sort((a, b) => this.local[b].at(-1).at - this.local[a].at(-1).at);
    return [this.here, [...remote, ...local].map(row).sort((a, b) => a[2] - b[2]), this.files.length];
  }
  switchTo(from, to) { this.still(from); this.local[to] ??= [...this.seen[to]]; this.here = to; }
  create(from, name) {
    this.still(from); const all = Object.keys({ ...this.local, ...this.seen });
    if (all.includes(name)) throw t(`Ya hay una rama «${name}».`, `There is already a branch “${name}”.`);
    if (all.some(b => b.startsWith(`${name}/`) || name.startsWith(`${b}/`))) throw t('Ese nombre choca con el de otra rama. Prueba con uno distinto, sin la barra.', 'That name clashes with another branch. Try a different one, without the slash.');
    this.local[name] = [...this.local[from]]; this.here = name;
  }
  close(name) {
    if (!this.branches()[1].some(b => b[0] === name && b[7] && b[3] && !b[1])) throw t(`No he cerrado «${name}»: tiene cosas que no están en la principal, o estás en ella.`, `I have not closed “${name}”: it has things that are not on the main branch, or you are on it.`);
    delete this.local[name];
  }

  fetch() { this.seen = Object.fromEntries(Object.entries(this.server).map(([name, list]) => [name, [...list]])); }
  push(branch, head) {
    this.still(branch); if (this.tip.hash !== head) this.still(null);
    if (this.server[branch]?.some(c => !this.local[branch].includes(c))) throw `${t('No se ha subido: allí hay commits que aquí no tienes. Recógelos antes o sube lo tuyo a una rama nueva.', 'Not pushed: there are commits there that you do not have here. Collect them first or push yours to a new branch.')}\n\n ! [rejected] ${branch} -> ${branch} (fetch first)`;
    this.server[branch] = [...this.local[branch]]; this.seen[branch] = [...this.local[branch]]; this.runs[branch] = { sha: head, at: this.now(), red: this.red };
  }
  pull(branch) {
    this.still(branch); this.fetch(); const mine = this.local[branch], there = this.seen[branch];
    if (!there) throw t('Esta rama aún no está en el servidor: no hay nada que recoger.', 'This branch is not on the server yet: there is nothing to collect.');
    const behind = there.filter(c => !mine.includes(c)), ahead = mine.filter(c => !there.includes(c));
    if (!behind.length) return 0;
    if (ahead.length && this.files.length) throw t('No he tocado nada: hay commits nuevos aquí y allí, y para juntarlos necesito que no quede nada sin guardar. Haz un commit antes.', 'I have not touched anything: there are new commits here and there, and to join them nothing can be left unsaved. Commit first.');
    this.local[branch] = [...there, ...ahead, ...(ahead.length ? [this.make(t(`Junta lo nuevo de ${branch}`, `Merge what is new on ${branch}`), { merge: true })] : [])];
    return behind.length;
  }

  /** Otra persona sube un commit a tu rama o, si aún no está allí, a la principal. */
  arrive() { const to = this.server[this.here] ? this.here : 'main'; this.server[to].push(this.make(THEIRS[this.theirs++ % THEIRS.length], { mine: false })); return to; }
  /** Aceptan tu petición: la rama entra en la principal del servidor. */
  accept(branch) {
    const { main } = this.server, fresh = this.server[branch].filter(c => !main.includes(c));
    if (fresh.length) main.push(...fresh, this.make(t(`Junta ${branch}`, `Merge ${branch}`), { mine: false, merge: true }));
    return fresh.length;
  }
  /** Como la respuesta de GitHub: las pruebas tardan unos segundos y salen mal si las tuyas estaban en rojo. */
  checks() {
    const repository = { full_name: PLACE }, run = (head_branch, { sha, at, red }) => ({ head_branch, head_sha: sha, workflow_id: 1, status: this.now() - at < 6000 ? 'in_progress' : 'completed', conclusion: red ? 'failure' : 'success', repository, head_repository: repository });
    return JSON.stringify({ workflow_runs: Object.entries({ main: { sha: '0', at: 0 }, ...this.runs }).map(([b, r]) => run(b, r)) });
  }
  today(since) { return [[NAME, { Ok: [...new Set(Object.values(this.local).flat())].filter(c => c.mine && !c.merge && c.at >= since * 1000).sort((a, b) => b.at - a.at).map(c => c.message.split('\n')[0]) }]]; }
}

/** Contadores y logros: los de src/awards.rs. */
const AWARDS = [
  ['floppy', t('Primer disquete', 'First floppy'), t('Haz un commit', 'Make a commit'), 1, 'commits'],
  ['box', t('Caja de disquetes', 'Box of floppies'), t('Haz 10 commits', 'Make 10 commits'), 10, 'commits'],
  ['archive', t('Archivo histórico', 'Historic archive'), t('Haz 100 commits', 'Make 100 commits'), 100, 'commits'],
  ['servers', t('Sala de servidores', 'Server room'), t('Haz 500 commits', 'Make 500 commits'), 500, 'commits'],
  ['habit', t('Costumbre', 'Habit'), t('Commits 3 días seguidos', 'Commits 3 days in a row'), 3, 'best_run'],
  ['week', t('Semana redonda', 'Perfect week'), t('Commits 7 días seguidos', 'Commits 7 days in a row'), 7, 'best_run'],
  ['month', t('Un mes de oficio', 'A month of craft'), t('30 días con commits', '30 days with commits'), 30, 'days'],
  ['early', t('Madrugador', 'Early bird'), t('Un commit antes de las 8', 'A commit before 8 am'), 1, 'early'],
  ['owl', t('Búho', 'Night owl'), t('Un commit de madrugada', 'A commit after midnight'), 1, 'late'],
  ['green', t('En verde', 'All green'), t('Que algo salga bien', 'Get something right'), 1, 'passed'],
  ['lights', t('Semáforo roto', 'Stuck on green'), t('50 veces en verde', 'Go green 50 times'), 50, 'passed'],
  ['unstoppable', t('Imparable', 'Unstoppable'), t('5 seguidas en verde', '5 greens in a row'), 5, 'best_streak'],
  ['untouchable', t('Intocable', 'Untouchable'), t('20 seguidas en verde', '20 greens in a row'), 20, 'best_streak'],
  ['bug', t('Le pasa a todos', 'Happens to us all'), t('Que algo falle', 'Make something fail'), 1, 'failed'],
  ['comeback', t('Remontada', 'Comeback'), t('Acierta tras un fallo', 'Pass after a failure'), 1, 'comebacks'],
  ['lives', t('Siete vidas', 'Seven lives'), t('7 fallos arreglados', 'Fix 7 failures'), 7, 'comebacks'],
  ['parcel', t('Primer envío', 'First delivery'), t('Sube tus commits', 'Push your commits'), 1, 'pushes'],
  ['courier', t('Repartidor', 'Courier'), t('Sube commits 15 veces', 'Push 15 times'), 15, 'pushes'],
  ['mail', t('Ha llegado el correo', 'You have mail'), t('Recoge lo nuevo', 'Collect what is new'), 1, 'pulls'],
  ['brick', t('Primera planta', 'First floor'), t('Construye una rama', 'Build a branch'), 1, 'branches'],
  ['builder', t('Constructor', 'Builder'), t('Construye 5 ramas', 'Build 5 branches'), 5, 'branches'],
  ['done', t('Obra terminada', 'Work finished'), t('Cierra una planta', 'Close a floor'), 1, 'closed'],
  ['cuddles', t('Mimos', 'Cuddles'), t('Acaricia al gato 25 veces', 'Pet the cat 25 times'), 25, 'pets'],
  ['coffee', t('Cafetero', 'Coffee lover'), t('Tómate 10 cafés', 'Have 10 coffees'), 10, 'coffees'],
];
export class Stats {
  commits = 0; passed = 0; failed = 0; streak = 0; best_streak = 0; comebacks = 0; pushes = 0; pulls = 0; branches = 0; closed = 0; pets = 0; coffees = 0; early = 0; late = 0; days = 0; run = 0; best_run = 0; last_day = 0;
  /** En la demo todo vale por diez, para desbloquear algo en la primera visita. */
  static TIMES = 10;
  /** Hace un cambio y devuelve los logros nuevos. */
  change(act) { const before = this.awards(); act(); return this.awards().filter(([, , n, goal], i) => n === goal && before[i][2] < goal).map(a => a[0]); }
  record(signal) {
    return this.change(() => {
      if (signal === 'commit') this.commits++;
      if (signal === 'failed') { this.failed++; this.streak = 0; }
      if (signal === 'passed') { this.passed++; if (this.failed && !this.streak) this.comebacks++; this.best_streak = Math.max(this.best_streak, ++this.streak); }
    });
  }
  /** `what`: pushes, pulls, branches, closed, pets o coffees. */
  did(what) { return this.change(() => { this[what]++; }); }
  commitAt(day, hour) {
    return this.change(() => {
      if (hour < 5) this.late++; else if (hour < 8) this.early++;
      if (day <= this.last_day) return;
      this.run = day - this.last_day === 1 ? this.run + 1 : 1; this.days++; this.last_day = day; this.best_run = Math.max(this.best_run, this.run);
    });
  }
  awards() { return AWARDS.map(([id, name, how, goal, key]) => [name, how, Math.min(this[key], goal), goal, id]); }
  tally() { return [(this.commits * 5 + this.comebacks * 3 + this.passed) * Stats.TIMES, this.passed, this.comebacks]; }
}
