// La habitación y sus muebles. Escala: el personaje mide 28 píxeles y todo lo demás va en proporción.
import { t } from './lang.js';
import { C, rng, wave } from './kit.js';
import { flat, layer, sx, sy } from './iso.js';
import { FOOT } from './actor.js';
import { dye } from './decor.js';
import { prop } from './season.js';

const RX = 112, RY = 96, WALL = 46;
const WOOD = ['#b07a42', '#7d5128', '#5f3b1c'], DARK = ['#8a5a2b', '#5f3b1c', '#472a14'], QUILT = ['#5a8fd0', '#3d6aa8', '#2c4f80'];
export const WINDOW = { y: 18, z: 19, w: 38, h: 22 };
export const SCREEN = { x: 51, y: 7, z: 16, w: 17, h: 10 };
export const SIGN = { x: 40, z: 28, w: 52, h: 11 };
export const CLOCK = { x: 4, z: 28, w: 32, h: 11 };

export const shell = (rug, extras) => layer(p => {
  // Grosor del suelo y de las paredes, para que se lea como una maqueta cortada
  p.cube(-3, -3, -4, RX + 3, RY + 3, 4, ['#3a2415', '#2a190e', '#1f120a']);
  p.right(0, 0, 0, RY, WALL, '#2f6b4d'); p.left(0, 0, 0, RX, WALL, '#24513a');
  p.top(-3, -3, WALL, 3, RY + 3, '#4b8f6b'); p.top(-3, -3, WALL, RX + 3, 3, '#4b8f6b');
  p.left(-3, RY, -4, 3, WALL + 4, '#1b4432'); p.right(RX, -3, -4, 3, WALL + 4, '#163a2a');
  for (let i = 8; i < RY; i += 8) p.right(0, i, 13, 1, WALL - 13, '#2a6146');
  for (let i = 8; i < RX; i += 8) p.left(i, 0, 13, 1, WALL - 13, '#204a34');
  p.right(0, 0, 0, RY, 13, '#7d5128'); p.left(0, 0, 0, RX, 13, '#6b431e');
  for (const [z, a, b] of [[12, '#c8914f', '#a5762f'], [0, '#472a14', '#3a2110'], [1, '#472a14', '#3a2110']]) { p.right(0, 0, z, RY, 1, a); p.left(0, 0, z, RX, 1, b); }
  // Tarima y alfombra
  p.top(0, 0, 0, RX, RY, '#9a6a3a');
  for (let y = 0, n = 0; y < RY; y += 8, n++) { p.top(0, y, 0, RX, 1, '#80552b'); for (let x = 14 + n % 3 * 13; x < RX; x += 38) p.top(x, y, 0, 1, 8, '#80552b'); }
  p.top(36, 38, 0, 46, 42, rug[0]); p.top(38, 40, 0, 42, 38, rug[1]); p.top(41, 43, 0, 36, 32, rug[2]); p.top(44, 46, 0, 30, 26, rug[3]);
  if (extras.includes('poster')) { // un cohete y su estela
    p.right(0, 59, 29, 13, 15, C.w); p.right(0, 60, 30, 11, 13, '#1d2350'); p.right(0, 64, 34, 3, 6, C.w); p.right(0, 65, 40, 1, 2, C.r); p.right(0, 65, 37, 1, 1, C.c); p.right(0, 63, 34, 5, 1, C.r); p.right(0, 65, 31, 1, 3, C.y);
    for (const [y, z] of [[61, 40], [69, 38], [62, 33], [68, 32]]) p.right(0, y, z, 1, 1, C.y);
  }
  if (extras.includes('feline')) { // el gato, mirando
    p.right(0, 59, 29, 13, 15, C.k); p.right(0, 60, 30, 11, 13, '#f0b429'); p.right(0, 60, 30, 11, 3, '#c8641c'); p.right(0, 62, 32, 7, 6, '#2a3338'); p.right(0, 62, 38, 2, 2, '#2a3338'); p.right(0, 67, 38, 2, 2, '#2a3338'); p.right(0, 63, 35, 1, 2, C.n); p.right(0, 67, 35, 1, 2, C.n); p.right(0, 65, 34, 1, 1, '#ff9ab8');
  }
  if (extras.includes('neon')) { p.right(0, 58, 30, 15, 13, '#10181e'); for (const i of [59, 71]) p.right(0, i, 42, 1, 3, C.S); }
  // Marco de la ventana y del cartel
  const w = WINDOW; p.right(0, w.y - 2, w.z - 2, w.w + 4, w.h + 4, '#8a5a2b');
  p.left(SIGN.x - 1, 0, SIGN.z - 1, SIGN.w + 2, SIGN.h + 2, C.k); p.left(CLOCK.x - 1, 0, CLOCK.z - 1, CLOCK.w + 2, CLOCK.h + 2, C.S);
});

/** Abre el hueco de la ventana: detrás está la calle de verdad. Va después del contorno, para que no lo invada. */
export function openWindow(p) {
  const w = WINDOW, mid = w.w / 2;
  for (let i = 0; i < w.w; i++) p.c.clearRect(sx(0, w.y + i) - 1, sy(0, w.y + i, w.z + w.h), 1, w.h);
  p.right(0, w.y, w.z, 2, w.h, '#5f3b1c'); p.right(0, w.y, w.z, w.w, 1, '#c8914f'); // grosor del muro
  p.right(0, w.y + mid, w.z, 1, w.h, '#a5682f'); p.right(0, w.y, w.z + 11, w.w, 1, '#a5682f');
  p.right(1, w.y - 3, w.z - 3, w.w + 6, 2, '#c8914f');
}

/** Neón «</>» de la pared: con la luz apagada, ilumina. */
export function neon(p, t, lit) {
  const on = t % 9 > 0.35 || wave(t * 20), put = (col, d) => { [[4, 0], [3, 1], [2, 2], [3, 3], [4, 4]].forEach(([y, z]) => { p.right(0, 58 + y, 34 + z - d, 1, 1 + d * 2, col); p.right(0, 72 - y, 34 + z - d, 1, 1 + d * 2, col); }); for (let i = 0; i < 5; i++) p.right(0, 67 - Math.floor(i / 2), 34 + i - d, 1, 1 + d * 2, col === '#ff5ac8' ? '#5ae0ff' : col); };
  if (on) { p.right(0, 55, 27, 21, 19, lit ? 'rgba(255, 90, 200, 0.10)' : 'rgba(255, 90, 200, 0.20)'); put('rgba(255, 90, 200, 0.28)', 1); } put(on ? '#ff5ac8' : '#6a3a5a', 0);
}

/** Lo que se mueve en los muebles que se consiguen con puntos. */
export function live(p, id, t, mood) {
  if (id === 'aquarium') {
    const [x, y, w, d] = FOOT.aquarium; for (let i = 0; i < w - 2; i++) p.r(sx(x + 1 + i, y + d), sy(x + 1 + i, y + d, 19) + wave(t * 2 + i / 3), 1, 1, '#c4f0ff');
    for (const [n, z, v, col] of [[0, 15, 2.2, '#ff8a2a'], [5, 12, 1.5, C.y], [9, 17, 1.1, '#ff8ad0']]) { const span = w - 6, at = (t * v + n) % (span * 2), back = at > span, u = Math.round(back ? span * 2 - at : at); p.left(x + 2 + u, y + d, z, 3, 2, col); p.left(x + 2 + u + (back ? 3 : -1), y + d, z, 1, 1, col); p.left(x + 2 + u + (back ? 0 : 2), y + d, z + 1, 1, 1, C.k); }
    for (const i of [0, 1]) { const z = (t * 3 + i * 4) % 8; p.left(x + 12 + i, y + d, 11 + z, 1, 1, '#ffffffb0'); }
  } else if (id === 'arcade') {
    const [x, y, , d] = FOOT.arcade, f = y + d - 4, k = wave(t * 3, 6); p.left(x + 1, f, 14, 9, 7, '#04120a'); for (const [i, j] of [[1, 5], [4, 5], [7, 5], [2, 3], [6, 3]]) p.left(x + 1 + i, f, 14 + j, 1, 1, [C.r, C.p, C.y][(i + j) % 3]); p.left(x + 1 + k, f, 14, 3, 1, C.n); p.left(x + 2 + k, f, 15 + wave(t * 6, 3), 1, 1, C.w);
  }
}

/** Luz que entra por la ventana y cae en el suelo. */
export const GLOW = { day: 'rgba(255, 240, 180, 0.20)', dawn: 'rgba(255, 170, 110, 0.20)', dusk: 'rgba(255, 130, 80, 0.20)', night: 'rgba(110, 150, 255, 0.10)' };

const books = flat(18, 24, p => {
  p.r(0, 0, 18, 24, '#2e1a0c'); const R = rng(9), cols = [C.r, C.C, C.a, C.G, C.p, C.s];
  for (let s = 0; s < 2; s++) { const base = 11 + s * 12; for (let x = 0, i = s; x < 17 - (s === 1 ? 6 : 0); i++) { const w = 2 + Math.floor(R() * 2), h = 6 + Math.floor(R() * 3); p.r(x, base - h, w, h, cols[i % 6]); p.r(x, base - h + 1, w, 1, C.w); x += w; if (R() < 0.2) x++; } p.r(0, base, 18, 1, '#b07a42'); }
  p.r(13, 18, 3, 5, '#c86b3c'); p.r(13, 15, 3, 3, '#3f9b5c');
});
const crate = (p, name, z, h, cols, m = 0) => { const [x, y, w, d] = FOOT[name]; p.cube(x + m, y + m, z, w - m * 2, d - m * 2, h, cols); };

/** Muebles, de atrás hacia delante. `label`: se puede pulsar, y es lo que se lee al señalarlo. */
const make = [
  { id: 'plant', paint(p) {
    crate(p, 'plant', 0, 8, ['#4a2a18', '#c86b3c', '#9a4d28']); const x = sx(9, 9), y = sy(9, 9);
    for (const [dx, dy, r] of [[-5, -14, 3], [5, -13, 3], [0, -17, 4], [-3, -22, 3], [4, -21, 3], [0, -27, 2]]) { p.disc(x + dx, y + dy, r, C.G); p.disc(x + dx - 1, y + dy - 1, Math.max(1, r - 2), '#3f9b5c'); }
  } },
  { id: 'prop', paint(p, _, __, season) { prop(p, season); } },
  { id: 'calendar', label: t('Cambiar época', 'Change season'), paint(p) {
    const [, y] = FOOT.calendar; p.right(0, y, 29, 13, 13, C.w); p.right(0, y, 38, 13, 4, C.r); for (let i = 0; i < 12; i++) p.right(0, y + 1 + i % 4 * 3, 36 - Math.floor(i / 4) * 2, 2, 1, i === 6 ? C.r : C.s);
  } },
  { id: 'bed', label: t('Descansar', 'Rest'), paint(p) {
    const [x, y, w, d] = FOOT.bed;
    p.cube(x, y, 0, w, 3, 19, WOOD); p.cube(x, y + 3, 0, w, d - 3, 5, WOOD);
    p.cube(x + 1, y + 3, 5, w - 1, d - 5, 4, ['#f4fff2', '#c9d6cc', '#a5b5ab']);
    p.cube(x + 4, y + 4, 9, w - 7, 8, 2, ['#ffffff', '#c9d6cc', '#a5b5ab']);
    p.cube(x, y + 15, 4, w + 1, d - 17, 6, QUILT); p.top(x, y + 15, 10, w + 1, 3, '#dfe9f5'); p.right(x + w + 1, y + 15, 4, 3, 6, '#a9bdd6');
    for (const i of [24, 30]) p.top(x, y + i, 10, w + 1, 1, '#7fb0ea');
    p.cube(x, y + d - 2, 0, w + 1, 2, 12, WOOD);
  } },
  { id: 'lamp', label: t('Luz', 'Light'), paint(p, on) {
    p.cube(5, 59, 0, 5, 5, 1, [C.S, C.k, C.k]); p.r(sx(7, 61), sy(7, 61, 27), 1, 27, C.S);
    p.cube(3, 57, 26, 9, 9, 8, on ? ['#fff6d0', '#ffe08a', '#f0c674'] : ['#8a8570', '#6e6a58', '#55523f']);
  } },
  { id: 'desk', label: t('Ver cambios', 'See changes'), paint(p, _, __, ___, extras) {
    const [x, y, w, d] = FOOT.desk;
    p.cube(x, y, 0, 3, d, 11, DARK); p.cube(x + w - 13, y, 0, 13, d, 11, DARK); for (const z of [2, 6]) { p.left(x + w - 12, y + d, z, 11, 3, '#8a5a2b'); p.left(x + w - 8, y + d, z + 1, 3, 1, C.A); }
    p.cube(x, y, 11, w, d, 2, WOOD);
    const s = SCREEN; p.cube(s.x + 6, 4, 13, 5, 3, 3, [C.S, C.S, C.k]); p.cube(s.x - 1, 4, s.z - 1, s.w + 2, 3, s.h + 2, [C.w, C.s, C.S]); p.left(s.x, s.y, s.z, s.w, s.h, '#04120a');
    if (extras.includes('keyboard')) { p.cube(52, 12, 13, 13, 4, 1, ['#1b2430', C.k, C.k]); for (let i = 0; i < 12; i += 2) for (const j of [0, 2]) p.top(52 + i + 1, 12 + j, 14, 1, 1, [C.r, C.A, C.y, C.n, C.c, C.p][(i / 2 + j) % 6]); } else p.cube(52, 12, 13, 13, 4, 1, [C.s, C.S, C.k]);
    if (extras.includes('screen')) { p.cube(73, 5, 13, 3, 3, 2, [C.S, C.S, C.k]); p.cube(70, 4, 15, 9, 3, 13, [C.w, C.s, C.S]); p.left(71, 7, 16, 7, 11, '#0c1a2a'); for (const [i, z, w, col] of [[0, 25, 4, C.p], [1, 23, 5, C.c], [1, 21, 3, C.A], [2, 19, 4, C.n], [0, 17, 3, C.p]]) p.left(71 + i, 7, z, w, 1, col); }
  } },
  { id: 'coffee', label: t('Café', 'Coffee'), paint(p) {
    crate(p, 'coffee', 0, 12, DARK); const [x, y, w, d] = FOOT.coffee; for (const i of [1, 14]) p.right(x + w, y + i, 2, 11, 8, '#5f3b1c'); p.right(x + w, y + 10, 6, 1, 2, C.A); p.right(x + w, y + 15, 6, 1, 2, C.A);
    p.cube(x, y, 12, w, d, 2, ['#dfe6dc', '#a5b5ab', '#8b9a90']);
    p.cube(4, 71, 14, 9, 10, 14, ['#5b6c62', '#26364a', '#18222f']); p.right(13, 73, 16, 6, 6, C.k); p.right(13, 73, 24, 6, 1, C.r); p.right(13, 74, 16, 3, 3, C.w);
    for (const i of [84, 88]) p.cube(7, i, 14, 3, 3, 3, [C.B, C.w, C.s]);
  } },
  { id: 'books', label: t('Logros', 'Achievements'), paint(p, _, trophies) {
    const [x, y, w, d] = FOOT.books; p.cube(x, y, 0, w, d, 26, WOOD); p.pasteX(books, x + 1, y + d, 1);
    ['#ffc233', '#c8d2d6', '#d08a4a'].slice(0, trophies).forEach((col, i) => { const u = [98, 104, 92][i]; p.spr('cup', sx(u, 5) - 3, sy(u, 5, 32), { a: col, A: '#fff6d8' }); }); // más copas cuantos más logros
  } },
  { id: 'cat', label: t('Acariciar', 'Pet'), paint(p) { crate(p, 'cat', 0, 3, ['#ff6b7c', C.R, '#701525']); crate(p, 'cat', 3, 0, ['#c43a4c', C.R, C.R], 2); } },
  { id: 'board', label: t('Hoy y decoración', 'Today and decoration'), paint(p) {
    const [x, y, w, d] = FOOT.board; for (const i of [1, w - 2]) p.cube(x + i, y, 0, 1, d, 9, [C.s, C.s, C.S]);
    p.cube(x, y + 1, 9, w, 1, 17, [C.s, C.s, C.S]); p.left(x + 1, y + 2, 10, w - 2, 15, C.w); p.cube(x + 3, y + 2, 9, 8, 1, 1, [C.S, C.S, C.k]); p.left(x + 4, y + 3, 10, 3, 1, C.r);
  } },
  { id: 'arcade', extra: true, paint(p) {
    const [x, y, w, d] = FOOT.arcade; p.cube(x, y, 0, w, d, 13, ['#4a2f86', '#6b46b8', '#3a2570']); p.cube(x, y, 13, w, d - 4, 12, ['#4a2f86', '#6b46b8', '#3a2570']);
    p.left(x + 1, y + d - 4, 14, w - 2, 7, '#04120a'); p.left(x + 1, y + d - 4, 22, w - 2, 2, C.y); // pantalla y rótulo
    p.left(x + 3, y + d - 4, 18, 2, 2, C.r); p.left(x + 6, y + d - 4, 16, 3, 1, C.n); for (const [i, c] of [[2, C.r], [5, C.y], [8, C.c]]) p.top(x + i, y + d - 3, 13, 2, 2, c);
  } },
  { id: 'aquarium', extra: true, paint(p) {
    const [x, y, w, d] = FOOT.aquarium; p.cube(x, y, 0, w, d, 9, WOOD); p.left(x + 7, y + d, 1, 1, 7, '#5f3b1c'); p.left(x + 5, y + d, 5, 1, 1, C.A); p.left(x + 9, y + d, 5, 1, 1, C.A);
    p.cube(x, y, 9, w, d, 13, ['#8fd8f0', '#2f86b8', '#246a96']); p.left(x, y + d, 9, w, 2, '#d8c48a'); p.right(x + w, y, 9, d, 2, '#b8a46a'); p.left(x + 3, y + d, 11, 1, 5, '#3f9b5c'); p.left(x + 4, y + d, 11, 1, 3, '#5fc07a'); p.left(x + 12, y + d, 11, 2, 2, '#c86b3c'); p.right(x + w, y + 3, 11, 1, 6, '#2f7a45');
    p.left(x, y + d, 9, 1, 13, '#c4f0ff'); p.cube(x, y, 22, w, d, 1, ['#26343f', C.k, C.k]);
  } },
  { id: 'beanbag', extra: true, paint(p) {
    const x = sx(63, 89), y = sy(63, 89); // puf blando: hundido por delante, con costuras y asa
    [3, 6, 8, 9, 10, 11, 12, 12, 13, 13, 12, 10].forEach((w, i) => { p.r(x - w, y - 11 + i, w * 2, 1, i < 4 ? '#f0a050' : i < 9 ? '#d8742a' : '#a8481c'); p.r(x + Math.round(w * 0.45), y - 11 + i, w - Math.round(w * 0.45), 1, i < 4 ? '#e08a3a' : i < 9 ? '#b85a20' : '#8a3a16'); });
    [5, 7, 7, 5].forEach((w, i) => p.r(x - w - 1, y - 8 + i, w * 2, 1, i < 2 ? '#a8481c' : '#c8621e')); p.r(x - 1, y - 13, 4, 2, '#8a3a16'); p.r(x - 8, y - 2, 4, 1, '#f0a050');
  } },
];
export const LABELS = Object.fromEntries(make.filter(m => m.label).map(m => [m.id, m.label]));
/** Profundidad de un punto del suelo: lo mayor se pinta después. */
export const depth = (x, y) => x + y;
export const furniture = (lampOn, trophies, season, extras = '') => make.filter(m => !m.extra || extras.includes(m.id)).map(m => ({ id: m.id, key: depth(FOOT[m.id][0] + FOOT[m.id][2] / 2, FOOT[m.id][1] + FOOT[m.id][3] / 2), cv: layer(p => m.paint(p, lampOn, trophies, season, extras)) }));

/** Cuerpo del que está en la cama (la cabeza va aparte): tapado cuando duerme, estirado encima cuando descansa. */
export const tucked = [0, 1].map(up => layer(p => { // de lado y encogido: hombro, cadera y rodillas hacia fuera; `up` es la respiración
  const [x, y] = FOOT.bed, soft = ['#74a6e2', '#4a7abc', '#365d94'], peak = ['#8ab8ee', '#5a8fd0', '#4a7abc'];
  p.cube(x + 5, y + 16, 10, 11, 17, 2, soft); p.cube(x + 9, y + 23, 10, 10, 7, 3, soft);
  p.cube(x + 6, y + 16, 12, 9, 8, 3 + up, peak); p.cube(x + 7, y + 24, 12, 8, 5, 2 + up, peak); p.top(x + 6, y + 16, 15 + up, 9, 2, '#dfe9f5');
}));
export const stretched = () => layer(p => {
  const [x, y] = FOOT.bed, { H, h, l, J, j, w, v } = dye(), HOOD = [l, H, h];
  for (const i of [6, 11]) { p.cube(x + i, y + 21, 10, 4, 12, 3, [J, J, j]); p.cube(x + i, y + 32, 10, 4, 2, 5, [w, w, v]); }
  p.cube(x + 4, y + 13, 10, 2, 8, 2, HOOD); p.cube(x + 6, y + 12, 10, 9, 10, 4, HOOD); p.cube(x + 15, y + 13, 10, 2, 8, 2, HOOD);
  p.top(x + 6, y + 18, 14, 9, 2, h); p.top(x + 9, y + 18, 14, 3, 2, C.m); // manos sobre la barriga
});
/** Cabeza ladeada sobre la almohada: la coronilla apunta al cabecero. Sin la sombra de la capucha se le ve la cara. */
export const lying = shut => flat(18, 18, p => {
  const { H, h, l: light } = dye();
  for (let y = 0; y < 18; y++) for (let x = 0; x < 18; x++) {
    const dx = x - 9, dy = y - 9, across = (dx + dy) * 0.707, down = (dy - dx) * 0.707, oval = (a, b, c) => Math.hypot(across / a, (down - c) / b) < 1;
    const col = oval(4.6, 4.7, 1.3) ? (down < -0.9 ? '#4a2c18' : dy > 3 ? '#c98f62' : C.m) : oval(5.5, 5.7, 1.1) ? h : oval(6.4, 7.2, 0) ? (dy < -3 ? light : H) : oval(7.5, 8.3, 0) ? C.k : null;
    if (col) p.r(x, y, 1, 1, col);
  }
  for (const [x, y] of [[6, 9], [9, 12]]) if (shut) { p.r(x, y, 1, 1, C.k); p.r(x + 1, y + 1, 1, 1, C.k); } else p.r(x, y, 1, 2, C.k);
  p.r(6, 12, 1, 1, '#8a4a3a');
});
/** Dónde apoya la cabeza, en píxeles de la escena. */
export const PILLOW = [sx(12, 30), sy(12, 30, 14)];

/** La silla va en dos capas: el respaldo tapa al que está sentado. */
export const chairSeat = layer(p => { p.r(sx(59, 24), sy(59, 24, 6), 2, 6, C.S); p.top(55, 20, 0, 9, 9, C.k); p.cube(54, 19, 6, 11, 10, 2, ['#4a5a70', C.J, '#18222f']); });
export const chairBack = layer(p => p.cube(55, 29, 9, 9, 2, 7, ['#4a5a70', '#35475f', '#18222f']));
