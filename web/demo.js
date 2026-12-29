// La demo web: hace de Rust para la ventana (`ui/`), y añade la barra con los botones y la guía.
import './lang.js';
import { LANG, t } from '../ui/lang.js';
import { Git, NAME, REPO, Stats } from './git.js';

const git = new Git(), stats = new Stats(), on = {}, wait = ms => new Promise(r => setTimeout(r, ms));
const emit = (event, payload) => on[event]?.forEach(f => f({ payload }));

// Qué hace el personaje, como en src/office.rs.
const LASTS = { working: 8, failed: 8, passed: 6, commit: 6 }; let timer;
function signal(name) {
  clearTimeout(timer); const earned = stats.record(name); emit('mood', name); earned.forEach(a => emit('award', a));
  timer = setTimeout(() => { emit('mood', 'idle'); timer = setTimeout(() => emit('mood', 'asleep'), 600_000); }, LASTS[name] * 1000);
}

const reward = names => names.forEach(a => emit('award', a)), did = what => reward(stats.did(what));

/** Lo que contesta Rust en la app. Las que van a «GitHub» tardan un poco, para que se vea el viaje. */
const COMMANDS = {
  poke: () => signal('working'), list_awards: () => stats.awards(), tally: () => stats.tally(), today: a => git.today(a.since),
  projects: () => [[REPO, NAME, NAME]], add_project: () => { say(t('En la app eliges aquí una carpeta tuya. En la demo solo está este proyecto inventado.', 'In the app you choose one of your folders here. The demo only has this made-up project.')); return null; },
  changes: a => { step('look'); return git.changes(a.path); }, pending: () => git.pending(), branches: () => git.branches(),
  commit: a => { const c = git.commit(a.branch, a.paths, a.message); setTimeout(() => { emit('commit', [c.hash, c.message.split('\n')[0]]); signal('commit'); step('commit'); }, 300); return null; },
  undo_commit: a => git.undo(a.branch, a.head), switch_branch: a => git.switchTo(a.from, a.to), close_branch: a => { git.close(a.name); did('closed'); },
  treat: a => did(a.coffee ? 'coffees' : 'pets'), commit_day: a => reward(stats.commitAt(a.day, a.hour)),
  create_branch: a => { git.create(a.from, a.name); did('branches'); step('build'); },
  push: async a => { await wait(700); git.push(a.branch, a.head); did('pushes'); step('push'); }, fetch: async () => { await wait(700); git.fetch(); }, pull: async a => { await wait(700); const n = git.pull(a.branch); if (n) did('pulls'); return n; },
  checks: async () => { await wait(300); return git.checks(); },
  open_review: a => { say(git.accept(a.branch) ? t('En la app se abriría GitHub. Aquí hacemos como que han aceptado tu trabajo: pulsa «Buscar en GitHub» y verás la obra terminada.', 'The app would open GitHub. Here we pretend your work was accepted: press “Look on GitHub” and you will see the finished work.') : t('Esa rama ya estaba en la principal.', 'That branch was already on the main one.')); },
};
window.__TAURI__ = {
  event: { listen: async (event, f) => { (on[event] ??= []).push(f); } },
  core: { invoke: async (name, args = {}) => structuredClone(await COMMANDS[name](args)) ?? null },
};

// La barra. Vive dentro del panel que esté abierto: fuera de él, un diálogo no deja pulsar nada.
const el = (tag, props = {}, ...inside) => { const e = Object.assign(document.createElement(tag), props); e.append(...inside); return e; };
const act = (text, title, onclick) => el('button', { type: 'button', textContent: text, title, onclick });
const STEPS = [
  ['look', t('Pulsa la mesa: verás lo que has programado.', 'Click the desk: you will see what you have coded.')],
  ['commit', t('Marca los archivos, escribe qué has hecho y pulsa «Commit».', 'Tick the files, write what you did and press “Commit”.')],
  ['push', t('Vuelve a la mesa y pulsa «Subir», abajo. Las cajas caen al camión y se van.', 'Go back to the desk and press “Push”, at the bottom. The boxes drop into the truck and leave.')],
  ['build', t('Ahora construye una planta: es una rama nueva para otra tarea.', 'Now build a floor: it is a new branch for another task.')],
  ['board', t('Cierra los paneles y pulsa al muñeco: ya tienes puntos para vestirlo.', 'Close the panels and click the character: you have points to dress it up.')],
];
const DONE = t('¡Ya sabes usarla! Sigue jugando, o descárgala para tus proyectos.', 'You know how to use it! Keep playing, or download it for your projects.');
let at = 0, notice; const guide = el('p'), skip = act(t('Saltar guía', 'Skip guide'), '', () => { at = STEPS.length; clearTimeout(notice); draw(); });
guide.setAttribute('role', 'status');
function draw() { const s = STEPS[at]; guide.replaceChildren(...(s ? [el('b', { textContent: `${at + 1}/${STEPS.length}` }), ` ${s[1]}`] : [DONE])); skip.hidden = !s; }
/** Un aviso suelto; después vuelve la guía. */
function say(text) { clearTimeout(notice); guide.textContent = text; notice = setTimeout(draw, 9000); }
/** Avanza si era lo que tocaba. Quien se adelanta no tiene que repetirlo. */
const past = new Set();
function step(name) { if (past.has(name)) return; past.add(name); const from = at; while (at < STEPS.length && past.has(STEPS[at][0])) at++; if (at !== from) { clearTimeout(notice); draw(); } }

const other = LANG === 'en' ? 'es' : 'en', bar = el('aside', { id: 'demo' },
  el('div', { className: 'guide' }, guide, skip),
  el('div', { className: 'actions' },
    act(t('Programar un rato', 'Code for a while'), t('Aparecen archivos cambiados', 'Changed files appear'), () => { git.program(); signal('working'); say(t('Hay archivos nuevos en la mesa.', 'There are new files on the desk.')); }),
    act(t('Pruebas bien', 'Tests pass'), 'oficina run', () => { git.red = false; signal('passed'); }),
    act(t('Pruebas mal', 'Tests fail'), 'oficina run', () => { git.red = true; signal('failed'); }),
    act(t('Llega algo de GitHub', 'Something new on GitHub'), t('Otra persona sube un commit', 'Someone else pushes a commit'), () => { const to = git.arrive(); say(t(`Lucía ha subido algo a «${to}». En el edificio, pulsa «Buscar en GitHub».`, `Lucía has pushed something to “${to}”. In the building, press “Look on GitHub”.`)); })),
  el('div', { className: 'links' }, el('span', { textContent: t('Demo: todo es inventado', 'Demo: it is all made up') }), el('a', { href: `?lang=${other}`, textContent: other === 'en' ? 'English' : 'Español', lang: other, hreflang: other }), el('a', { href: 'https://github.com/pablo7843/oficina-viva', textContent: t('Código', 'Code') }),
    el('a', { className: 'get', href: 'https://github.com/pablo7843/oficina-viva/releases/latest/download/oficina-viva-setup.exe', textContent: t('Descargar para Windows', 'Download for Windows') })));
bar.setAttribute('aria-label', t('Controles de la demo', 'Demo controls'));
for (const a of bar.querySelectorAll('a')) a.href = new URL(a.getAttribute('href'), location.href); // la página lleva <base>
draw(); document.body.append(bar);

const panels = [...document.querySelectorAll('dialog')], opened = [];
new MutationObserver(changes => {
  for (const { target } of changes) { const i = opened.indexOf(target); if (target.open && i < 0) opened.push(target); else if (!target.open && i >= 0) opened.splice(i, 1); }
  const home = opened.at(-1) ?? document.body; if (bar.parentElement !== home) home.append(bar);
  if (opened.at(-1)?.id === 'board') step('board');
}).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
for (const p of panels) p.addEventListener('close', () => { const i = opened.indexOf(p); if (!p.open && i >= 0) { opened.splice(i, 1); (opened.at(-1) ?? document.body).append(bar); } });
new ResizeObserver(() => { document.documentElement.style.setProperty('--bar', `${bar.offsetHeight}px`); dispatchEvent(new Event('resize')); }).observe(bar);
