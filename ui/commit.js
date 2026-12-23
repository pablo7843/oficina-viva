// El commit: un nodo sale del monitor, cae en la rama y se convierte en el nuevo HEAD.
import { C } from './kit.js';
import { sx, sy, W } from './iso.js';
import { SCREEN } from './room.js';

export const LASTS = 6;
const JUMP = 0.8, LAND = 1.5, SETTLE = 2.1; // sale del monitor, toca la rama, deja de rebotar
const X = 44, Y = 158, WIDTH = W - X * 2, H = 40, LINE = Y + 20, STEP = 27, NEW = X + 162;
const from = [sx(SCREEN.x + 8, SCREEN.y), sy(SCREEN.x + 8, SCREEN.y, SCREEN.z + 5)];
const clamp = v => Math.max(0, Math.min(1, v));

function node(p, x, y, r, col, core) { p.disc(x, y, r + 1, C.k); p.disc(x, y, r, col); if (core) p.disc(x, y, Math.max(1, r - 2), core); p.r(x - r + 2, y - r + 1, 2, 1, C.w); }
function ring(p, x, y, r, col) { for (let i = 0; i < 48; i++) p.r(x + Math.cos(i / 48 * Math.PI * 2) * r, y + Math.sin(i / 48 * Math.PI * 2) * r * 0.6, 1, 1, col); }

/** `age`: segundos desde el commit. */
export function commit(p, { age, hash, message }) {
  const slide = Math.round(H * 1.1 * (1 - clamp(age / 0.35) + clamp((age - LASTS + 0.3) / 0.3))), landed = age >= LAND;
  const thud = landed && age < LAND + 0.12 ? 2 : 0, line = LINE + slide + thud;
  p.box(X, Y + slide + thud, WIDTH, H, '#07120c', C.c, C.c);
  // La rama: lo ya hecho en azul y, hasta que llega el nuevo, el hueco en puntos
  p.r(X + 1, line - 1, NEW - STEP - X, 2, C.C);
  for (let x = NEW - STEP; x < X + WIDTH - 2; x += 4) p.r(x, line, 2, 1, C.S);
  const grow = clamp((age - LAND) / 0.25); if (landed) p.r(NEW - STEP, line - 1, STEP * grow, 2, C.c);
  for (let i = 1; i < 7; i++) { const x = NEW - STEP * i; if (x > X + 4) node(p, x, line, 3, C.C); }
  // HEAD salta del commit anterior al nuevo
  const hop = clamp((age - LAND - 0.15) / 0.4), hx = Math.round(NEW - STEP * (1 - hop)), hy = Y + slide + 4 - Math.round(Math.sin(hop * Math.PI) * 7);
  p.box(hx - 10, hy, 21, 9, C.y); p.t('HEAD', hx - 7, hy + 2, C.k); p.r(hx, hy + 9, 1, 2, C.y);

  if (age > JUMP && age < SETTLE) { // salta, cae y rebota una vez
    const q = clamp((age - JUMP) / (LAND - JUMP)), at = k => [from[0] + (NEW - from[0]) * k, from[1] + (line - from[1]) * k * k - Math.sin(k * Math.PI) * 26];
    const bounce = landed ? Math.sin((age - LAND) / (SETTLE - LAND) * Math.PI) * 9 : 0;
    if (!landed) for (let i = 5; i > 0; i--) { const [x, y] = at(Math.max(0, q - i * 0.05)); p.disc(Math.round(x), Math.round(y), 5 - Math.floor(i / 2), `rgba(102, 204, 255, ${0.8 - i * 0.12})`); }
    const [x, y] = at(q); node(p, Math.round(x), Math.round(y - bounce), 5, C.c, C.w);
  } else if (age >= SETTLE) node(p, NEW, line, 5, C.c, C.w);
  if (landed && age < LAND + 0.9) {
    const k = (age - LAND) / 0.9; ring(p, NEW, line, 6 + k * 34, `rgba(102, 204, 255, ${1 - k})`); ring(p, NEW, line, 4 + k * 20, `rgba(244, 255, 242, ${1 - k})`);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + 0.3, v = 24 + i % 3 * 14; p.r(NEW + Math.cos(a) * v * k, line + Math.sin(a) * v * k * 0.7 - 14 * k + 40 * k * k, 2, 2, [C.c, C.y, C.w][i % 3]); }
  }
  // Hash y mensaje de verdad, escribiéndose
  const room = Math.floor((WIDTH - 14) / 4) - hash.length - 1, chars = [...message], text = chars.length > room ? chars.slice(0, room - 3).join('') + '...' : message;
  const n = Math.floor(Math.max(0, age - LAND - 0.3) * 45), y = Y + slide + thud + 30;
  p.t(hash.slice(0, n), X + 7, y, C.y); p.t([...text].slice(0, Math.max(0, n - hash.length)).join(''), X + 7 + (hash.length + 1) * 4, y, C.w);
}
