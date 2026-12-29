// Épocas del año: cuál toca y cómo se decora la habitación. La calle se decora en outside.js.
import { t } from './lang.js';
import { C, wave } from './kit.js';
import { sx, sy } from './iso.js';

/** Nombre que se lee al cambiar, gorro del personaje y colores de la guirnalda (`flags`: banderines en vez de luces). */
export const SEASONS = {
  winter: { name: t('Invierno', 'Winter'), hat: 'beanie' },
  spring: { name: t('Primavera', 'Spring'), string: ['#f0a0c0', C.y, '#8ad070', C.w], flags: true },
  summer: { name: t('Verano', 'Summer'), hat: 'straw', string: [C.c, C.y, C.r, C.w], flags: true },
  autumn: { name: t('Otoño', 'Autumn'), string: ['#d8742a', '#a8481c', C.A], flags: true },
  halloween: { name: 'Halloween', hat: 'witch', string: ['#ff8a2a', C.p] },
  christmas: { name: t('Navidad', 'Christmas'), hat: 'santa', string: [C.r, C.y, C.n, C.c] },
};
export function season(date) {
  const d = (date.getMonth() + 1) * 100 + date.getDate();
  if (d >= 1201 || d <= 106) return 'christmas';
  if (d >= 1015 && d <= 1102) return 'halloween';
  return d < 321 ? 'winter' : d < 621 ? 'spring' : d < 911 ? 'summer' : 'autumn';
}

/** La época que se ve: la elegida en el calendario de la pared o, sin elegir, la de la fecha. */
export const calendar = { theme: undefined, get now() { return this.theme ?? season(new Date()); } };

/** Abeto de `h` píxeles con la base en (cx, by). */
export function fir(p, cx, by, h, snow) {
  const tiers = 3, step = (h - 4) / tiers; p.r(cx - 1, by - 4, 3, 4, C.b);
  for (let j = 0; j < h - 4; j++) {
    const k = Math.floor(j / step), w = Math.round(1 + (j - k * step) * 0.5 + k * h * 0.09), y = by - h + j;
    p.r(cx - w, y, w * 2 + 1, 1, '#2f7a45'); p.r(cx + Math.ceil(w / 3), y, w - Math.ceil(w / 3) + 1, 1, '#1d5532');
    if (snow && (j - k * step < 3)) p.r(cx - w, y, w * 2, 1, C.w); else if (j - k * step > step - 1.5) p.r(cx - w, y, w * 2 + 1, 1, '#174428');
  }
}
export function pumpkin(p, cx, by, r, face = true) {
  p.disc(cx, by - r, r, '#b8541a'); p.disc(cx - 1, by - r, r - 1, '#f08a2c'); p.r(cx - Math.round(r / 2), by - r * 2 + 1, 1, r * 2 - 2, '#d06a1e'); p.r(cx + Math.round(r / 2), by - r * 2 + 1, 1, r * 2 - 2, '#d06a1e'); p.r(cx, by - r * 2 - 2, 2, 3, '#4a7a34');
  if (!face) return;
  const e = r > 5 ? 2 : 1; for (const s of [-1, 1]) p.r(cx + s * Math.round(r / 2) - (e > 1 ? 1 : 0), by - r - e, e, e, C.y); p.r(cx - e, by - r + e, e * 2 + 1, 1, C.y); if (e > 1) { p.r(cx - 4, by - r + 1, 2, 1, C.y); p.r(cx + 3, by - r + 1, 2, 1, C.y); }
}

const AT = [27, 9]; // hueco libre entre la planta y la mesa
/** Adorno del suelo. */
export function prop(p, s) {
  const x = sx(...AT), y = sy(...AT);
  if (s === 'christmas') {
    fir(p, x, y + 1, 31); p.r(x, y - 33, 1, 5, C.y); p.r(x - 2, y - 31, 5, 1, C.y); p.r(x - 1, y - 32, 3, 3, C.y);
    p.cube(18, 12, 0, 7, 6, 5, ['#ff6b7c', '#d8384c', '#a02538']); p.top(21, 12, 5, 1, 6, C.y); p.left(21, 18, 0, 1, 5, C.y);
    p.cube(29, 14, 0, 6, 6, 4, ['#8ac0f0', '#4a86c8', '#356aa4']); p.top(29, 16, 4, 6, 1, C.w); p.right(35, 16, 0, 1, 4, C.w);
  } else if (s === 'halloween') { pumpkin(p, x, y + 1, 8); pumpkin(p, x - 11, y + 4, 4); pumpkin(p, x + 9, y + 6, 5, false); }
  else if (s === 'summer') {
    p.cube(24, 6, 0, 7, 7, 1, [C.S, C.k, C.k]); p.r(x, y - 22, 1, 22, C.S); p.disc(x, y - 25, 7, C.S); p.disc(x, y - 25, 6, '#d8ecf2');
    const bx = x - 11, by = y + 2; p.disc(bx, by, 5, C.w); p.r(bx - 5, by - 1, 3, 4, C.r); p.r(bx - 1, by - 5, 3, 11, C.y); p.r(bx + 3, by - 2, 3, 4, C.c);
  } else if (s === 'spring') {
    p.cube(23, 5, 0, 8, 8, 7, ['#4a2a18', '#7ab0d8', '#5a8cb4']);
    for (const [i, h, c] of [[-5, 10, '#ff8ab0'], [-2, 14, C.y], [1, 11, C.r], [4, 13, '#f0a0c0'], [6, 9, C.p]]) { p.r(x + i, y - 6 - h, 1, h, '#4f9a48'); p.r(x + i - 1, y - 9 - h, 3, 3, c); p.r(x + i, y - 10 - h, 1, 1, c); }
  } else if (s === 'autumn') { p.cube(22, 5, 0, 10, 8, 7, ['#5f3b1c', '#b07a42', '#8a5a2b']); for (const z of [2, 4]) { p.left(22, 13, z, 10, 1, '#7d5128'); p.right(32, 5, z, 8, 1, '#5f3b1c'); } pumpkin(p, x - 3, y - 5, 4, false); p.disc(x + 4, y - 9, 3, C.r); p.r(x + 4, y - 13, 1, 2, C.b); p.disc(x + 1, y - 12, 3, '#8ab04a'); }
  else { p.cube(20, 6, 2, 15, 4, 14, ['#e8ece4', '#c2ccc2', '#94a094']); for (let i = 1; i < 14; i += 3) p.left(20 + i, 10, 4, 1, 10, '#ff7a3a'); }
}

// Guirnalda en ondas por lo alto de las dos paredes: [x, y, z, número]
const STRING = [];
for (let i = 4; i < 94; i += 6) STRING.push([0, i, 45 - Math.round(Math.sin((i % 30) / 30 * Math.PI))]);
for (let i = 3; i < 110; i += 6) STRING.push([i, 0, 45 - Math.round(Math.sin((i % 30) / 30 * Math.PI))]);
/** Lo que cuelga de las paredes: guirnalda y telaraña. */
export function hang(p, s, t) {
  const { string, flags } = SEASONS[s];
  if (string) STRING.forEach(([x, y, z], i) => {
    const px = sx(x, y), py = sy(x, y, z), col = string[i % string.length]; p.r(px - 3, py - 1, 6, 1, '#16301f');
    if (flags) { p.r(px - 2, py, 4, 2, col); p.r(px - 1, py + 2, 2, 1, col); } else { const on = wave(t * 1.5 + i, 3); p.r(px, py, 2, 2, on ? col : '#5a4a3a'); if (on) p.r(px - 1, py - 1, 4, 4, col + '40'); }
  });
  if (s === 'halloween') { // telaraña en el rincón, con su araña
    for (let i = 1; i < 14; i++) { p.r(sx(i, 0), sy(i, 0, 45 - i), 1, 1, '#a5b5ab80'); p.r(sx(0, i) - 1, sy(0, i, 45 - i), 1, 1, '#a5b5ab80'); }
    for (const r of [5, 9, 13]) for (let i = -r; i <= r; i++) p.r(sx(0, 0) + i, sy(0, 0, 45) + r + Math.round((r - Math.abs(i)) * 0.3), 1, 1, '#a5b5ab80');
    const y = sy(0, 0, 45), d = 20 + Math.round(Math.sin(t * 0.7) * 4); p.r(sx(0, 0), y, 1, d, '#a5b5ab80'); p.r(sx(0, 0) - 1, y + d, 3, 3, C.k); p.r(sx(0, 0) - 3, y + d + 1, 7, 1, C.k); p.r(sx(0, 0) - 1, y + d + 1, 1, 1, C.r);
  }
}
/** Lo que se mueve en el adorno del suelo: luces del árbol y aspas del ventilador. */
export function propLive(p, s, t) {
  const { string } = SEASONS[s], at = sx(...AT), base = sy(...AT);
  if (s === 'christmas') [[1, 24], [-2, 20], [3, 17], [-4, 13], [1, 11], [6, 9], [-7, 6], [0, 6]].forEach(([i, j], n) => p.r(at + i, base - j, 2, 2, wave(t * 1.5 + n, 3) ? string[n % 4] : '#8a6a30'));
  if (s === 'summer') { const a = wave(t * 12); for (let i = -5; i <= 5; i++) { p.r(at + (a ? i : 0), base - 25 + (a ? 0 : i), 1, 1, C.C); p.r(at + (a ? i : 0), base - 25 + (a ? 0 : i), 2, 2, C.C); } p.r(at - 1, base - 26, 3, 3, C.S); }
}
