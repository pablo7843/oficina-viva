// El encapuchado y el gato, con lo que lleven puesto. Los pinta igual la oficina, el edificio y el probador.
import { C, wave } from './kit.js';
import { chosen, dye } from './decor.js';
import { SEASONS } from './season.js';

const A = '#ffc233', a = '#b8782a';
// Gorros: `at` es la esquina respecto a la cabeza; `back`, visto por detrás. Las letras H, h y l salen de la sudadera.
const HATS = {
  headphones: { at: [-1, -2], rows: ['...kkkkkkkkkk...', '..kwwwwwwwwssk..', '.kwskkkkkkkkssk.', '.kwk........ksk.', '.kwk........ksk.', 'kkkk........kkkk', 'kqqk........kqQk', 'kqQk........kqQk', 'kqQk........kqQk', 'kqQk........kqQk', 'kkkk........kkkk'] },
  cap: { at: [0, -2], rows: ['....kkkkkk......', '..kkqqqqqqkk....', '.kqqqqwwqqqQk...', '.kqqqqwwqqqQk...', '.kqqqqqqqkkkkkk.', '.kQQQQQQkqqqqqqk', '..kkkkkkkkkkkkk.'], back: ['....kkkkkk....', '..kkqqqqqqkk..', '.kqqqqqqqqqQk.', '.kqqqqqqqqqQk.', '.kqqkkkkkkqQk.', '.kQQwwwwwwQQk.', '..kkkkkkkkkk..'] },
  ears: { at: [0, -3], rows: ['..kk......kk..', '.kllk....kHHk.', '.klPHk..kHPhk.', '.kHPPHkkHPPhk.', '..kHHHHHHHHk..'] },
  wool: { at: [0, -4], rows: ['.....kwwk.....', '.....kwsk.....', '...kkkkkkkk...', '..kooooooook..', '.koowoowoowOk.', '.kwowwowwowwk.', '.kooooooooOOk.', '.kwwwwwwwwssk.', '.kkkkkkkkkkkk.'] },
  wizard: { at: [0, -9], rows: ['.........kk...', '.......kkuuk..', '......kuuUkk..', '.....kuuuUk...', '.....kuyuUk...', '....kuuuuUUk..', '....kuuuyuUk..', '...kyuuuuuUUk.', '..kkaaaaaaaakk', 'kkuuuuuuuuuUUk', '.kkkkkkkkkkkk.'] },
  helmet: { at: [0, -4], rows: ['.....kkkk.....', '...kkgGGgkk...', '..kgggGGgggk..', '.kGggkGGkggzk.', '.kGggkGGkggzk.', '.kgggkGGkggzk.', 'kGGGGGGGGGggzk', '.kkkkkkkkkkkk.'] },
  courier: { at: [0, -3], rows: ['...kkkkkkkk...', '.kkiiiiiiiikk.', 'kiiiibbbbiiiIk', '.kiiibwwbiiIk.', '..kkkbwwbkkk..', '.kJJJJJJJJJJk.', '.kkJsssssJJkk.', '...kkkkkkkk...'], back: ['...kkkkkkkk...', '.kkiiiiiiiikk.', 'kiiiiiiiiiiiIk', '.kiiiiiiiiiIk.', '..kkkkkkkkkk..', '.kJJJJJJJJJJk.', '..kkkkkkkkkk..'] },
  crown: { at: [0, -5], rows: ['.k....kk....k.', 'kGk..kGGk..kGk', 'kGgkkGggzkkggk', 'kGggggggggggzk', 'kGgrrggccggnzk', 'kGgrrggccggnzk', '.kzzzzzzzzzzk.', '..kkkkkkkkkk..'] },
};
const INK = { q: C.r, Q: '#a81c34', o: '#d8742a', O: '#a8481c', u: '#3f4fa8', U: '#28347a', g: A, G: '#ffe890', z: a, i: '#3d7ab8', I: '#25527f', b: '#ffe66d', J: '#1b2430', P: '#ff9ab8', s: '#a5b5ab' };
const SEASON_AT = { witch: 6, santa: 5 };
const FACES = { // en (4, 5) de la cabeza, sobre los ojos
  glasses: ['.GG..GG.', 'G..GG..G', 'G..GG..G', '.GG..GG.'], shades: ['gggggggg', 'gUuggUug', 'gUUggUUg', '.gg..gg.'],
  cinema: ['wwwwwwww', 'wrrwwccw', 'wrrwwccw', '.ww..ww.'], visor: ['kCCCCCCk', 'cccccccc', 'cccccccc', 'kCCCCCCk'],
};
const PRINTS = { code: ['.w..w.', 'w....w', '.w..w.'], love: ['.r..r.', 'rrrrrr', '.rrrr.', '..rr..'], bolt: ['...yy.', '..yy..', '.yyyy.', '..yy..'], fork: ['w...w.', 'y...c.', 'yccc..', 'w.....'] };

const paint = (p, rows, x, y, ink) => rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] !== '.') p.r(x + i, y + j, 1, 1, ink?.[row[i]] ?? C[row[i]]); });

/** Tronco (`bodyF`, `bodyB` o `bodyUp`) con su dibujo. */
export function torso(p, name, x, y) { p.spr(name, x, y, dye()); const art = PRINTS[chosen('print').id]; if (art) paint(p, art, x + 4, y + 3); }
/** Piernas (`stand`, `step1` o `step2`). `t` enciende las zapatillas con luces. */
export function legs(p, name, x, y, t = 0) {
  const d = dye(); if (d.blink) d.v = d.blink[wave(t * 4, 3)];
  p.spr(name, x, y, d); if (d.check) for (const [i, j] of [[3, 0], [7, 0], [5, 1], [9, 1]]) p.r(x + i, y + j, 1, 1, d.check);
}
/** Cabeza en (x, y) con ojos, gafas, bufanda y gorro. `eyes`: pinta otra expresión en vez de los ojos normales. */
export function head(p, x, y, { back, t = 0, season, eyes }) {
  const d = dye(), glow = chosen('eyes').look;
  p.spr(back ? 'headB' : 'headF', x, y, d);
  if (!back) {
    if (eyes) eyes(glow); else for (const e of [5, 9]) if (t % 4 < 0.14) p.r(x + e, y + 7, 2, 1, glow); else p.r(x + e, y + 6, 2, 2, glow);
    const face = chosen('face').id; if (FACES[face]) { paint(p, FACES[face], x + 4, y + 5, INK); if (face === 'visor') p.r(x + 4 + Math.round((Math.sin(t * 2) + 1) * 3), y + 6, 2, 2, C.w); }
  }
  const neck = chosen('neck').id, ny = y + 11, sway = wave(t * 0.8);
  if (neck === 'medal') { if (!back) { p.r(x + 4, ny, 1, 2, C.r); p.r(x + 9, ny, 1, 2, C.r); p.r(x + 5, ny + 2, 1, 1, C.r); p.r(x + 8, ny + 2, 1, 1, C.r); p.r(x + 5, ny + 3, 4, 4, a); p.r(x + 5, ny + 3, 3, 3, A); p.r(x + 6, ny + 4, 1, 1, '#fff6c8'); } }
  else if (neck !== 'free') {
    const [c1, c2, c3] = neck === 'scarf' ? [C.r, '#a81c34', C.r] : ['#c43a4c', '#8f2432', A], tail = back ? 8 : 3;
    p.r(x + 1, ny - 1, 12, 4, C.k); p.r(x + 2, ny - 1, 10, 2, c1); p.r(x + 2, ny + 1, 10, 1, c2); for (let i = 1; i < 10; i += 3) p.r(x + 2 + i, ny - 1, 1, 3, c3 === c1 ? c2 : c3);
    p.r(x + tail - 1, ny + 2, 5, 6 + sway, C.k); for (let j = 0; j < 5 + sway; j++) p.r(x + tail, ny + 2 + j, 3, 1, j % 3 === 2 ? (c3 === c1 ? c2 : c3) : c1);
  }
  const id = chosen('hat').id, h = HATS[id];
  if (h) paint(p, back && h.back || h.rows, x + h.at[0], y + h.at[1], { ...INK, ...(id === 'ears' && d) });
  else if (id === 'season') { const { hat } = SEASONS[season]; if (hat) p.spr(hat, x, y - (SEASON_AT[hat] ?? 3)); }
}
/** Muñeco entero, de pie, con los pies en `y`. */
export function figure(p, x, y, { step, up, ...look }) {
  const leg = step === undefined ? 'stand' : ['step1', 'stand', 'step2', 'stand'][step];
  legs(p, leg, x, y - 6, look.t); torso(p, look.back ? 'bodyB' : up ? 'bodyUp' : 'bodyF', x, y - 14);
  head(p, x, y - 25 + (step % 2 || 0), look);
  if (up) for (const s of [-1, 11]) { p.box(x + s, y - 20, 4, 11, dye().H); p.r(x + s + 1, y - 22, 2, 3, C.m); }
}

const CATS = {
  sit: ['.kk...kk....', '.kEk.kEk....', '.kEykyEk....', 'kxxxxxxxk...', 'kxexMxexk.k.', 'kxxMoMxxkkEk', '.kxxMxxk.kEk', '.kxyyxxk.kxk', 'kxxyyxxxkkxk', 'kxXyyxXxxxk.', 'kxEkxEkxxXk.', '.kkkkkkkkk..'],
  sit2: ['.kk...kk....', '.kEk.kEk....', '.kEykyEk....', 'kxxxxxxxk...', 'kxexMxexk...', 'kxxMoMxxk.kk', '.kxxMxxk.kEk', '.kxyyxxk.kEk', 'kxxyyxxxkxk.', 'kxXyyxXxxxk.', 'kxEkxEkxxXk.', '.kkkkkkkkk..'],
  sleep: ['..........kk.kk', '...kkkkkk.kEkEk', '.kkxXxxXxkkxxxk', 'kxXxxXxxXxxxxxk', 'kxxXxxXxxxkxMkk', 'kEExxxxxxxxxMok', '.kEEEExxyyxxxk.', '..kkkkkkkkkkk..'],
};
/** El gato, con la esquina de abajo a la izquierda en (x, y). `pose`: sit, sit2 o sleep. */
export function cat(p, x, y, pose) { const c = chosen('cat').look; paint(p, CATS[pose], x, y - CATS[pose].length, { E: c.x, M: c.x, y: c.x, o: '#ff9ab8', ...c }); }
export { paint };
