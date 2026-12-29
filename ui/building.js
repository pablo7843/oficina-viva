// Los dibujos del edificio de las ramas: plantas, fachada, calle, camión y cajas. Qué se enseña y cuándo lo decide branches.js.
import { C, wave } from './kit.js';
import { cat, figure } from './figure.js';

export const H = 52, SIDE = 34, ROAD = 50; // alto de una planta, ancho de la calle que se ve a la derecha y alto de la calle de abajo
export const FLOOR = H - 5; // donde pisan los pies
const LIFT = 4, SHAFT = 25; // hueco del ascensor
/** Cada rama tiene siempre el mismo color y los mismos muebles: salen de su nombre. */
const pick = (name, from, salt) => from[[...name].reduce((n, c) => (n * 31 + c.codePointAt(0)) >>> 0, salt) % from.length];
const mix = (a, b, k) => { const n = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), [x, y] = [n(a), n(b)]; return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); };

const SKY = { day: ['#5aa6dc', '#8cc8ec', '#7f98a8'], dawn: ['#6a62a0', '#e0a08c', '#6a5a78'], dusk: ['#3a2f66', '#c8606a', '#43345c'], night: ['#0a1022', '#18244a', '#0c1228'] };
const WALLS = ['#3d8a62', '#4478ac', '#7e58ae', '#a85a70', '#94803c', '#3a8e8e'];

/* ── Cajas y camión ── */

export const BOX = 12; // ancho de una caja; el alto es una menos
/** Caja de cartón, o azul si está por recoger. (x, y): esquina de abajo a la izquierda. `flat`: aplastada al caer. */
export function parcel(p, x, y, blue, flat = 0) {
  const [top, face, dark, tape, ink] = blue ? ['#b4e4ff', '#5cb8ee', '#2f7fb4', '#e8f8ff', '#1d4a70'] : ['#eec48a', '#cf9a55', '#9a6830', '#f6e2b8', '#6e4620'], w = BOX + flat * 2, h = BOX - 1 - flat * 2;
  x = Math.round(x) - flat; y = Math.round(y) - h;
  p.r(x, y, w, h, C.k); p.r(x + 1, y + 1, w - 2, 2, top); p.r(x + 1, y + 3, w - 2, h - 4, face); p.r(x + w - 3, y + 3, 2, h - 4, dark); p.r(x + 1, y + h - 2, w - 2, 1, dark);
  p.r(x + w / 2 - 1, y + 1, 2, 5, tape); // cinta, etiqueta y flechas de «este lado hacia arriba»
  p.r(x + 2, y + h - 5, 4, 2, C.w); p.r(x + 2, y + h - 4, 3, 1, ink); p.r(x + w - 5, y + h - 6, 1, 4, ink); p.r(x + w - 6, y + h - 5, 3, 1, ink);
}

export const TRUCK = 66;
/** Hueco de la caja número `i` en el camión, desde su esquina de arriba a la izquierda: tres abajo y dos encima. */
export const slot = i => [27 + (i < 3 ? i * BOX : 6 + (i - 3) * BOX), 19 - (i < 3 ? 0 : BOX - 1)];
function wheel(p, x, y, turn) {
  p.disc(x, y, 5, C.k); p.disc(x, y, 4, '#2a323c'); p.disc(x, y, 2, '#c8d2cc'); p.disc(x, y, 1, '#7a8890');
  const a = turn * Math.PI / 4; for (const s of [0, Math.PI]) p.r(x + Math.round(Math.cos(a + s) * 3), y + Math.round(Math.sin(a + s) * 3), 1, 1, C.w);
}
/** Camión de reparto, mirando a la izquierda, con las ruedas apoyadas en `y`. `dip`: cuánto se hunde la caja. */
export function truck(p, x, y, { dip = 0, turn = 0, load = [], strap, lights, honk } = {}) {
  x = Math.round(x); const top = y - 32 + Math.round(dip / 2), bed = y - 32 + Math.round(dip), red = ['#e23a4e', '#ff7484', '#a81c34'];
  p.r(x + 2, y - 1, TRUCK - 4, 2, 'rgba(5, 10, 7, 0.4)');
  // Bastidor
  p.r(x + 4, y - 9, TRUCK - 6, 4, C.k); p.r(x + 5, y - 8, TRUCK - 8, 2, '#3a4450');
  // Escape vertical y mampara, detrás de la carga
  p.box(x + 22, top + 1, 3, 20, '#9aa8a4', '#dfe8e2'); p.r(x + 25, bed + 5, 2, 16, C.k); p.r(x + 25, bed + 6, 1, 15, '#7d5128');
  load.forEach(({ blue, flat }, i) => { const [sx, sy] = slot(i); parcel(p, x + sx, bed + sy, blue, flat); });
  if (strap && load.length) { const high = bed + (load.length > 3 ? -4 : 7); for (const i of [32, 56]) p.r(x + i, high + (i > 40 && load.length === 4 ? 11 : 0), 1, bed + 20 - high - (i > 40 && load.length === 4 ? 11 : 0), '#ffe66d'); }
  // Caja abierta: suelo de madera, tablero con el rótulo y puerta trasera
  p.r(x + 25, bed + 18, 40, 8, C.k); p.r(x + 26, bed + 19, 38, 1, '#ff7484'); p.r(x + 26, bed + 20, 38, 5, '#e23a4e'); p.r(x + 26, bed + 24, 38, 1, '#a81c34');
  p.r(x + 30, bed + 19, 13, 6, '#f4fff2'); p.t('GIT', x + 31, bed + 20, '#1f5f8f'); for (const i of [28, 45, 60]) p.r(x + i, bed + 19, 1, 6, '#a81c34');
  p.r(x + 63, bed + 20, 2, 3, lights ? '#ff8a96' : '#8f1d2f');
  // Cabina
  const [m, l, d] = red;
  p.r(x + 5, top, 17, 1, C.k); p.r(x + 3, top + 1, 20, 1, C.k); p.r(x + 2, top + 2, 21, 5, C.k); p.r(x + 1, top + 7, 22, 5, C.k); p.r(x, top + 12, 23, 13, C.k);
  p.r(x + 5, top + 1, 17, 1, l); p.r(x + 4, top + 2, 18, 5, m); p.r(x + 2, top + 7, 20, 5, m); p.r(x + 1, top + 12, 21, 12, m); p.r(x + 1, top + 12, 6, 1, l); p.r(x + 1, top + 22, 21, 2, d); p.r(x + 20, top + 2, 2, 20, d);
  p.r(x + 4, top + 3, 3, 8, '#bfe6ff'); p.r(x + 3, top + 7, 1, 4, '#bfe6ff'); p.r(x + 4, top + 4, 1, 3, C.w); // parabrisas
  p.r(x + 9, top + 3, 10, 9, C.k); p.r(x + 10, top + 4, 8, 7, '#8ccbee'); // ventanilla, con el gato repartidor
  p.r(x + 11, top + 6, 6, 5, '#2a3338'); p.r(x + 11, top + 5, 1, 1, '#2a3338'); p.r(x + 16, top + 5, 1, 1, '#2a3338'); p.r(x + 11, top + 5, 6, 1, '#3d7ab8'); p.r(x + 10, top + 6, 4, 1, '#25527f'); p.r(x + 12, top + 8, 1, 1, C.y); p.r(x + 14, top + 8, 1, 1, C.y); p.r(x + 10, top + 4, 2, 1, C.w);
  p.r(x + 8, top + 13, 1, 9, d); p.r(x + 19, top + 13, 1, 9, d); p.r(x + 16, top + 14, 3, 1, C.w); p.r(x + 1, top + 16, 21, 2, '#f4fff2'); // puerta, tirador y franja
  p.box(x - 1, top + 5, 3, 5, '#a5b5ab'); p.box(x - 1, top + 17, 4, 4, lights ? '#fff6b0' : '#e0c050', C.w); p.r(x - 1, top + 22, 5, 3, C.k); p.r(x, top + 23, 4, 1, '#c8d2cc'); // retrovisor, faro y parachoques
  p.box(x + 11, top - 2, 6, 3, lights && wave(turn / 3) ? C.y : C.A);
  if (lights) for (let i = 0; i < 9; i++) p.r(x - 2 - i, top + 18 - (i >> 1), 1, 2 + i, 'rgba(255, 240, 150, 0.14)');
  p.disc(x + 11, y - 6, 6, C.k); p.r(x + 4, y - 5, 15, 6, C.k); wheel(p, x + 11, y - 5, turn); p.disc(x + 52, y - 6, 6, C.k); wheel(p, x + 52, y - 5, turn);
  if (honk) for (const [i, j, w] of [[-7, -1, 4], [-9, 3, 6], [-7, 7, 4]]) p.r(x + i, top + 14 + j, w - 1, 1, C.y);
}
/** Bocanada de humo o de polvo: `k` de 0 a 1. */
export function puff(p, x, y, k, col = '190, 200, 205') { p.disc(Math.round(x), Math.round(y), Math.round(1 + k * 3), `rgba(${col}, ${0.75 * (1 - k)})`); if (k < 0.6) p.r(x - 1, y - 1, 1, 1, `rgba(255, 255, 255, ${0.6 - k})`); }

/* ── Rincones ── */

/** Telaraña en una esquina de arriba: hilos tensos, vueltas que cuelgan y gotas que brillan. `dir`: -1 desde la derecha. */
function cobweb(p, x, y, r, dir, t) {
  const SPOKES = [0, 0.36, 0.78, 1.2, Math.PI / 2], at = (a, k) => [Math.cos(a) * r * k, Math.sin(a) * r * k], dots = new Map(); // cada píxel, una vez: si no, los cruces se emborronan
  const line = ([x0, y0], [x1, y1], sag, col) => { const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))); for (let i = 0; i <= n; i++) { const k = i / n, s = Math.sin(k * Math.PI) * sag; dots.set(`${Math.round(x0 + (x1 - x0) * k - s)},${Math.round(y0 + (y1 - y0) * k - s)}`, col); } };
  for (const k of [0.28, 0.5, 0.74, 0.96]) for (let i = 0; i < SPOKES.length - 1; i++) line(at(SPOKES[i], k), at(SPOKES[i + 1], k), k * r * 0.07, k > 0.6 ? '#8fa09a' : '#a9b8b2');
  for (const a of SPOKES.slice(1, -1)) line([0, 0], at(a, 1.06), 0, '#dbe6e0');
  for (const [at, col] of dots) { const [i, j] = at.split(','); if (+i >= 0 && +j >= 0) p.r(x + dir * i, y + +j, 1, 1, col); }
  p.r(x + (dir < 0 ? -2 : 0), y, 3, 1, '#dbe6e0'); p.r(x, y, 1, 3, '#dbe6e0');
  for (const [a, k, n] of [[0.36, 0.74, 0], [0.78, 0.5, 1], [1.2, 0.96, 2]]) if (wave(t * 1.2 + n, 4) === 0) { const [gx, gy] = at(a, k); p.r(x + dir * Math.round(gx), y + Math.round(gy), 1, 1, '#ffffff'); }
}
/** Araña colgando de su hilo; `y`: el techo. */
function spider(p, x, y, long) {
  long = Math.round(long); p.r(x, y, 1, long, 'rgba(214, 226, 220, 0.5)'); y += long; const j = wave(long);
  for (const s of [-1, 1]) { p.r(x + s * 3, y - j, 1, 2, C.k); p.r(x + s * 2, y + 1, 1, 1, C.k); p.r(x + s * 4, y + 2, 1, 2, C.k); p.r(x + s * 3, y + 2, 1, 1, C.k); p.r(x + s * 3, y + 4 + j, 1, 1, C.k); p.r(x + s * 2, y + 4, 1, 1, C.k); }
  p.r(x - 1, y, 3, 2, '#2a2430'); p.r(x - 2, y + 2, 5, 3, '#2a2430'); p.r(x - 1, y + 5, 3, 1, '#2a2430'); p.r(x - 1, y + 2, 1, 1, '#6a5a7a'); p.r(x, y + 3, 1, 1, C.r); p.r(x - 1, y + 1, 1, 1, C.r); p.r(x + 1, y + 1, 1, 1, C.r);
}

const WOOD = ['#a86e38', '#c8914f', '#7a4a22'];
function pot(p, x, y, big) {
  p.box(x, y - 6, 9, 6, '#c86b3c', '#e8905c', '#8f4522'); p.r(x - 1, y - 7, 11, 2, C.k); p.r(x, y - 7, 9, 1, '#e8905c');
  const leaf = big ? [[4, -17, 3], [0, -13, 2], [8, -13, 2], [2, -10, 2], [7, -9, 2], [4, -21, 2]] : [[4, -11, 2], [1, -9, 1], [7, -9, 1]];
  for (const [i, j, r] of leaf) { p.disc(x + i, y + j, r + 1, '#0f3a20'); p.disc(x + i, y + j, r, '#2f8a4a'); p.r(x + i - 1, y + j - 1, 2, 1, '#7ad07a'); }
}
// Los muebles ocupan 56 de ancho desde `x`, con la ventana encima a la derecha; `y` es el suelo.
const FURNITURE = [
  (p, x, y, t, lit) => { // escritorio con pantalla
    p.r(x + 4, y - 14, 34, 1, C.k); p.r(x + 4, y - 13, 34, 2, WOOD[1]); p.r(x + 4, y - 11, 34, 1, WOOD[2]); p.box(x + 5, y - 11, 9, 11, WOOD[0], WOOD[1], WOOD[2]); p.r(x + 8, y - 7, 3, 1, C.A); p.r(x + 34, y - 10, 2, 10, WOOD[2]);
    p.box(x + 14, y - 27, 17, 12, '#a5b5ab', C.w, C.S); p.r(x + 16, y - 25, 13, 8, '#04120a'); p.r(x + 21, y - 15, 3, 2, C.S);
    if (lit) for (let i = 0; i < 3; i++) p.r(x + 17 + i, y - 24 + i * 2 + 1, 3 + (i * 5 + wave(t)) % 7, 1, [C.n, C.c, C.A][i]);
    p.r(x + 17, y - 14, 10, 1, '#dfe8e2'); p.box(x + 34, y - 18, 4, 5, C.w); pot(p, x + 43, y);
  },
  (p, x, y) => { // sofá, lámpara de pie y cuadro
    p.box(x + 2, y - 17, 36, 12, '#a074d8', '#c8a4f4', '#6b46a0'); p.box(x, y - 13, 6, 12, '#8a5cc4', '#b48cec', '#5a3890'); p.box(x + 34, y - 13, 6, 12, '#8a5cc4', '#b48cec', '#5a3890'); p.box(x + 5, y - 9, 15, 7, '#b48cec', '#d8bcff', '#8a5cc4'); p.box(x + 19, y - 9, 16, 7, '#b48cec', '#d8bcff', '#8a5cc4');
    p.box(x + 8, y - 14, 8, 7, C.y, '#fff6c0', '#c8a030'); p.r(x + 3, y - 1, 2, 1, C.k); p.r(x + 35, y - 1, 2, 1, C.k); pot(p, x + 45, y, true);
  },
  (p, x, y, t) => { // rincón del gato: rascador y cojín
    p.box(x + 2, y - 3, 20, 3, WOOD[0], WOOD[1]); p.box(x + 6, y - 19, 5, 17, '#d8c49a', '#f0e2c0'); for (let j = 0; j < 5; j++) p.r(x + 7, y - 17 + j * 3, 3, 1, '#a88c5a'); p.box(x, y - 23, 20, 4, '#c43a4c', '#ff7484', '#8f1d2f'); p.r(x + 17, y - 19, 1, 5, C.S); p.disc(x + 17, y - 12, 1, C.y);
    p.box(x + 26, y - 5, 22, 5, '#c43a4c', '#ff7484', '#8f1d2f'); cat(p, x + 29, y - 4, 'sleep'); if (t % 4 < 2) p.t('Z', x + 44 + t % 4, y - 15 - t % 4 * 3, C.w);
  },
  (p, x, y) => { // librería
    p.box(x + 2, y - 27, 32, 27, '#7d5128', '#b07a42'); for (const j of [0, 1]) { const b = y - 14 + j * 12; p.r(x + 4, b - 10, 28, 10, '#2e1a0c'); for (let i = 0, k = x + 4; k < x + 30; i++) { const w = 2 + (i * 7 + j) % 2, h = 6 + (i * 5 + j * 3) % 4; p.r(k, b - h, w, h, [C.r, C.c, C.a, '#3f9b5c', C.p, C.s][(i + j * 2) % 6]); p.r(k, b - h + 1, w, 1, C.w); k += w + (i % 5 === 4 ? 2 : 0); } p.r(x + 3, b, 30, 2, '#b07a42'); }
    p.disc(x + 17, y - 33, 5, C.k); p.disc(x + 17, y - 33, 4, '#3d7ab8'); p.r(x + 14, y - 35, 3, 3, '#7ad07a'); p.r(x + 18, y - 33, 3, 2, '#7ad07a'); p.r(x + 15, y - 36, 2, 1, '#bfe6ff'); p.r(x + 14, y - 28, 7, 1, C.A); pot(p, x + 41, y);
  },
  (p, x, y, t) => { // cocina con cafetera
    p.r(x + 1, y - 17, 38, 1, C.k); p.r(x + 1, y - 16, 38, 2, '#eef4ec'); p.box(x + 2, y - 14, 18, 14, '#4a8a8a', '#6cb0b0', '#2f6060'); p.box(x + 19, y - 14, 19, 14, '#4a8a8a', '#6cb0b0', '#2f6060'); p.r(x + 16, y - 9, 1, 3, C.A); p.r(x + 22, y - 9, 1, 3, C.A);
    p.box(x + 5, y - 30, 13, 14, '#3a4450', '#7a8890'); p.r(x + 8, y - 25, 7, 5, C.k); p.r(x + 9, y - 27, 2, 1, C.r); p.r(x + 13, y - 27, 1, 1, C.n); p.r(x + 10, y - 21, 3, 2, C.w); for (const i of [0, 1]) p.r(x + 10 + i * 2 + wave(t * 2 + i), y - 24 - (t * 3 + i * 2) % 4, 1, 1, 'rgba(255,255,255,0.7)');
    for (const [i, c] of [[23, C.r], [28, C.y], [33, C.c]]) { p.box(x + i, y - 20, 4, 4, c); } pot(p, x + 44, y, true);
  },
  (p, x, y, t, lit) => { // taller: recreativa y guitarra
    p.box(x + 3, y - 30, 17, 30, '#6b46b8', '#a074ff', '#3a2570'); p.r(x + 5, y - 27, 13, 3, C.y); p.r(x + 6, y - 22, 11, 8, '#04120a'); if (lit) { p.r(x + 8 + wave(t * 2, 5), y - 16, 3, 1, C.n); p.r(x + 9, y - 20, 1, 1, C.r); p.r(x + 13, y - 20, 1, 1, C.r); } p.r(x + 3, y - 12, 17, 3, '#3a2570'); p.r(x + 6, y - 13, 1, 2, C.r); p.r(x + 11, y - 12, 1, 1, C.y); p.r(x + 14, y - 12, 1, 1, C.c);
    p.r(x + 31, y - 25, 2, 14, '#5f3b1c'); p.r(x + 30, y - 28, 4, 4, '#472a14'); p.disc(x + 32, y - 10, 3, C.k); p.disc(x + 32, y - 5, 4, C.k); p.disc(x + 32, y - 10, 2, '#e0803a'); p.disc(x + 32, y - 5, 3, '#e0803a'); p.disc(x + 32, y - 7, 1, '#3a1c0a'); p.r(x + 30, y - 11, 1, 1, '#ffb878'); p.box(x + 41, y - 13, 13, 13, '#2a323c', '#5b6c7c'); p.disc(x + 47, y - 6, 3, '#4a5866'); p.disc(x + 47, y - 6, 1, C.k); p.r(x + 43, y - 11, 2, 1, C.r);
  },
];

/** Ventana con cortinas. `glass`: el cielo de esa hora. */
function pane(p, x, y, lit, ph) {
  const [hi, lo] = SKY[ph]; p.box(x, y, 26, 19, '#c8914f', '#e8b878', '#7a4a22'); p.r(x + 2, y + 2, 22, 15, hi); p.r(x + 2, y + 10, 22, 7, lo); p.dots(x + 2, y + 8, 22, 2, lo);
  if (ph === 'night') for (const [i, j] of [[6, 4], [11, 7], [17, 4], [20, 9]]) p.r(x + i, y + j, 1, 1, C.w); else { p.r(x + 8, y + 6, 7, 2, '#ffffffb0'); p.r(x + 10, y + 5, 4, 1, '#ffffffb0'); }
  p.r(x + 12, y + 2, 2, 15, '#c8914f'); p.r(x + 2, y + 9, 22, 1, '#c8914f'); const [a, b] = lit ? ['#ffe08a', '#d8a657'] : ['#8a7a5c', '#665a42'];
  for (const [i, s] of [[1, 1], [20, -1]]) { p.r(x + i, y + 1, 5, 14, a); p.r(x + i + 1, y + 1, 1, 14, b); p.r(x + i + 3, y + 1, 1, 14, b); p.r(x + i + (s > 0 ? 0 : 1), y + 15, 4, 2, b); } p.r(x - 1, y, 28, 1, '#7a4a22'); p.r(x - 1, y + 18, 28, 2, '#e8b878'); p.r(x - 1, y + 20, 28, 1, C.k);
}

/** Semáforo de las pruebas de GitHub, colgado de la fachada. */
const RED = '#ff4057', LAMPS = { fail: RED, wait: '#ffe66d', pass: '#2bff6a' };
function semaphore(p, x, y, on, t) {
  p.r(x - 9, y + 3, 10, 3, C.k); p.r(x - 9, y + 4, 9, 1, '#93a39a'); p.box(x, y, 10, 22, '#26303a', '#4b5863', '#141a20');
  Object.entries(LAMPS).forEach(([id, col], i) => { const cx = x + 5, cy = y + 4 + i * 7, lit = id === on && !(id === 'wait' && wave(t * 1.5)); if (lit) p.r(cx - 4, cy - 3, 8, 7, col + '38'); p.r(cx - 2, cy - 2, 4, 5, lit ? col : '#10161c'); p.r(cx - 3, cy - 1, 6, 3, lit ? col : '#10161c'); if (lit) p.r(cx - 2, cy - 1, 1, 1, C.w); });
}

/** El trozo de calle que se ve a la derecha de cada planta. `up`: plantas que hay por debajo. */
function outside(p, r, B, W, up, { ph, t, season }) {
  const [hi, lo, far] = SKY[ph], snow = season === 'christmas' || season === 'winter', k = Math.min(1, up / 5), base = mix(lo, hi, k);
  p.r(B, 0, SIDE, H, base); p.dots(B, H - 2, SIDE, 2, mix(lo, hi, Math.max(0, k - 0.2)));
  if (ph === 'night') for (let i = 0; i < 6; i++) p.r(B + 4 + (i * 13 + up * 7) % 27, (i * 17 + up * 5) % H, 1, 1, i % 3 ? '#8a9ad0' : C.w);
  if (up > 1) { const x = B + ((t * 1.5 + up * 17) % (SIDE + 24)) - 14, y = 10 + up * 13 % 24, col = ph === 'night' ? '#26345e' : '#ffffffc0'; p.r(Math.max(B, x), y, Math.min(14, W - x, x + 14 - B), 3, col); if (x + 3 > B) p.r(x + 3, y - 2, Math.min(7, W - x - 3), 2, col); }
  if (up < 2) for (const [i, w, h] of [[8, 9, 30], [17, 8, 46], [25, 9, 22]]) { const y = up ? H + 20 - h * 1.6 : H - h; if (y < H) { p.r(B + i, y, w, H, far); for (let j = Math.max(0, y) + 3; j < H - 2; j += 5) for (let q = 2; q < w - 2; q += 3) p.r(B + i + q, j, 1, 2, (i + j + q) % 3 ? mix(far, C.y, 0.6) : mix(far, C.k, 0.3)); } }
  // Muro cortado, tubería, forjado y trampilla por donde salen las cajas
  p.r(B - 4, 0, 4, H, C.k); p.r(B - 3, 0, 2, H, r.main ? '#b8705a' : '#8a97a3'); for (let j = 2; j < H; j += 6) p.r(B - 3, j, 2, 1, r.main ? '#8a4a38' : '#66737f');
  p.r(B, 0, 1, H, '#5b6c62'); p.r(B + 1, 0, 1, H, '#93a39a'); p.r(B, 20, 3, 2, '#5b6c62'); p.r(B - 1, H - 5, 5, 5, C.k); p.r(B, H - 4, 3, 3, '#8a97a3');
  if (snow) { p.r(B - 1, H - 7, 6, 2, C.w); p.r(B + 4, H - 5, 1, 1, C.w); }
}
/** Escotilla de carga: `open` de 0 a 1. */
function hatch(p, B, open) {
  const y = H - 21; p.r(B - 5, y, 6, 16, C.k);
  if (open < 0.5) { p.r(B - 4, y + 1, 4, 14, '#d8a030'); for (let i = 0; i < 14; i += 4) p.r(B - 4, y + 1 + i, 4, 2, '#26303a'); return; }
  p.r(B - 4, y + 1, 4, 14, '#0b0f14'); p.r(B, H - 6, 8, 2, C.k); p.r(B, H - 6, 7, 1, '#d8a030'); // la puerta, abatida, hace de rampa
}

/** Hueco del ascensor con la cabina a `lift` píxeles de su sitio en esta planta. */
function elevator(p, lift, open, t, rider, season) {
  p.r(LIFT - 1, 0, SHAFT + 2, H, C.k); p.r(LIFT, 0, SHAFT, H, '#10161e'); for (const x of [LIFT + 2, LIFT + SHAFT - 3]) p.r(x, 0, 1, H, '#4b5863'); for (let j = 3; j < H; j += 8) { p.r(LIFT + 1, j, 3, 1, '#33404c'); p.r(LIFT + SHAFT - 4, j, 3, 1, '#33404c'); }
  if (lift === undefined || Math.abs(lift) >= H) { p.r(LIFT + 11, 0, 1, H, '#5b6c62'); p.r(LIFT + 13, 0, 1, H, '#3a4650'); return; }
  const y = Math.round(lift) + 5, x = LIFT + 2; p.c.save(); p.c.beginPath(); p.c.rect(LIFT, 0, SHAFT, H); p.c.clip();
  p.r(LIFT + 11, 0, 1, Math.max(0, y), '#93a39a'); p.r(LIFT + 13, 0, 1, Math.max(0, y), '#5b6c62');
  p.box(x, y, 21, H - 9, '#93a39a', '#dfe8e2', '#5b6c62'); p.r(x + 6, y - 2, 9, 3, C.k); p.r(x + 7, y - 1, 7, 1, C.A); p.r(x + 2, y + 5, 17, H - 17, '#ffe9a0'); p.r(x + 2, y + 5, 17, 2, '#fffbe0'); p.r(x + 2, y + H - 14, 17, 2, '#a5762f'); p.r(x + 3, y + 22, 15, 1, '#d8b060');
  if (rider) figure(p, x + 3, y + H - 12, { t, season });
  const w = Math.round(8 * (1 - open)); if (w) for (const i of [x + 2, x + 19 - w]) { p.r(i, y + 5, w, H - 17, rider ? '#b4d8e868' : '#a8c4cc'); p.r(i + (i === x + 2 ? w - 1 : 0), y + 5, 1, H - 17, '#5b6c62'); if (w > 4) p.r(i + 2, y + 8, 1, 12, '#ffffff90'); }
  p.r(x + 7, y + 2, 7, 1, C.k); p.r(x + 8 + wave(t * 3, 5), y + 2, 1, 1, C.n); p.c.restore();
}

/** Suelo de una planta. */
function slab(p, B, main) {
  const y = FLOOR; p.r(LIFT + SHAFT + 1, y - 2, B - LIFT - SHAFT - 5, 2, main ? '#6e3a2c' : '#00000038');
  if (main) for (let i = 0; i < B; i += 6) { p.r(i, y, 6, 2, i % 12 ? '#e8e4d8' : '#4a5a68'); } else { p.r(0, y, B - 4, 1, '#e0b070'); p.r(0, y + 1, B - 4, 1, '#b07a42'); for (let i = 12; i < B - 4; i += 22) p.r(i, y, 1, 2, '#7a4a22'); }
  p.r(0, y + 2, B - 4, 3, C.k); p.r(0, y + 3, B - 4, 1, '#4b5863'); for (let i = 6; i < B - 6; i += 16) p.r(i, y + 3, 2, 1, '#93a39a');
}

/**
 * Una planta. `r`: la rama. `v`: { t, ph, season, up, lift, open, rider, walk, hop, hatch, ci, old, max }.
 * `walk`: dónde va el muñeco al salir del ascensor (sin él, no está). `hop`: las cajas se preparan para salir.
 */
export function floor(p, W, r, v) {
  const B = W - SIDE, x0 = LIFT + SHAFT + 1, room = B - 4 - x0, { t, ph } = v, lit = v.walk !== undefined, y = FLOOR;
  if (!r.local) { // solo está en la nube: andamio y plano por construir
    p.r(x0, 0, room, H, '#122136'); for (let i = 0; i < room; i += 8) p.r(x0 + i, 0, 1, H, '#1b3350'); for (let j = 4; j < H; j += 8) p.r(x0, j, room, 1, '#1b3350');
    for (let i = 0; i < room; i += 6) { p.r(x0 + i, 2, 3, 1, '#66ccff80'); p.r(x0 + i, y - 1, 3, 1, '#66ccff80'); }
    for (const i of [room - 104, room - 62, room - 8]) { p.r(x0 + i, 0, 3, H - 5, C.k); p.r(x0 + i + 1, 0, 1, H - 5, '#d8a030'); } p.r(x0 + room - 104, 25, 98, 4, C.k); p.r(x0 + room - 103, 26, 96, 2, '#b07a42'); for (let i = 0; i < 38; i++) p.r(x0 + room - 100 + i, 24 - i * 0.55, 1, 1, '#d8a030');
    const cx = B - 38, cy = 12 + Math.round(Math.sin(t * 1.2)); for (const [i, j, q] of [[-9, 2, 4], [0, -2, 6], [9, 1, 5]]) p.disc(cx + i, cy + j, q + 1, C.k); p.r(cx - 14, cy + 3, 29, 5, C.k); for (const [i, j, q] of [[-9, 2, 4], [0, -2, 6], [9, 1, 5]]) p.disc(cx + i, cy + j, q, '#dff2ff'); p.r(cx - 13, cy + 3, 27, 4, '#dff2ff'); p.r(cx - 13, cy + 6, 27, 1, '#9cc8e4');
    const d = cy + 10 + wave(t * 2, 3); p.r(cx, d, 2, 5, C.c); p.r(cx - 2, d + 4, 6, 1, C.c); p.r(cx - 1, d + 5, 4, 1, C.c); p.r(cx, d + 6, 2, 1, C.c); slab(p, B);
    p.box(x0 + room - 92, y - 9, 13, 9, '#d8a657', '#f0c674', '#7a4a22'); p.r(x0 + room - 90, y - 11, 9, 2, '#c86b3c'); p.r(x0 + room - 52, y - 10, 1, 10, '#ff8a2a'); for (const j of [0, 1, 2]) p.r(x0 + room - 53 - j, y - 7 + j * 3, 3 + j * 2, 2, j % 2 ? C.w : '#ff8a2a');
  } else {
    const tone = r.main ? '#b0703c' : pick(r.name, WALLS, 7), wall = v.old ? mix(tone, '#6a6a60', 0.55) : tone, bg = mix(wall, '#0a1218', lit ? 0.12 : 0.52), hi = mix(bg, '#ffffff', 0.09), lo = mix(bg, '#000000', 0.16);
    p.r(x0, 0, room, H, bg); const style = pick(r.name, [0, 1, 2], 5);
    if (r.main) for (let i = 0; i < room; i += 18) { p.r(x0 + i, 4, 1, y - 4, lo); p.r(x0 + i + 1, 4, 1, y - 4, hi); } else if (style === 0) for (let i = 4; i < room; i += 10) p.r(x0 + i, 3, 4, y - 17, hi); else if (style === 1) for (let j = 6; j < y - 14; j += 7) for (let i = j % 2 ? 4 : 9; i < room; i += 10) { p.r(x0 + i, j, 1, 1, hi); p.r(x0 + i - 1, j + 1, 3, 1, hi); p.r(x0 + i, j + 2, 1, 1, hi); } else for (let j = 3, n = 0; j < y - 14; j += 5, n++) { p.r(x0, j, room, 1, lo); for (let i = n % 2 ? 6 : 0; i < room; i += 12) p.r(x0 + i, j, 1, 5, lo); }
    p.r(x0, 0, room, 2, lo); p.r(x0, 2, room, 1, hi); p.r(x0, y - 14, room, 14, mix(bg, '#3a2010', 0.35)); p.r(x0, y - 14, room, 1, mix(bg, '#ffdca0', 0.4)); for (let i = 7; i < room; i += 14) p.r(x0 + i, y - 12, 1, 10, lo);
    const zone = B - 68;
    if (r.main) { // el portal: puertas de cristal, mostrador y toldo
      const dx = B - 38, on = lit ? '#bfe6ff' : '#5a8aa8'; p.box(dx, 7, 31, y - 7, '#7a4a22', '#e0b070'); for (const i of [2, 16]) { p.r(dx + i, 11, 13, y - 11, on); p.r(dx + i + 2, 13, 2, 12, '#ffffff80'); p.r(dx + i + 5, 13, 1, 8, '#ffffff60'); } p.r(dx + 13, 27, 1, 6, C.A); p.r(dx + 17, 27, 1, 6, C.A); p.r(dx + 9, 8, 13, 2, C.y);
      for (let i = 0; i < 40; i++) { const c = (i >> 2) % 2 ? '#f4fff2' : '#e23a4e'; p.r(dx - 4 + i, 3 + (i % 4 === 0 ? 0 : 0), 1, 7 + ((i + 1) % 4 < 2 ? 1 : 0), c); } p.r(dx - 5, 2, 42, 1, C.k); p.r(dx - 4, 9, 40, 1, '#00000030');
      p.box(zone - 14, y - 15, 34, 15, '#8a5a2b', '#e0b070', '#5f3b1c'); p.r(zone - 15, y - 16, 36, 2, C.k); p.r(zone - 14, y - 16, 34, 1, '#ffdca0'); p.r(zone, y - 11, 6, 2, C.y); p.r(zone + 1, y - 9, 4, 2, C.y); p.r(zone + 2, y - 7, 2, 2, C.y); p.box(zone - 10, y - 21, 5, 5, C.A, C.y); p.r(zone - 8, y - 22, 1, 1, C.y); p.box(zone + 9, y - 24, 9, 8, '#26303a', '#5b6c7c'); p.r(zone + 11, y - 22, 5, 4, C.n + '90');
    } else {
      pane(p, B - 34, 4, lit, ph); pick(r.name, FURNITURE, 3)(p, zone, y, t, lit);
      if (r.done) { // obra terminada: banderines, y la copa en su pedestal
        for (let i = 0; i < room; i += 3) { const j = 3 + Math.round(Math.sin(i / 26 * Math.PI) ** 2 * 3); p.r(x0 + i, j, 3, 1, '#f4fff290'); if (i % 9 === 0) { p.r(x0 + i, j + 1, 5, 2, [C.r, C.y, C.c, C.n][i / 9 % 4]); p.r(x0 + i + 1, j + 3, 3, 1, [C.r, C.y, C.c, C.n][i / 9 % 4]); p.r(x0 + i + 2, j + 4, 1, 1, [C.r, C.y, C.c, C.n][i / 9 % 4]); } }
        const cx = zone - 32; p.box(cx, y - 9, 15, 9, '#dfe8e2', C.w, C.s); p.r(cx + 3, y - 6, 9, 3, C.A); p.box(cx + 5, y - 13, 5, 5, C.a); p.r(cx + 6, y - 15, 3, 3, C.a); p.r(cx + 2, y - 25, 11, 7, C.k); p.r(cx + 3, y - 18, 9, 3, C.k); p.r(cx, y - 24, 2, 5, C.a); p.r(cx + 13, y - 24, 2, 5, C.a); p.r(cx + 3, y - 24, 9, 6, '#ffc233'); p.r(cx + 4, y - 18, 7, 2, '#ffc233'); p.r(cx + 4, y - 23, 2, 4, '#fff0b0'); p.r(cx + 10, y - 24, 2, 7, C.a);
        const s = t % 2.4; if (s < 0.5) for (const [i, j] of [[0, -2], [0, 2], [-2, 0], [2, 0], [0, 0], [0, -1], [0, 1], [-1, 0], [1, 0]]) p.r(cx + 11 + i, y - 23 + j, 1, 1, C.w);
      }
    }
    if (lit) { const lx = x0 + Math.round(room * 0.42); p.r(lx, 0, 1, 3, C.k); p.r(lx - 4, 3, 9, 1, C.k); p.r(lx - 5, 4, 11, 2, '#ffe66d'); for (let j = 0; j < y - 6; j += 1) p.r(lx - 6 - j * 0.7, 6 + j, 13 + j * 1.4, 1, 'rgba(255, 235, 150, 0.07)'); }
    slab(p, B, r.main);
    if (v.old) { // nadie pasa por aquí hace tiempo: telarañas, araña y polvo
      cobweb(p, B - 5, 0, 32, -1, t); cobweb(p, x0, 0, 20, 1, t); spider(p, zone - 7, 0, 15 + Math.sin(t * 0.6) * 9); for (let i = 0; i < 5; i++) p.r(x0 + (i * 37 + t * 2) % (room - 4), 12 + (i * 11 + t * (1 + i % 2)) % 32, 1, 1, '#ffffff50'); for (let i = 0; i < room - 6; i += 3) if (i * 7 % 5 < 3) p.r(x0 + i, y - 1, 2, 1, '#cfc8b440');
    }
  }
  p.r(0, 0, LIFT, H, '#4b5863'); p.r(0, 0, 1, H, C.k); p.r(1, 0, 1, H, '#8a97a3'); outside(p, r, B, W, v.up, v); hatch(p, B, v.hatch ?? 0); if (v.ci) semaphore(p, B + 13, 5, v.ci, t);
  elevator(p, v.lift, v.open, t, v.rider, v.season);
  const mine = Math.min(r.ahead, v.max), all = Math.min(mine + r.behind, v.max);
  for (let i = 0; i < all; i++) { const jump = v.hop && i < mine ? Math.round(Math.abs(Math.sin(t * 9 + i * 0.9)) * 4) : 0; p.r(x0 + 21 + i * (BOX + 2), y - 1, BOX, 1, '#00000050'); parcel(p, x0 + 21 + i * (BOX + 2), y - jump, i >= mine, v.hop && i < mine && !jump ? 1 : 0); }
  if (lit) { const moving = v.walk < 1; p.r(x0 + 2, y - 1, 12, 1, '#00000050'); figure(p, x0 - 14 + Math.round(16 * v.walk), y, { t, season: v.season, step: moving ? wave(t * 9, 4) : undefined }); }
}

export const ROOF = 24;
/** La azotea: depósito, antena y la grúa que construye las plantas nuevas. */
export function roof(p, W, { ph, season, t }) {
  const B = W - SIDE, [hi, lo] = SKY[ph], snow = season === 'christmas' || season === 'winter', y = ROOF - 6; p.r(0, 0, W, ROOF, mix(hi, '#000000', 0.12)); p.dots(0, ROOF - 9, W, 2, mix(hi, lo, 0.35));
  if (ph === 'night') { for (let i = 0; i < 26; i++) p.r((i * 47) % W, (i * 11) % 15, 1, 1, i % 4 ? '#7a88c0' : C.w); p.disc(60, 8, 4, '#f4f2dc'); p.disc(62, 7, 3, mix(hi, '#000000', 0.12)); } else for (const [i, j, w] of [[46, 5, 16], [118, 9, 12]]) { const x = (i + t * 1.2) % (W + 20) - 18; p.r(x, j, w, 3, '#ffffffb0'); p.r(x + 4, j - 2, w - 8, 2, '#ffffffb0'); }
  p.r(0, y, B, 6, C.k); p.r(0, y + 1, B - 1, 2, '#c8d2cc'); p.r(0, y + 3, B - 1, 3, '#7f8d95'); for (let i = 5; i < B; i += 12) p.r(i, y + 4, 1, 2, '#5b6873'); if (snow) { p.r(0, y - 1, B, 2, C.w); for (let i = 3; i < B; i += 9) p.r(i, y + 1, 3, 1, C.w); }
  p.box(LIFT, y - 9, SHAFT, 9, '#8a97a3', '#c8d2cc', '#5b6873'); p.r(LIFT + 9, y - 6, 7, 6, '#4b5863'); if (snow) p.r(LIFT, y - 10, SHAFT, 2, C.w); // caseta del ascensor
  p.r(84, y - 14, 1, 14, C.S); p.r(80, y - 12, 9, 1, C.S); p.r(82, y - 9, 5, 1, C.S); p.r(84, y - 15, 1, 1, wave(t) ? C.r : C.R);
  p.r(98, y - 2, 2, 2, C.k); p.r(108, y - 2, 2, 2, C.k); p.box(96, y - 13, 16, 11, '#a86e38', '#d8a060', '#6e4620'); for (const i of [100, 104, 108]) p.r(i, y - 12, 1, 9, '#7a4a22'); p.r(97, y - 6, 14, 1, C.S); p.r(98, y - 14, 12, 1, C.k); if (snow) p.r(97, y - 15, 14, 2, C.w);
  const m = B - 40, a = '#f0b429', sway = Math.round(Math.sin(t * 0.8) * 2); // grúa
  p.r(m, 0, 5, y, C.k); for (let j = 0; j < y; j += 4) { p.r(m + 1, j, 3, 1, a); p.r(m + 1 + j / 4 % 2 * 2, j + 1, 1, 3, a); } p.r(m - 16, 1, B - m + 28, 4, C.k); p.r(m - 15, 2, B - m + 26, 1, a); for (let i = m - 14; i < B + 10; i += 4) p.r(i, 3, 2, 1, a); p.box(m - 16, 2, 9, 7, '#7f8d95', '#c8d2cc'); p.box(m + 4, 5, 7, 7, a, '#ffe08a'); p.r(m + 6, 7, 4, 3, '#bfe6ff');
  p.r(B + 6, 4, 1, 11, '#c8d2cc'); p.r(B + 4 + sway, 15, 5, 2, C.k); p.r(B + 6 + sway, 17, 1, 3, a); p.r(B + 4 + sway, 19, 3, 1, a);
}

/** La calle, a pie de edificio. El camión lo pinta quien la use. */
export function street(p, W, { ph, season, t }) {
  const B = W - SIDE, [hi, lo, far] = SKY[ph], night = ph === 'night' || ph === 'dusk', snow = season === 'christmas' || season === 'winter';
  p.r(0, 0, W, ROAD, lo); for (const [i, h] of [[8, 14], [18, 20], [27, 10]]) p.r(B + i, 26 - h, 9, h, far);
  p.r(0, 0, B, 28, C.k); p.r(0, 1, B - 1, 26, '#8a4a38'); for (let j = 1, n = 0; j < 27; j += 4, n++) { p.r(0, j + 3, B - 1, 1, '#66332a'); for (let i = n % 2 ? 5 : 0; i < B - 1; i += 10) p.r(i, j, 1, 3, '#66332a'); } p.r(0, 0, B + 2, 3, C.k); p.r(0, 1, B + 1, 1, '#c8d2cc');
  for (let x = 14; x < B - 34; x += 46) { p.box(x, 8, 24, 12, '#c8d2cc', C.w); p.r(x + 2, 10, 20, 8, night ? '#ffd86a' : '#26404e'); if (night) p.r(x + 5, 13, 4, 5, '#b8782a'); for (let i = 5; i < 21; i += 5) p.r(x + i, 9, 1, 10, '#5b6c62'); }
  // Acera, bordillo y calzada
  p.r(0, 26, W, 8, snow ? '#e6eff6' : '#a9b3b8'); p.r(0, 26, W, 1, snow ? '#ffffff' : '#c8d2d6'); for (let i = 8; i < W; i += 18) p.r(i, 27, 1, 6, snow ? '#cfdde8' : '#8a979d'); p.r(0, 33, W, 2, '#6a7880'); p.r(0, 33, W, 1, '#dfe8e2'); p.r(0, 35, W, ROAD, '#333e49'); p.r(0, 35, W, 1, '#222b34');
  for (let i = 0; i < W; i += 7) { p.r(i, 38 + i * 5 % 11, 2, 1, '#3d4954'); p.r(i + 3, 37 + i * 3 % 12, 1, 1, '#29323b'); } for (let i = 6; i < W; i += 24) p.r(i, 47, 13, 1, '#ffe66d'); p.r(60, 41, 12, 3, '#222b34'); p.r(61, 41, 10, 1, '#4b5863');
  // Farola, boca de riego y buzón
  const lx = 98; p.r(lx, 3, 2, 26, C.k); p.r(lx - 1, 27, 4, 2, C.k); p.r(lx - 4, 2, 10, 2, C.k); p.r(lx - 3, 4, 8, 2, night ? '#fff0b0' : '#c8d2cc'); if (night) for (let j = 0; j < 22; j++) p.r(lx - 4 - j * 0.6, 6 + j, 10 + j * 1.2, 1, 'rgba(255, 230, 140, 0.08)');
  p.box(35, 19, 11, 11, '#d8a030', C.y, '#8f6a1c'); p.r(37, 22, 7, 1, C.k); p.r(39, 30, 3, 2, C.k); p.r(66, 23, 5, 8, C.k); p.r(67, 24, 3, 6, C.r); p.r(65, 26, 7, 1, C.r); if (snow) { p.r(35, 18, 11, 2, C.w); p.r(66, 22, 5, 1, C.w); p.r(lx - 4, 1, 10, 1, C.w); }
  if (snow) for (let i = 0; i < 14; i++) p.r((i * 29 + Math.sin(t + i) * 3 + W) % W, (i * 13 + t * (5 + i % 3)) % 34, 1, 1, C.w);
}
