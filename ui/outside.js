// Lo que rodea la habitación: cielo, ciudad lejana, casas, jardín y calle. Se ve también por el hueco de la ventana.
// Escala: la misma de dentro, 16 píxeles por metro. Un piso son 44, una puerta 30 y un coche 60 de largo.
import { C, rng, wave } from './kit.js';
import { H, layer, sx, sy, W } from './iso.js';
import { fir, pumpkin, SEASONS } from './season.js';

/** Momento del día según el reloj del ordenador. */
export const phase = h => (h < 6 || h >= 21 ? 'night' : h < 9 ? 'dawn' : h < 18 ? 'day' : 'dusk');
const SKY = {
  day: ['#4f9fd8', '#6db4e2', '#92cbec', '#bfe2f2'], dawn: ['#5a5a94', '#a8709a', '#e39a86', '#f6c794'],
  dusk: ['#2f2a5c', '#7a3f74', '#c8606a', '#ee9a5e'], night: ['#080d1e', '#0c1430', '#131e42', '#1c2b55'],
};
// La calle se pinta de día y luego se tiñe: los volúmenes son los mismos a cualquier hora.
const TINT = { day: '#ffffff', dawn: '#d9a9b4', dusk: '#a8708c', night: '#36447a' };
const dark = ph => ph === 'night' || ph === 'dusk';
const Z = -4; // el suelo de la calle queda un escalón por debajo del de la habitación
const FAR = -110; // hasta dónde llega el suelo; más allá, la ciudad en la bruma

// Suelo y copa de los árboles en cada época. Sin copa: ramas peladas.
const LOOK = {
  winter: { grass: ['#8fa888', '#a4baa0', '#7c9676'], path: '#b4b8b4' },
  spring: { grass: ['#74b45c', '#8cc872', '#5f9e4c'], path: '#bdb8a8', leaf: ['#c8648e', '#f0a0c0', '#ffd4e4'], dots: ['#ffffff', '#ffe66d', '#f0a0c0'] },
  summer: { grass: ['#86ac50', '#9cbc62', '#749a44'], path: '#c8bfa4', leaf: ['#2f6b3a', '#478c4c', '#6cb062'], dots: ['#ffe66d'] },
  autumn: { grass: ['#92964c', '#a6a85c', '#7e823e'], path: '#b9b09c', leaf: ['#a8481c', '#d8742a', '#f0a840'], dots: ['#d8742a', '#a8481c', '#f0a840'] },
  halloween: { grass: ['#6c7a48', '#7e8a56', '#5a683c'], path: '#a8a294', leaf: ['#8a3c14', '#c8641c', '#e89030'], dots: ['#c8641c', '#8a3c14'] },
  christmas: { grass: ['#e6eff6', '#ffffff', '#cfdde8'], path: '#d3dbe2', snow: true },
};

const memo = fn => { const seen = {}; return (...k) => seen[k] ??= fn(...k); };
const mix = (a, b, k) => { const n = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), [x, y] = [n(a), n(b)]; return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); };

export const sky = memo(ph => layer(p => {
  SKY[ph].forEach((c, i) => { p.r(0, i * 11, W, H, c); if (i) { p.dots(0, i * 11 - 2, W, 2, c); p.dots(0, i * 11 - 5, W, 2, c, 4); } });
  const R = rng(5);
  if (ph === 'night') { for (let i = 0; i < 80; i++) p.r(R() * W, R() * 40, 1, 1, R() > 0.7 ? C.w : '#5a6a9a'); p.disc(190, 11, 7, '#e8ecd8'); p.disc(193, 9, 6, SKY.night[0]); }
  else { p.disc(190, 12, 8, ph === 'day' ? '#d8ecc8' : '#f8b878'); p.disc(190, 12, 6, '#fff0b0'); }
  // Dos filas de bloques lejanos: cuanto más lejos, más se parecen al cielo
  for (const [k, base, min, max] of [[0.75, 46, 14, 32], [0.5, 50, 8, 24]]) {
    const col = mix(SKY[ph][3], ph === 'night' ? '#0a1024' : '#4a5a78', 1 - k);
    for (let x = -3; x < W;) { const w = 7 + Math.floor(R() * 10), h = min + Math.floor(R() * (max - min)), y = base - h; p.r(x, y, w, H, col); p.r(x + w - 3, y, 3, H, mix(col, '#101830', 0.14)); if (R() < 0.3) p.r(x + 2, y - 4, 1, 4, col); for (let j = y + 3; j < base; j += 4) for (let i = x + 1; i < x + w - 4; i += 3) if (R() < 0.4) p.r(i, j, 1, 1, dark(ph) ? '#d8a657' : mix(col, '#ffffff', 0.25)); x += w; }
  }
}));

const CREAM = ['#eadcb4', '#cdbd92'], ROSE = ['#dca486', '#b67e66'], BLUE = ['#b4ccd4', '#8ca8b4'], BRICK = ['#b8674c', '#944c38'];
// [x, y, ancho, fondo, [cara derecha, cara izquierda], tejado, contraventanas, puerta en la cara derecha, puerta en la izquierda, ventanas derecha, ventanas izquierda]
const HOUSES = [
  [-82, -34, 56, 42, CREAM, '#c4623e', '#4a86c8', null, 32, [3, 25], []],
  [-84, 20, 58, 44, ROSE, '#a8503a', '#3f8a5c', null, 34, [3, 25], [8]],
  [-18, -84, 52, 58, BLUE, '#5c6e80', '#c86b3c', 8, null, [], [6, 30]],
  [48, -86, 56, 60, BRICK, '#6e4a3c', '#e8ece4', 8, null, [35], [6, 34]],
];
const HIGH = 42, CHIMNEYS = HOUSES.map(([x, y, w, d]) => [x + w / 2 - 14, y + d / 2 - 4, Z + HIGH + 24]);

/** Una cara de la casa como si fuera plana: u avanza por la pared, z sube. */
const wall = (p, [x, y, w, d], side) => (side === 'right' ? (u, z, a, h, c) => p.right(x + w, y + u, Z + z, a, h, c) : (u, z, a, h, c) => p.left(x + u, y + d, Z + z, a, h, c));
function house(p, b, s) {
  const [x, y, w, d, [r, l], tile, shut, doorR, doorL, winR, winL] = b, snow = LOOK[s].snow;
  p.cube(x, y, Z, w, d, HIGH, [r, l, r]);
  for (const [side, door, wins, base, len] of [['right', doorR, winR, r, d], ['left', doorL, winL, l, w]]) {
    const f = wall(p, b, side); f(0, 0, len, 4, mix(base, '#3a3028', 0.45)); f(0, HIGH - 5, len, 5, mix(base, '#3a3028', 0.35));
    for (const u of wins) {
      f(u - 4, 13, 4, 18, shut); f(u + 14, 13, 4, 18, shut); for (let z = 15; z < 30; z += 3) { f(u - 3, z, 2, 1, mix(shut, '#101820', 0.3)); f(u + 15, z, 2, 1, mix(shut, '#101820', 0.3)); }
      f(u, 13, 14, 18, '#f4f0e4'); f(u + 1, 14, 12, 16, '#2c4058'); f(u + 2, 24, 3, 5, '#7fa8c0'); f(u + 5, 21, 2, 4, '#7fa8c0'); f(u + 6, 14, 1, 16, '#f4f0e4'); f(u + 1, 22, 12, 1, '#f4f0e4'); f(u - 1, 11, 16, 2, snow ? C.w : '#d8d0bc');
      if (s === 'spring' || s === 'summer') { f(u, 8, 14, 3, '#8a4a2c'); for (let i = 0; i < 14; i += 2) f(u + i, 11, 2, 2 + i % 3, [C.r, '#4f9a48', '#f0a0c0', C.y][i / 2 % 4]); }
    }
    if (door != null) {
      f(door - 2, 0, 18, 33, '#f4f0e4'); f(door, 1, 14, 30, '#7a4a22'); f(door + 2, 17, 10, 11, '#5f3b1c'); f(door + 2, 4, 10, 10, '#5f3b1c'); f(door + 11, 15, 2, 2, C.A);
      if (s === 'christmas') { f(door + 3, 18, 8, 8, '#2f7a45'); f(door + 5, 20, 4, 4, '#5f3b1c'); f(door + 6, 17, 2, 2, C.r); }
    }
  }
  // Tejado a cuatro aguas, por hiladas de tejas
  const cap = snow ? ['#ffffff', '#c9d8e6', '#dfeaf4'] : [mix(tile, '#ffffff', 0.16), mix(tile, '#201018', 0.28), tile];
  for (let k = 0; k * 6 < Math.min(w, d); k++) p.cube(x - 3 + k * 3, y - 3 + k * 3, Z + HIGH + k * 2, w + 6 - k * 6, d + 6 - k * 6, 2, k ? (k % 2 ? cap : cap.map(c => mix(c, '#201018', 0.07))) : [cap[0], mix(tile, '#201018', 0.4), mix(tile, '#201018', 0.15)]);
  const [cx, cy, cz] = CHIMNEYS[HOUSES.indexOf(b)]; p.cube(cx, cy, cz - 14, 7, 7, 12, ['#c07a60', '#8a4a38', '#a85c46']); p.cube(cx - 1, cy - 1, cz - 2, 9, 9, 2, snow ? ['#ffffff', '#c9d8e6', '#dfeaf4'] : ['#3a2a28', '#6e4a3c', '#8a5a4a']);
}
/** Ventanas con luz y adornos que brillan de noche. */
function glow(p, b, s) {
  const [, , w, d, , , , , , winR, winL] = b, { string, flags } = SEASONS[s];
  for (const [side, wins, len] of [['right', winR, d], ['left', winL, w]]) {
    const f = wall(p, b, side);
    wins.forEach((u, i) => { if ((u + i) % 3 !== 1) { f(u + 1, 14, 12, 16, '#ffd070'); f(u + 6, 14, 1, 16, '#c89040'); f(u + 1, 22, 12, 1, '#c89040'); } });
    if (string && !flags) for (let i = 0; i < len; i += 5) f(i, HIGH - 4 - (i % 10 ? 1 : 0), 2, 2, string[i / 5 % string.length]);
  }
}

function tree(p, x, y, s, k = 1) {
  const cx = sx(x, y), cy = sy(x, y, Z), { leaf, snow } = LOOK[s], n = v => Math.round(v * k);
  p.disc(cx, cy, n(8), 'rgba(20, 40, 30, 0.22)'); if (snow) return fir(p, cx, cy + 1, n(62), true);
  p.r(cx - n(2), cy - n(30), n(5), n(30), '#6b4526'); p.r(cx + n(1), cy - n(30), n(2), n(30), '#4a2f18');
  if (!leaf) { for (const [dx, dy, len] of [[-1, -26, 14], [1, -30, 16], [-1, -36, 9], [1, -40, 8]]) for (let i = 0; i < len; i++) p.r(cx + n(dx * i * 0.8), cy + n(dy - i), 2, 2, '#5a3a20'); p.r(cx - 1, cy - n(50), 2, n(24), '#5a3a20'); return; }
  for (const [dx, dy, r, c] of [[0, -40, 17, 0], [-12, -32, 11, 0], [12, -33, 11, 0], [-3, -46, 13, 1], [-12, -35, 8, 1], [8, -38, 8, 1], [-6, -50, 6, 2], [-14, -38, 4, 2], [5, -43, 4, 2]]) p.disc(cx + n(dx), cy + n(dy), n(r), leaf[c]);
}
function bush(p, x, y, s) {
  const cx = sx(x, y), cy = sy(x, y, Z), { leaf, snow } = LOOK[s], [a, b] = snow ? ['#5a8a6a', '#ffffff'] : s === 'spring' || !leaf ? ['#3a7a42', '#549a54'] : leaf;
  p.disc(cx - 5, cy - 4, 5, a); p.disc(cx + 5, cy - 4, 5, a); p.disc(cx, cy - 7, 6, a); p.disc(cx - 1, cy - 9, 4, b); p.disc(cx - 6, cy - 6, 2, b); p.disc(cx + 5, cy - 6, 2, b);
  if (s === 'spring' || s === 'summer') for (const [i, j] of [[-6, -5], [-1, -11], [4, -7], [1, -5]]) p.r(cx + i, cy + j, 2, 2, i > 0 ? C.r : C.y);
}
const POST = [128, -4], YARD = [-18, 104];
const PUMPKINS = [[-15, 104, 8], [-20, 113, 5], [125, 74, 6], [126, 24, 5], [54, 113, 6], [113, -34, 7]];
/** De noche, la calabaza brilla por dentro. */
const pumpkinGlow = (p, x, y, r) => { pumpkin(p, x, y, r); p.disc(x, y - r, r + 4, 'rgba(255, 150, 40, 0.16)'); };

/** Lo que cada época deja en el jardín y la acera. */
function garden(p, s) {
  const x = sx(...YARD), y = sy(...YARD, Z);
  if (s === 'christmas') { // muñeco de nieve, a la altura del personaje
    p.disc(x, y, 8, 'rgba(60, 90, 120, 0.25)'); p.disc(x, y - 6, 8, '#cfdde8'); p.disc(x - 1, y - 7, 7, C.w); p.disc(x, y - 17, 6, '#cfdde8'); p.disc(x - 1, y - 18, 5, C.w); p.disc(x, y - 26, 4, C.w);
    p.r(x - 5, y - 31, 11, 1, C.k); p.r(x - 3, y - 36, 7, 5, C.k); p.r(x - 3, y - 32, 7, 1, C.r); p.r(x - 1, y - 27, 1, 1, C.k); p.r(x + 3, y - 27, 1, 1, C.k); p.r(x + 1, y - 26, 4, 1, '#f08a2c'); p.r(x - 4, y - 22, 9, 2, C.r); p.r(x + 3, y - 21, 2, 6, C.r); p.r(x, y - 17, 1, 1, C.k); p.r(x, y - 14, 1, 1, C.k); p.r(x - 13, y - 20, 8, 1, C.b); p.r(x + 6, y - 19, 7, 1, C.b);
  } else if (s === 'halloween') {
    for (const [gx, gy] of [[-34, 98], [-22, 88]]) { p.cube(gx, gy, Z, 4, 11, 14, ['#a4aca8', '#6a726e', '#8a928e']); p.right(gx + 4, gy + 4, Z + 4, 2, 7, '#5a625e'); p.right(gx + 4, gy + 2, Z + 7, 6, 2, '#5a625e'); }
    for (const [a, b, r] of PUMPKINS) pumpkin(p, sx(a, b), sy(a, b, Z), r);
  } else if (s === 'summer') { // piscina hinchable y sombrilla
    p.r(x - 14, y - 46, 2, 44, '#e8ece4'); for (let i = 0; i < 9; i++) for (let j = -3 - i * 2; j <= 3 + i * 2; j++) p.r(x - 13 + j, y - 48 + i, 1, 1, Math.floor((j + 30) / (2 + i * 0.7)) % 2 ? C.r : C.w);
    for (const [r, c, dy] of [[13, '#2f86b8', 0], [13, '#ff8a5a', -3], [11, '#66ccff', -3]]) for (let j = -r; j <= r; j++) { const h = Math.round(Math.sqrt(r * r - j * j) / 2); p.r(x + 4 + j, y - 2 - h + dy, 1, h * 2 + 1, c); }
    p.r(x + 2, y - 7, 5, 3, C.y); p.r(x + 5, y - 10, 3, 3, C.y); p.r(x + 8, y - 9, 2, 1, '#f08a2c');
  } else if (s === 'autumn') { p.disc(x, y - 1, 9, '#a8481c'); p.disc(x - 1, y - 4, 7, '#d8742a'); p.disc(x - 2, y - 6, 4, '#f0a840'); p.r(x + 9, y - 30, 2, 30, '#b07a42'); for (let i = -5; i <= 5; i += 2) p.r(x + 10 + i, y - 4, 1, 5, C.S); p.r(x + 4, y - 5, 12, 1, C.S); }
  else { bush(p, ...YARD, s); if (s === 'spring') for (let i = 0; i < 9; i++) { const fx = x - 22 + i * 4, fy = y + 2 - i % 3 * 3; p.r(fx, fy - 6, 1, 6, '#4f9a48'); p.r(fx - 1, fy - 8, 3, 3, ['#ff8ab0', C.y, C.r][i % 3]); } }
}

export const city = memo((ph, s) => {
  let lamps; const day = layer(p => { lamps = layer(g => {
    /** Pinta algo sólido y apaga las luces que queden detrás. */
    const put = paint => { paint(p); g.c.globalCompositeOperation = 'destination-out'; paint(g); g.c.globalCompositeOperation = 'source-over'; };
    const L = LOOK[s], R = rng(8), curb = L.snow ? '#ffffff' : '#dcd8ca', seam = mix(L.path, '#404048', 0.16);
    p.top(FAR, FAR, Z, 420, 420, L.grass[0]);
    for (let i = 0; i < 700; i++) { const x = FAR + R() * 240, y = FAR + R() * 220; p.r(sx(x, y), sy(x, y, Z), R() < 0.3 ? 2 : 1, 1, L.dots && R() < 0.4 ? L.dots[Math.floor(R() * L.dots.length)] : L.grass[R() < 0.5 ? 1 : 2]); }
    // Acera, bordillo y dos calles de dos carriles que hacen esquina
    for (const [at, size, c] of [[107, 21, L.path], [128, 2, curb], [130, 74, '#565a62'], [204, 2, curb], [206, 60, L.path]]) { p.top(FAR, at, Z, 400, size, c); p.top(at + 16, FAR, Z, size, 400, c); }
    p.top(123, 107, Z, 21, 21, L.path); p.top(146, 130, Z, 74, 74, '#565a62');
    for (let i = FAR; i < 124; i += 16) { p.top(i, 107, Z, 1, 21, seam); p.top(123, i, Z, 21, 1, seam); }
    for (let i = FAR; i < 120; i += 34) { p.top(i, 166, Z, 18, 2, '#e8dfb0'); p.top(182, i, Z, 2, 18, '#e8dfb0'); }
    for (let i = 0; i < 6; i++) { p.top(108, 133 + i * 12, Z, 16, 6, '#d8d8d0'); p.top(149 + i * 12, 92, Z, 6, 16, '#d8d8d0'); } // pasos de peatones
    p.top(-26, 26, Z, 40, 0, seam); p.top(104, -76, Z, 19, 14, L.path); // caminito hasta la puerta
    HOUSES.forEach(b => { put(q => house(q, b, s)); glow(g, b, s); if (SEASONS[s].string && !SEASONS[s].flags) glowDay(p, b, s); });
    put(q => tree(q, -48, 92, s)); put(q => tree(q, 134, -52, s, 0.9)); put(q => bush(q, -16, 13, s)); put(q => garden(q, s));
    if (s === 'halloween') for (const [x, y, r] of PUMPKINS) pumpkinGlow(g, sx(x, y), sy(x, y, Z), r);
    put(q => { // banco, boca de riego, buzón y farola
      q.cube(14, 118, Z + 7, 32, 8, 2, ['#c08a50', '#7d5128', '#5f3b1c']); q.cube(14, 117, Z + 9, 32, 2, 9, L.snow ? ['#ffffff', '#8a5a2b', '#5f3b1c'] : ['#c08a50', '#8a5a2b', '#5f3b1c']); q.left(14, 119, Z + 13, 32, 1, '#5f3b1c'); for (const i of [16, 42]) q.left(i, 126, Z, 2, 7, C.k);
      q.cube(76, 119, Z, 6, 6, 10, ['#ff6b7c', '#d8384c', '#a02538']); q.cube(77, 120, Z + 10, 4, 4, 3, ['#ff8a9a', '#d8384c', '#a02538']); q.left(75, 125, Z + 5, 2, 3, '#a02538');
      q.cube(131, 50, Z, 11, 10, 19, L.snow ? ['#ffffff', '#d8a030', '#b07e20'] : ['#f0c674', '#d8a030', '#b07e20']); q.right(142, 52, Z + 13, 6, 2, C.k); q.right(142, 52, Z + 6, 6, 4, C.w);
      const [x, y] = [sx(...POST), sy(...POST, Z)]; q.r(x - 3, y - 4, 7, 5, C.k); q.r(x - 1, y - 72, 3, 70, '#2a3038'); q.r(x - 14, y - 72, 14, 2, '#2a3038'); q.r(x - 16, y - 71, 8, 3, '#e8e0b8');
    });
  }); });
  if (ph === 'day') return day;
  return layer(p => {
    p.c.drawImage(day, 0, 0); p.c.globalCompositeOperation = 'multiply'; p.r(0, 0, W, H, TINT[ph]);
    p.c.globalCompositeOperation = 'destination-in'; p.c.drawImage(day, 0, 0); p.c.globalCompositeOperation = 'source-over';
    if (!dark(ph)) return;
    p.c.drawImage(lamps, 0, 0);
    const x = sx(...POST) - 12, y = sy(...POST, Z) - 69; p.r(x - 4, y - 1, 8, 2, '#fff6d0'); for (let i = 0; i < 66; i++) p.r(x - 4 - i * 0.2, y + 1 + i, 8 + i * 0.4, 1, 'rgba(255, 224, 140, 0.13)');
  });
});
/** Las bombillas de las casas también se ven de día, aunque apagadas no llamen la atención. */
function glowDay(p, b, s) { const { string } = SEASONS[s], [, , w, d] = b; for (const [side, len] of [['right', d], ['left', w]]) { const f = wall(p, b, side); for (let i = 0; i < len; i += 5) f(i, HIGH - 4 - (i % 10 ? 1 : 0), 2, 2, string[i / 5 % string.length]); } }

// Coches: [eje por el que circulan, carril, velocidad, cada cuántos segundos pasa, desfase, colores]
const LONG = 60, WIDE = 26;
const CARS = [
  ['x', 135, 60, 23, 0, ['#ff6b7c', '#d8384c', '#a02538']], ['x', 173, -54, 31, 12, ['#8ac0f0', '#4a86c8', '#356aa4']],
  ['y', 151, 58, 27, 6, ['#f0c674', '#d8a030', '#b07e20']], ['y', 189, -52, 37, 20, ['#f4f6f0', '#c4ccc4', '#a0aaa0']],
];
const where = ([, , speed, every, late], t) => { const q = ((t + late) % every) * Math.abs(speed) - 110; return speed > 0 ? q : 80 - q; };
const seen = q => q > -110 && q < 190;
/** ¿Pasa ahora algún coche por la parte que se ve? */
export const traffic = t => CARS.some(c => seen(where(c, t)));

function car(p, spec, t, ph, s) {
  const q = Math.round(where(spec, t)); if (!seen(q)) return;
  const [axis, lane, speed, , , col] = spec, along = axis === 'x', ahead = speed > 0, shade = c => (ph === 'day' ? c : mix(c, TINT[ph], ph === 'night' ? 0.55 : 0.3));
  const box = (a, b, z, len, wide, h, cols) => p.cube(along ? q + a : lane + b, along ? lane + b : q + a, Z + z, along ? len : wide, along ? wide : len, h, cols.map(shade));
  const side = (a, z, len, h, c, b = WIDE) => (along ? p.left(q + a, lane + b, Z + z, len, h, shade(c)) : p.right(lane + b, q + a, Z + z, len, h, shade(c)));
  const end = (b, z, wide, h, c, a = LONG, raw) => (along ? p.right(q + a, lane + b, Z + z, wide, h, raw ? c : shade(c)) : p.left(lane + b, q + a, Z + z, wide, h, raw ? c : shade(c)));
  const cab = ahead ? 10 : 16, glass = ['#4a6a84', '#33506a'], [lit, ink] = along ? [col[1], col[2]] : [col[2], col[1]];
  if (along) p.top(q - 2, lane, Z, LONG + 4, WIDE + 4, 'rgba(10, 14, 22, 0.35)'); else p.top(lane, q - 2, Z, WIDE + 4, LONG + 4, 'rgba(10, 14, 22, 0.35)');
  box(0, 0, 3, LONG, WIDE, 3, ['#1c2026', '#1c2026', '#1c2026']); box(0, 0, 5, LONG, WIDE, 9, col);
  box(cab, 2, 14, 34, WIDE - 4, 8, [col[0], glass[0], glass[1]]); box(cab, 2, 21, 34, WIDE - 4, 1, col);
  for (const a of [0, 16, 32]) side(cab + a, 14, 2, 8, lit, WIDE - 2); for (const b of [2, WIDE - 4]) end(b, 14, 2, 8, ink, cab + 34); side(cab + 3, 18, 4, 3, '#8ab4cc', WIDE - 2);
  side(0, 11, LONG, 1, mix(lit, '#ffffff', 0.35)); for (const a of [cab, cab + 17, cab + 33]) side(a, 6, 1, 8, mix(lit, '#101820', 0.35)); side(cab + 12, 10, 3, 1, '#e8ece4'); side(cab + 28, 10, 3, 1, '#e8ece4');
  for (const a of [6, 43]) for (let i = 0; i < 11; i++) { const r = Math.round(Math.sqrt(30 - (i - 5) ** 2)); side(a + i, 5 - Math.min(5, r), 1, Math.min(5, r) + r, '#14181e'); if (i > 2 && i < 8) side(a + i, 3, 1, 5, '#a5b0b4'); }
  end(0, 5, WIDE, 2, '#3a4048'); end(9, 7, 8, 3, C.w); for (const b of [1, WIDE - 6]) end(b, 9, 5, 3, ahead ? '#fff6d0' : '#ff4057', LONG, true);
  if (s === 'christmas' && col[1] === '#d8384c') { box(2, 9, 22, 52, 9, 5, ['#3f8a55', '#2f7a45', '#1d5532']); box(20, 8, 22, 2, 11, 6, [C.A, C.a, C.a]); } // el abeto, a casa
  if (ph !== 'day' && ahead) for (let i = 0; i < 3; i++) if (along) p.top(q + LONG + 1, lane + 1, Z, 16 + i * 12, WIDE - 2, 'rgba(255, 240, 170, 0.10)'); else p.top(lane + 1, q + LONG + 1, Z, WIDE - 2, 16 + i * 12, 'rgba(255, 240, 170, 0.10)');
}

/** Nubes, entre el cielo y la ciudad. */
export function clouds(p, t, ph) {
  const col = { day: '#f4fafc', dawn: '#f8d8c4', dusk: '#a8607a', night: '#25335c' }[ph];
  for (const [at, y, v, k] of [[20, 5, 1.1, 1], [150, 2, 0.7, 0.7], [255, 12, 0.9, 0.8]]) { const x = (at + t * v) % (W + 50) - 40; p.r(x, y + 4, 30 * k, 3, col); p.r(x + 4, y + 2, 20 * k, 3, col); p.r(x + 9, y, 9 * k, 3, col); }
}
const R = rng(21), FLAKES = Array.from({ length: 90 }, () => [R() * W, R() * H, 0.7 + R() * 0.6, R() * 7]);
/** Todo lo que se mueve fuera: coches, humo y lo que cae o vuela según la época. */
export function alive(p, t, ph, s) {
  CARS.forEach(c => car(p, c, t, ph, s));
  if (LOOK[s].snow || s === 'winter' || s === 'halloween') for (const [x, y, z] of CHIMNEYS) for (let i = 0; i < 4; i++) { const k = (t * 0.35 + i / 4) % 1; p.disc(sx(x + 3, y + 3) + Math.round(Math.sin(k * 5 + x) * 2 + k * 6), sy(x + 3, y + 3, z) - Math.round(k * 20), 1 + Math.round(k * 2), `rgba(225, 230, 236, ${0.55 * (1 - k)})`); }
  if (s === 'christmas') for (const [x, y, v, d] of FLAKES) { const big = v > 1; p.r((x + Math.sin(t * 0.8 + d) * 5 + W) % W, (y + t * 16 * v) % H, big ? 2 : 1, big ? 2 : 1, C.w); }
  const falling = { spring: ['#ffd4e4', '#f0a0c0'], autumn: ['#f0a840', '#d8742a', '#a8481c'], halloween: ['#c8641c', '#8a3c14'] }[s];
  if (falling) FLAKES.slice(0, 26).forEach(([x, y, v, d], i) => p.r((x + t * 5 + Math.sin(t * 1.6 + d) * 7) % W, (y + t * 11 * v) % H, wave(t * 3 + d) + 1, 2 - wave(t * 3 + d), falling[i % falling.length]));
  if (s === 'halloween') {
    for (let i = 0; i < 5; i++) { const x = (i * 83 + t * (14 + i * 3)) % (W + 30) - 15, y = 14 + i * 7 + Math.sin(t * 2 + i) * 5, up = wave(t * 7 + i); p.r(x, y, 3, 3, C.k); p.r(x - 1, y - 1, 1, 1, C.k); p.r(x + 3, y - 1, 1, 1, C.k); p.r(x - 5, y + (up ? -2 : 1), 5, 2, C.k); p.r(x + 3, y + (up ? -2 : 1), 5, 2, C.k); }
    if (dark(ph)) { const x = sx(-40, 100) + Math.sin(t * 0.6) * 5, y = sy(-40, 100) - 34 + Math.sin(t * 1.3) * 3, c = 'rgba(235, 245, 255, 0.8)'; p.r(x - 3, y - 2, 7, 2, c); p.r(x - 5, y, 11, 18, c); for (let i = 0; i < 3; i++) p.r(x - 5 + i * 4, y + 18, 3, 2 + wave(t * 3 + i), c); p.r(x - 2, y + 4, 2, 3, C.k); p.r(x + 3, y + 4, 2, 3, C.k); p.r(x, y + 9, 2, 2, C.k); }
  }
  if ((s === 'spring' || s === 'summer') && !dark(ph)) for (let i = 0; i < 4; i++) { const [x, y] = [[22, 116], [60, 150], [300, 112], [40, 96]][i], a = t * 0.7 + i * 2, w = wave(t * 8 + i) + 1; p.r(x + Math.sin(a) * 12 - w, y + Math.sin(a * 1.7) * 6, w * 2 + 1, 2, [C.y, '#ff8ab0', C.w, C.c][i]); }
  if (s === 'summer' && dark(ph)) FLAKES.slice(0, 16).forEach(([x, y, , d]) => { if (Math.sin(t * 1.5 + d) > 0.2) p.r(x + Math.sin(t * 0.5 + d) * 6, 80 + y / 2, 1, 1, '#d8ff70'); }); // luciérnagas
}
