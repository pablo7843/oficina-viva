// El panel de la pizarra: lo de hoy, el vestuario, la oficina y los logros. Los commits se leen del historial de Git; no se guarda ninguno.
import { t } from './lang.js';
import { DECOR, isOpen, sinceMorning } from './decor.js';
import { medal } from './medals.js';
import { P } from './kit.js';
import { cat, figure } from './figure.js';
import { BOX, parcel } from './building.js';
import { calendar } from './season.js';
import { dress, el, label } from './wardrobe.js';

const { invoke } = window.__TAURI__.core;
const $ = s => document.querySelector(s), dialog = $('#board'), tabs = [...dialog.querySelectorAll('nav button')];
const DAY = 'oficina-dia';
let points, awards = [], today = [0, 0], projects = [], failed = '', view = 'today';
/** Commits de hoy, para las rayas de la pizarra, y logros conseguidos, para las copas. */
export const commitsToday = () => projects.reduce((n, [, r]) => n + (r.Ok?.length ?? 0), 0);
export const trophies = () => awards.filter(a => a[2] >= a[3]).length;

const p = (textContent, className = '') => el('p', { textContent, className });
const some = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const mine = (score, list) => { const earned = new Set(list.filter(a => a[2] >= a[3]).map(a => a[4])); return DECOR.filter(d => isOpen(d, score, earned)); };

/** Vuelve a contar los puntos y los logros, y devuelve lo que se acaba de desbloquear, en una frase corta. */
export async function count() {
  const [[now, ...totals], list] = await Promise.all([invoke('tally'), invoke('list_awards')]), d = new Date(), day = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  let saved; try { saved = JSON.parse(localStorage.getItem(DAY)); } catch { /* estropeado: se empieza de nuevo */ }
  const r = sinceMorning(saved, day, totals); today = r.today;
  if (r.start !== saved) localStorage.setItem(DAY, JSON.stringify(r.start));
  const had = points === undefined ? undefined : new Set(mine(points, awards)), fresh = had ? mine(now, list).filter(d => !had.has(d)) : [];
  const news = points !== now || String(awards) !== String(list); points = now; awards = list;
  if (dialog.open && (news || view === 'today')) draw();
  return fresh.length > 1 ? t(`${fresh.length} cosas nuevas`, `${fresh.length} new things`) : fresh.length ? label(fresh[0]) : '';
}
/** Los commits que has hecho desde medianoche. */
export async function look() {
  try { projects = await invoke('today', { since: Math.floor(new Date().setHours(0, 0, 0, 0) / 1000) }); failed = ''; } catch (e) { failed = String(e); }
  if (dialog.open && view === 'today') draw();
}

/** El muñeco junto a la pila de hoy: una caja por commit, hasta quince. */
function pile(commits) {
  const cv = el('canvas', { width: 116, height: 54, ariaHidden: 'true' }), q = new P(cv.getContext('2d')), k = Math.max(1, Math.round(3 * devicePixelRatio)) / devicePixelRatio;
  cv.style.width = `${116 * k}px`; cv.style.height = `${54 * k}px`;
  q.r(0, 53, 116, 1, '#1f3a5a'); figure(q, 74, 53, { t: 1, season: calendar.now, up: commits > 0 }); cat(q, 98, 53, commits ? 'sit' : 'sleep');
  for (let i = 0, row = 0, at = 0; i < Math.min(commits, 15); i++) { parcel(q, 4 + at * (BOX - 1) + row * 5.5, 53 - row * (BOX - 2)); if (++at === 5 - row) { row++; at = 0; } }
  return cv;
}
function drawToday() {
  const [passed, fixed] = today, touched = projects.filter(([, r]) => r.Ok?.length), commits = commitsToday();
  const facts = [commits && some(commits, 'commit', 'commits'), touched.length > 1 && t(`${touched.length} proyectos`, `${touched.length} projects`), fixed && some(fixed, t('fallo arreglado', 'failure fixed'), t('fallos arreglados', 'failures fixed')), passed && t(`${some(passed, 'vez', 'veces')} en verde`, `${some(passed, 'time', 'times')} green`)].filter(Boolean);
  $('#today').replaceChildren(
    p(facts.length ? `${facts.join(' · ')}.` : t('Hoy aún no hay nada apuntado. Haz un commit y saldrá aquí.', 'Nothing written today yet. Make a commit and it will show up here.'), 'facts'),
    ...touched.map(([name, r]) => el('section', {}, el('h3', { textContent: name }), el('ul', {}, ...r.Ok.map(textContent => el('li', { textContent }))))),
    ...projects.filter(([, r]) => r.Err).map(([name]) => p(t(`No he podido mirar «${name}».`, `I could not look at “${name}”.`), 'soft')), ...(failed ? [p(failed, 'soft')] : []), pile(commits));
}
function drawAwards() {
  $('#medals').replaceChildren(p(t(`${trophies()} de ${awards.length} logros. Algunos traen premio para tu muñeco.`, `${trophies()} of ${awards.length} achievements. Some bring a prize for your character.`), 'facts'), el('ul', {}, ...awards.map(([name, how, done, goal, id]) => {
    const won = done >= goal, prize = DECOR.find(d => d.award === id);
    return el('li', { className: won ? 'won' : '' }, medal(id, won), el('div', {}, el('b', { textContent: name }), p(how), ...(won || goal === 1 ? [] : [el('progress', { max: goal, value: done, ariaLabel: name }), p(`${done}/${goal}`, 'soft')]), ...(won ? [p(t('Conseguido', 'Earned'), 'ok')] : []), ...(prize ? [p(t(`Premio: ${prize.name}`, `Prize: ${prize.name}`), 'prize')] : [])));
  })));
}
function draw() {
  for (const b of tabs) if (b.dataset.view === view) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  $('#points').textContent = some(points, t('punto', 'point'), t('puntos', 'points'));
  $('#today').hidden = view !== 'today'; $('#medals').hidden = view !== 'awards'; $('#dress').hidden = view !== 'me' && view !== 'room';
  if (view === 'today') drawToday(); else if (view === 'awards') drawAwards(); else dress(view, points, awards);
}
/** `which`: `today`, `me` (vestuario), `room` (oficina) o `awards`. */
export async function openBoard(which = 'today') {
  view = which; await count(); if (!dialog.open) dialog.showModal(); draw(); tabs.find(b => b.dataset.view === view).focus(); look();
}
for (const b of tabs) b.addEventListener('click', () => { view = b.dataset.view; draw(); });
$('#board-close').addEventListener('click', () => dialog.close());
