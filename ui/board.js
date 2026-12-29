// La pizarra: el resumen del día, los puntos y la decoración. Los commits se leen del historial de Git; no se guarda ninguno.
import { t } from './lang.js';
import { DECOR, has, next, sinceMorning, unlocked, wear } from './decor.js';

const { invoke } = window.__TAURI__.core;
const $ = s => document.querySelector(s), dialog = $('#board');
const DAY = 'oficina-dia', TIMES = globalThis.OFICINA_POINTS ?? 1; // la demo web reparte más puntos
let points, today = [0, 0], projects = [], failed = '';
/** Commits de hoy, para las rayas de la pizarra. */
export const commitsToday = () => projects.reduce((n, [, r]) => n + (r.Ok?.length ?? 0), 0);

const el = (tag, props, ...inside) => { const e = Object.assign(document.createElement(tag), props); e.append(...inside); return e; };
const p = (textContent, className = '') => el('p', { textContent, className });
const some = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** Vuelve a contar los puntos y devuelve lo que se acaba de desbloquear. */
export async function count() {
  const [now, ...totals] = await invoke('tally'), d = new Date(), day = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  let saved; try { saved = JSON.parse(localStorage.getItem(DAY)); } catch { /* estropeado: se empieza de nuevo */ }
  const r = sinceMorning(saved, day, totals); today = r.today;
  if (r.start !== saved) localStorage.setItem(DAY, JSON.stringify(r.start));
  const fresh = points === undefined ? [] : unlocked(points, now); points = now;
  if (dialog.open) draw();
  return fresh.map(f => f.name);
}
/** Los commits que has hecho desde medianoche. */
export async function look() {
  try { projects = await invoke('today', { since: Math.floor(new Date().setHours(0, 0, 0, 0) / 1000) }); failed = ''; } catch (e) { failed = String(e); }
  if (dialog.open) draw();
}

function draw() {
  const [passed, fixed] = today, touched = projects.filter(([, r]) => r.Ok?.length), commits = commitsToday(), to = next(points);
  const facts = [commits && some(commits, 'commit', 'commits'), touched.length > 1 && t(`${touched.length} proyectos`, `${touched.length} projects`), fixed && some(fixed, t('fallo arreglado', 'failure fixed'), t('fallos arreglados', 'failures fixed')), passed && t(`${some(passed, 'vez', 'veces')} en verde`, `${some(passed, 'time', 'times')} green`)].filter(Boolean);
  $('#today').replaceChildren(
    p(facts.length ? `${facts.join(' · ')}.` : t('Hoy aún no hay nada apuntado. Haz un commit y saldrá aquí.', 'Nothing written today yet. Make a commit and it will show up here.'), 'facts'),
    ...touched.map(([name, r]) => el('section', {}, el('h3', { textContent: name }), el('ul', {}, ...r.Ok.map(textContent => el('li', { textContent }))))),
    ...projects.filter(([, r]) => r.Err).map(([name]) => p(t(`No he podido mirar «${name}».`, `I could not look at “${name}”.`), 'soft')), ...(failed ? [p(failed, 'soft')] : []));
  const focus = document.activeElement?.dataset?.decor;
  $('#points').replaceChildren(
    p(some(points, t('punto', 'point'), t('puntos', 'points')), 'facts'),
    ...(to ? [el('progress', { max: to.points, value: points, ariaLabel: to.name }), p(t(`Te ${to.points - points === 1 ? 'falta 1' : `faltan ${to.points - points}`} para: ${to.name}.`, `${to.points - points} to go for: ${to.name}.`))] : [p(t('Lo tienes todo.', 'You have everything.'))]),
    p(t(`${5 * TIMES} por commit, ${3 * TIMES} por arreglar un fallo y ${TIMES} cada vez que algo sale bien.`, `${5 * TIMES} per commit, ${3 * TIMES} for fixing a failure and ${TIMES} each time something goes well.`), 'soft'));
  $('#decor').replaceChildren(...DECOR.map(d => {
    const locked = d.points > points, worn = !locked && has(d.id), b = el('button', { type: 'button', disabled: locked, ariaPressed: String(worn) }, el('b', { textContent: d.name }), el('span', { textContent: locked ? t(`${d.points} puntos`, `${d.points} points`) : worn ? t('Puesto', 'In use') : t('Poner', 'Use') }));
    b.dataset.decor = d.id; b.addEventListener('click', () => { wear(d.id); draw(); }); return b;
  }));
  if (focus) $(`[data-decor=${focus}]`)?.focus();
}
export async function openBoard() { await count(); draw(); dialog.showModal(); look(); }
$('#board-close').addEventListener('click', () => dialog.close());
