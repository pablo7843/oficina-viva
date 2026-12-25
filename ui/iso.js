// Proyección isométrica 2:1. Mundo: x baja hacia la derecha, y baja hacia la izquierda, z sube.
import { C, P } from './kit.js';

export const W = 320, H = 200, OX = 152, OY = 70;
export const sx = (x, y) => OX + x - y;
export const sy = (x, y, z = 0) => OY + Math.floor((x + y) / 2) - z;

// Fuente 5×7 de los carteles: cada letra o cifra es una fila en base 32. La de 3×5 no se lee inclinada.
// Las redondas llevan recta la esquina de abajo a la izquierda, que al inclinarse quedaría abierta.
const BIG = {
  A: 'ehhvhhh', B: 'uhhuhhu', C: 'ehggghu', D: 'uhhhhhu', E: 'vgguggv', F: 'vgguggg', G: 'ehgnhhu', H: 'hhhvhhh', I: 'e44444e', J: '72222ic', K: 'hikokih', L: 'ggggggv', M: 'hrllhhh', N: 'hhpljhh', O: 'ehhhhhu', P: 'uhhuggg', R: 'uhhukih', S: 'fgge11u', T: 'v444444', V: 'hhhhha4', W: 'hhhllrh', Z: 'v1248gv',
  0: 'ehjlphu', 1: '4c4444e', 2: 'eh1248v', 3: 'v2421hu', 4: '26aiv22', 5: 'vgu11hu', 6: '68guhhu', 7: 'v124888', 8: 'ehhehhu', 9: 'ehhf12c', ':': '0440440',
};

/** Pincel isométrico: pinta por columnas de un píxel, así nada sale borroso. */
export class Iso extends P {
  /** Suelo o tapa de un mueble. */
  top(x, y, z, w, d, col) {
    for (let c = x - y - d; c < x + w - y; c++) {
      const from = Math.floor(Math.max(x, y + c) - c / 2), to = Math.floor(Math.min(x + w, y + d + c) - c / 2);
      this.r(OX + c, OY + from - z, 1, Math.max(1, to - from), col);
    }
  }
  /** Cara que mira hacia abajo a la izquierda. */
  left(x, y, z, w, h, col) { for (let i = 0; i < w; i++) this.r(sx(x + i, y), sy(x + i, y, z + h), 1, h, col); }
  /** Cara que mira hacia abajo a la derecha. */
  right(x, y, z, d, h, col) { for (let i = 0; i < d; i++) this.r(sx(x, y + i) - 1, sy(x, y + i, z + h), 1, h, col); }
  /** Caja: [tapa, cara izquierda, cara derecha]. */
  cube(x, y, z, w, d, h, [t, l, r]) { this.left(x, y + d, z, w, h, l); this.right(x + w, y, z, d, h, r); this.top(x, y, z + h, w, d, t); }
  /** Pega un dibujo plano en una pared o cara paralela al eje x, inclinándolo. */
  pasteX(cv, x, y, z) { for (let i = 0; i < cv.width; i++) this.c.drawImage(cv, i, 0, 1, cv.height, sx(x + i, y), sy(x + i, y, z + cv.height), 1, cv.height); }
  /** Cartel de w×h en la pared del fondo, con el texto inclinado como ella. */
  sign(txt, x, z, w, h, col) {
    this.left(x, 0, z, w, h, '#07120c');
    // Siempre desde una x impar: así el escalón no cae en las esquinas de las letras y la D no parece una G.
    const from = Math.round((x + (w - txt.length * 6 + 1) / 2) / 2) * 2 - 1, down = Math.floor((h - 7) / 2);
    [...txt].forEach((ch, n) => [...(BIG[ch] ?? '')].forEach((row, j) => { for (let i = 0; i < 5; i++) if (parseInt(row, 32) & (16 >> i)) { const u = from + n * 6 + i; this.r(sx(u, 0), sy(u, 0, z + h) + down + j, 1, 1, col); } }));
  }
}

const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
/** Dibujo plano pequeño, para pegarlo en una cara. */
export function flat(w, h, fn) { const cv = canvas(w, h); fn(new P(cv.getContext('2d'))); return cv; }
/** Capa del tamaño de la escena. */
export function layer(fn) { const cv = canvas(W, H); fn(new Iso(cv.getContext('2d', { willReadFrequently: true }))); return cv; }

export const alpha = cv => { const d = cv.getContext('2d').getImageData(0, 0, W, H).data; return (x, y) => x >= 0 && y >= 0 && x < W && y < H && d[(y * W + x) * 4 + 3] > 0; };
/** Contorno de un píxel alrededor de lo dibujado. */
export function outline(cv, col = C.k) {
  const on = alpha(cv);
  return layer(p => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) p.r(x, y, 1, 1, col); });
}
