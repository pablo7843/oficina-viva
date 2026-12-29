// El probador: el muñeco (o la oficina) a la vista, y al lado lo que se le va cambiando. Lo que aún no es tuyo se puede probar.
import { t } from './lang.js';
import { C, P, wave } from './kit.js';
import { cat, figure } from './figure.js';
import { chosen, DECOR, has, isOpen, KINDS, next, of, rug, stopTrying, trying, wear } from './decor.js';
import { calendar } from './season.js';

const $ = s => document.querySelector(s), stage = $('#stage'), office = $('main canvas'), reduced = matchMedia('(prefers-reduced-motion: reduce)');
export const el = (tag, props, ...inside) => { const e = Object.assign(document.createElement(tag), props); e.append(...inside); return e; };
const p = (textContent, className = '') => el('p', { textContent, className });
const TIMES = globalThis.OFICINA_POINTS ?? 1; // la demo web reparte más puntos

const ME = [76, 56], TALL = 76, ROOM = [49, 14, 224, 168], AT = { hat: 18, eyes: 27, face: 27, neck: 33, hoodie: 38, print: 38, legs: 45, shoes: 49, cat: 45, rug: 51 }; // tamaño del probador, trozo de la oficina que se enseña y a qué altura brilla cada cosa
let view = 'me', points = 0, awards = [], earned = new Set(), changed = -1e9, spark = '', last, timer;

const HOOKS = [['#a8324a', '#d85870'], ['#35608a', '#5a8cc0'], ['#d8ccb0', '#f6eed8'], ['#2f6b4d', '#4b8f6b']];
/** `up`: lo que sobra por arriba en una ventana alta; se llena de pared. */
function dressing(q, t, age, up) {
  const [w, h] = ME, floor = 43; q.c.setTransform(1, 0, 0, 1, 0, up);
  q.r(0, -up, w, h + up, '#2f4a5c'); for (let x = 3; x < w; x += 8) q.r(x, -up, 4, floor + up, '#345266'); q.r(0, -up, w, 2, '#1d3040'); q.r(0, 2 - up, w, 1, '#4a6c82');
  if (up > 9) { q.r(0, 1 - up, w, 1, C.k); for (let i = 0; i < 9; i++) { const x = i * 9 + 1, on = wave(t * 1.4 + i, 3) > 0; q.r(x, 4 - up + (i % 2), 9, 1, C.k); q.r(x + 3, 5 - up + (i % 2), 2, 2, on ? [C.y, C.r, C.c, C.n][i % 4] : C.S); } }
  q.r(40, -up, 1, up, C.k);
  q.r(0, floor - 4, w, 4, '#dfe8e2'); q.r(0, floor - 4, w, 1, C.w); q.r(0, floor - 1, w, 1, '#8a9a94');
  q.r(0, floor, w, h, '#9a6636'); for (let j = 0; j < 4; j++) { q.r(0, floor + j * 4, w, 1, '#7a4a22'); for (let x = j % 2 ? 9 : 22; x < w; x += 26) q.r(x, floor + j * 4, 1, 4, '#7a4a22'); }
  q.disc(40, 0, 3, '#ffe66d'); for (let j = 0; j < 40; j++) q.r(36 - j * 0.45, 3 + j, 9 + j * 0.9, 1, 'rgba(255, 240, 170, 0.07)');
  // Perchero con ropa
  q.r(55, 8, 21, 1, C.k); q.r(55, 9, 21, 1, C.A); q.r(55, 10, 21, 1, C.k); q.r(56, 11, 2, 32, C.k); q.r(57, 11, 1, 32, C.A);
  HOOKS.forEach(([col, hi], i) => { const x = 60 + i * 4; q.r(x + 1, 11, 1, 2, C.s); q.r(x - 1, 13, 5, 16, C.k); q.r(x, 13, 3, 15, col); q.r(x, 13, 1, 15, hi); });
  // Espejo de pie, que enseña la espalda
  q.r(3, 5, 21, 42, C.k); q.r(4, 6, 19, 40, C.a); q.r(4, 6, 19, 1, '#ffe8b0'); q.r(5, 45, 17, 1, '#8a5a24'); q.r(5, 8, 17, 36, C.k); q.r(6, 9, 15, 34, '#7fb0c8'); q.r(6, 38, 15, 5, '#b08a5c');
  q.r(9, 3, 9, 3, C.k); q.r(10, 4, 7, 2, C.A); q.r(2, 46, 5, 2, C.k); q.r(20, 46, 5, 2, C.k);
  q.c.save(); q.c.beginPath(); q.c.rect(6, 9, 15, 34); q.c.clip(); figure(q, 7, 43, { back: true, t, season: calendar.now }); q.c.restore();
  for (let i = 0; i < 9; i++) { q.r(8 + i, 20 - i, 2, 1, 'rgba(255, 255, 255, 0.28)'); q.r(8 + i, 25 - i, 1, 1, 'rgba(255, 255, 255, 0.28)'); }
  // Alfombra, muñeco y gato
  const [edge, base, dark, mid] = rug().look; for (const [r, k, col] of [[25, 5, C.k], [24, 4, edge], [22, 3, base], [17, 2, dark], [12, 1, mid]]) for (let y = -k; y <= k; y++) { const x = Math.round(r * Math.sqrt(1 - (y / (k + 0.6)) ** 2)); q.r(40 - x, 51 + y, x * 2, 1, col); }
  const hop = age < 0.35 ? Math.round(Math.sin(age / 0.35 * Math.PI) * 4) : 0; q.r(35, 51, 11, 1, 'rgba(0, 0, 0, 0.3)'); figure(q, 33, 51 - hop, { t, season: calendar.now });
  q.r(62, 52, 11, 1, 'rgba(0, 0, 0, 0.3)'); cat(q, 61, 53, wave(t * 0.9) ? 'sit' : 'sit2');
  if (age < 0.6 && AT[spark]) for (let i = 0; i < 8; i++) { // chispas donde has cambiado algo
    const a = i * Math.PI / 4 + 0.4, d = 6 + age * 16, x = (spark === 'cat' ? 66 : 40) + Math.cos(a) * d, y = AT[spark] + Math.sin(a) * d * 0.7, col = i % 2 ? C.y : C.w;
    q.r(x, y, 1, 1, col); if (age < 0.35) for (const [m, n] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) q.r(x + m, y + n, 1, 1, col);
  }
}
/** Siempre a escala entera de los píxeles de la pantalla. */
function paint() {
  const room = stage.parentElement, w = view === 'me' ? ME[0] : ROOM[2], h = view === 'me' ? Math.max(ME[1], Math.min(TALL, Math.floor(room.clientHeight * w / room.clientWidth))) : ROOM[3], k = Math.max(1, Math.floor(Math.min(room.clientWidth / w, room.clientHeight / h) * devicePixelRatio)) / devicePixelRatio;
  if (stage.width !== w || stage.height !== h) { stage.width = w; stage.height = h; }
  Object.assign(stage.style, { width: `${w * k}px`, height: `${h * k}px` });
  const c = stage.getContext('2d'), now = performance.now();
  if (view === 'me') dressing(new P(c), reduced.matches ? 1 : now / 1000, reduced.matches ? 9 : (now - changed) / 1000, h - ME[1]); else c.drawImage(office, -ROOM[0], -ROOM[1]); // la oficina de verdad, que sigue viva detrás
}
function loop() { clearTimeout(timer); if (!stage.offsetParent) return; if (!document.hidden) paint(); timer = setTimeout(loop, performance.now() - changed < 700 ? 33 : 125); }

const color = d => d.look?.H ?? d.look?.J ?? d.look?.w ?? d.look?.x ?? (Array.isArray(d.look) ? d.look[1] : d.look) ?? '#9fb5a5';
const open = d => isOpen(d, points, earned);
/** «Azul» solo no dice nada: «Azul (sudadera)». */
export const label = d => { const kind = KINDS.find(k => k.id === d.kind); return kind ? `${d.name} (${kind.name.toLowerCase()})` : d.name; };
/** Por qué algo aún no es tuyo. */
function missing(d) {
  if (d.award) { const [name, how] = awards.find(a => a[4] === d.award) ?? ['', '']; return t(`${label(d)}: es el premio del logro «${name}» (${how}).`, `${label(d)}: it is the prize for “${name}” (${how}).`); }
  const n = d.points - points; return t(`${label(d)}: te ${n === 1 ? 'falta 1 punto' : `faltan ${n} puntos`}.`, `${label(d)}: ${n} more ${n === 1 ? 'point' : 'points'} to go.`);
}
function put(d) { wear(d.id, open(d)); last = d; changed = performance.now(); spark = d.kind; draw(); loop(); }

function pick({ id, name }) {
  const list = of(id), now = chosen(id), at = list.indexOf(now), turn = (n, label, sign) => { const b = el('button', { type: 'button', textContent: sign, ariaLabel: `${name}, ${now.name}: ${label}`, onclick: () => put(list[(at + n + list.length) % list.length]) }); b.dataset.key = id + n; return b; };
  const pips = el('span', { className: 'pips', ariaHidden: 'true' }, ...list.map(d => { const s = el('i', { className: `${d === now ? 'on' : ''} ${open(d) ? '' : 'locked'}`, title: d.name, onclick: () => put(d) }); s.style.setProperty('--c', color(d)); return s; }));
  return el('div', { className: `pick${open(now) ? '' : ' trial'}`, role: 'group', ariaLabel: name }, el('span', { className: 'what', textContent: name }), turn(-1, t('anterior', 'previous'), '◀'), el('b', { textContent: now.name }), turn(1, t('siguiente', 'next'), '▶'), pips);
}
function toggle(d) {
  const mine = open(d), on = has(d.id), b = el('button', { type: 'button', role: 'switch', ariaChecked: String(on), onclick: () => put(d) }, el('b', { textContent: d.name }), el('span', { textContent: on ? (mine ? t('Puesto', 'In place') : t('Probando', 'Trying')) : mine ? t('Poner', 'Add') : t('Probar', 'Try') }));
  b.dataset.key = d.id; b.className = `switch${mine ? '' : ' trial'}`; return b;
}
function draw() {
  const key = document.activeElement?.dataset?.key, to = next(points), tried = trying(), one = tried.includes(last) ? last : tried.at(-1), got = DECOR.filter(open).length;
  $('#picks').replaceChildren(...KINDS.filter(k => k.view === view).map(pick), ...(view === 'room' ? of('extra').map(toggle) : [el('button', { type: 'button', className: 'surprise', textContent: t('Sorpréndeme', 'Surprise me'), onclick: () => { stopTrying(); for (const k of KINDS) if (k.view === 'me') { const all = of(k.id).filter(open); wear(all[Math.floor(Math.random() * all.length)].id); } spark = 'hoodie'; changed = performance.now(); draw(); loop(); } })]));
  if (key) $(`#picks [data-key="${key}"]`)?.focus();
  $('#fitting').replaceChildren(...(tried.length ? [p(t('Solo te lo estás probando', 'You are only trying it on'), 'facts'), p(missing(one)), ...(one.award ? [] : [el('progress', { max: one.points, value: points, ariaLabel: one.name })])] : [
    ...(to ? [p(t(`Lo próximo: ${label(to)}, a ${to.points - points} ${to.points - points === 1 ? 'punto' : 'puntos'}.`, `Up next: ${label(to)}, ${to.points - points} ${to.points - points === 1 ? 'point' : 'points'} away.`), 'facts'), el('progress', { max: to.points, value: points, ariaLabel: to.name })] : [p(t('Tienes todo lo que se consigue con puntos.', 'You have everything points can buy.'), 'facts')]),
    p(t(`Tienes ${got} de ${DECOR.length} cosas. Un commit da ${5 * TIMES} puntos, arreglar un fallo ${3 * TIMES} y cada vez que algo sale bien, ${TIMES}.`, `You have ${got} of ${DECOR.length} things. A commit gives ${5 * TIMES} points, fixing a failure ${3 * TIMES}, and each time something goes well, ${TIMES}.`), 'soft')]));
}
/** Enseña el probador (`me`) o la oficina (`room`) con lo que se tiene ahora. */
export function dress(which, score, list) {
  view = which; points = score; awards = list; earned = new Set(list.filter(a => a[2] >= a[3]).map(a => a[4]));
  for (const d of trying()) if (open(d)) wear(d.id); // lo que estabas probando acaba de ser tuyo
  draw(); loop();
}
$('#board').addEventListener('close', () => { clearTimeout(timer); stopTrying(); });
new ResizeObserver(() => { if (stage.offsetParent) paint(); }).observe(stage.parentElement);
