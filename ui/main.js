import { t } from './lang.js';
import { Actor } from './actor.js';
import { banner, boxes, draw, hit, LABELS, panel, traffic, W, H } from './office.js';
import { season, SEASONS } from './season.js';
import { LASTS } from './commit.js';
import { openGit, setAwake } from './git.js';
import { commitsToday, count, look, openBoard } from './board.js';

const { invoke } = window.__TAURI__.core;
const { listen } = window.__TAURI__.event;
const $ = s => document.querySelector(s);
const canvas = $('canvas'), ctx = canvas.getContext('2d'), status = $('#status');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
canvas.width = W; canvas.height = H;

const STATUS = { idle: t('Descansando', 'Resting'), asleep: t('Durmiendo', 'Sleeping'), working: t('Trabajando', 'Working'), passed: t('Ha salido bien', 'It went well'), failed: t('Ha fallado', 'It failed'), commit: t('Commit hecho', 'Commit made') };
let made; // último commit: { hash, message, at }
let mood = 'idle', since = 0, awards = [], open = false, visible = true;
const news = []; // logros por anunciar: [nombre, cuándo apareció]

const refresh = async () => { awards = await invoke('list_awards'); };
listen('mood', e => { mood = e.payload; since = performance.now(); if (!open) status.textContent = STATUS[mood] + (mood === 'commit' && made ? `: ${made.message}` : ''); });
// Un segundo commit seguido no cambia el estado, pero sí vuelve a empezar la animación.
listen('commit', e => { const [hash, message] = e.payload; made = { hash, message, at: since = performance.now() }; });
listen('award', e => { news.push([e.payload, 0]); $('#news').textContent = `${t('Logro nuevo', 'New achievement')}: ${e.payload}`; refresh(); });
/** Mira si con lo último se ha desbloqueado algo. */
const tally = async () => { for (const name of await count()) { news.push([name, 0, t('DESBLOQUEADO', 'UNLOCKED')]); $('#news').textContent = `${t('Desbloqueado', 'Unlocked')}: ${name}`; } };
listen('mood', tally); listen('commit', look); listen('visible', look);
setInterval(tally, 60_000); // para que el día empiece a medianoche aunque no pase nada
tally(); look();
listen('visible', e => { visible = e.payload; setAwake(visible); });
refresh();

async function toggle(show) {
  if (show) { await refresh(); news.length = 0; } // en la lista ya se ven los nuevos
  open = show;
  buttons.books.setAttribute('aria-expanded', open);
  status.textContent = open ? awards.map(([name, how, done, goal]) => `${name}: ${how}, ${done} ${t('de', 'of')} ${goal}.`).join(' ') : STATUS[mood];
}

const actor = new Actor();
let theme; // época elegida en el calendario; sin elegir, la de la fecha
let hot, near = false, lampOn = true, pettedAt = -1e9, said = ['', -1e9];
const say = txt => { said = [txt, performance.now()]; };
/** Mientras trabaja o duerme no se va de paseo; lo dice en vez de ignorar el clic. */
const send = spot => { if (mood === 'idle') actor.visit(spot); else say(mood === 'asleep' ? 'Zzz' : t('Luego', 'Later')); };
const ACT = {
  desk: () => { invoke('poke'); near = false; hot = undefined; openGit(); }, bed: () => send('bed'), coffee: () => send('coffee'),
  lamp: () => { lampOn = !lampOn; }, cat: () => { pettedAt = performance.now(); }, board: () => { near = false; hot = undefined; if (mood === 'idle') actor.visit('board'); openBoard(); }, books: () => toggle(true),
  calendar: () => { const all = Object.keys(SEASONS); theme = all[(all.indexOf(theme ?? season(new Date())) + 1) % all.length]; say(SEASONS[theme].name); status.textContent = SEASONS[theme].name; },
};
const act = id => (open ? toggle(false) : ACT[id]?.());

// Ratón: se mira el píxel del dibujo. Teclado y lectores de pantalla: un botón de verdad por objeto.
const at = e => { const b = canvas.getBoundingClientRect(); return hit(Math.floor((e.clientX - b.left) / b.width * W), Math.floor((e.clientY - b.top) / b.height * H)); };
canvas.addEventListener('pointermove', e => { near = true; hot = open ? undefined : at(e); canvas.style.cursor = hot || open ? 'pointer' : 'default'; });
canvas.addEventListener('pointerleave', () => { near = false; hot = undefined; });
canvas.addEventListener('click', e => act(at(e)));
const buttons = Object.fromEntries(Object.entries(boxes()).map(([id, [x, y, w, h]]) => {
  const b = document.createElement('button');
  b.setAttribute('aria-label', LABELS[id]);
  Object.assign(b.style, { left: `${x / W * 100}%`, top: `${y / H * 100}%`, width: `${w / W * 100}%`, height: `${h / H * 100}%` });
  b.addEventListener('click', () => act(id));
  b.addEventListener('focus', () => { hot = id; }); b.addEventListener('blur', () => { hot = undefined; });
  canvas.parentElement.append(b);
  return [id, b];
}));
buttons.books.setAttribute('aria-expanded', false);
addEventListener('keydown', e => { if (e.key === 'Escape' && open) toggle(false); });

// Escala siempre entera en píxeles físicos, para que ningún píxel salga deformado.
function fit() {
  const k = Math.max(1, Math.floor(Math.min(document.body.clientWidth / W, document.body.clientHeight / H) * devicePixelRatio)) / devicePixelRatio;
  canvas.style.width = `${W * k}px`; canvas.style.height = `${H * k}px`;
}
addEventListener('resize', fit); fit();

let last = performance.now();
function frame(ms) {
  const trophies = awards.filter(a => a[2] === a[3]).length, still = reduced.matches, t = still ? 1 : ms / 1000;
  actor.update(still ? 99 : Math.min(0.2, (ms - last) / 1000), mood); // sin animaciones, aparece directamente en su sitio
  last = ms;
  const madeAge = made && Math.max(0, ms - made.at) / 1000;
  draw(ctx, {
    t, age: still ? 1 : Math.max(0, ms - since) / 1000, mood, commits: commitsToday(), now: new Date(), season: theme ?? season(new Date()), actor, hot, lampOn, trophies,
    hints: near && !open || ms < 8000, petted: (ms - pettedAt) / 1000, say: ms - said[1] < 1500 && said[0], made: madeAge < LASTS && !open && { ...made, age: still ? 3 : madeAge },
  });
  if (open) panel(ctx, awards);
  else if (news.length) {
    news[0][1] ||= ms;
    const age = (ms - news[0][1]) / 1000;
    if (age > 5) news.shift(); else banner(ctx, news[0][0], still ? 1 : age, news[0][2]);
  }
}

// Va a estar abierta todo el día: 30 fps con acción, 8 en calma y nada si está oculta. Con un
// temporizador y no con requestAnimationFrame, que despierta al navegador 60 veces por segundo.
(function loop() {
  const calm = (mood === 'idle' || mood === 'asleep') && !news.length && !actor.moving && !near && !hot;
  const hidden = !visible || document.hidden;
  if (!hidden) frame(performance.now());
  setTimeout(loop, hidden ? 500 : !calm ? 33 : traffic(performance.now() / 1000) && !reduced.matches ? 50 : 125); // los coches piden algo más de fluidez
})();
