// Pincel de píxeles, paleta y sprites. Vienen de portfolio-pablo (src/scripts/pixel).
export const C = {
  k: '#050a07', e: '#16432a', G: '#1f7a44', n: '#2bff6a', L: '#b6ffc4', H: '#2f6b4d', h: '#1b4432', J: '#26364a',
  a: '#d8a657', A: '#f0c674', b: '#7a4a22', B: '#472a14', y: '#ffe66d', r: '#ff4057', R: '#8f1d2f', c: '#66ccff',
  C: '#1f5f8f', p: '#a074ff', P: '#4a2f86', w: '#f4fff2', s: '#a5b5ab', S: '#5b6c62', m: '#e0a878',
};

// El encapuchado, por piezas de 14 de ancho: cabeza, cuerpo y piernas, de frente (mira abajo a la derecha) y de espaldas.
export const S = {
  headF: ['....kkkkkk....', '..kkHHHHHHkk..', '.kHHHHHHHHHHk.', '.kHHHHHHHHHHk.', 'kHHHHhhhhhhHHk', 'kHHHhkkkkkkhHk', 'kHHhkkkkkkkkhk', 'kHHhkkkkkkkkhk', 'kHHhkkkkkkkkhk', 'kHHHhkkkkkkhHk', '.kHHHhhhhhhHk.', '..kkHHHHHHkk..'],
  headB: ['....kkkkkk....', '..kkHHHHHHkk..', '.kHHHHHHHHHHk.', '.kHHHHHHHHHHk.', 'kHHHHHHHHHHHHk', 'kHHHHHHHHHHHHk', 'kHHHHHhhHHHHHk', 'kHHHHhHHhHHHHk', 'kHHHHhHHhHHHHk', 'kHHHHHhhHHHHHk', '.kHHHHHHHHHHk.', '..kkHHHHHHkk..'],
  // Gorros, del mismo ancho que la cabeza
  santa: ['....kkkkk.....', '..kkrrrrrkkk..', '.krrrrrrrrrwwk', '.krrrrrrrrkwwk', 'kwwwwwwwwwwwkk', 'kwwwwwwwwwwwwk', '.kkkkkkkkkkkk.'],
  witch: ['......kk......', '.....kPPk.....', '.....kPPPk....', '....kPPPPk....', '...kPPPPPPk...', '...kaaaaaak...', '.kkPPPPPPPPkk.', 'kPPPPPPPPPPPPk', '.kkkkkkkkkkkk.'],
  straw: ['....kkkkkk....', '...kAAAAAAk...', '...krrrrrrk...', '.kkAAAAAAAAkk.', 'kAAAAAAAAAAAAk', '.kkkkkkkkkkkk.'],
  beanie: ['.....kwwk.....', '...kkCCCCkk...', '..kCCCCCCCCk..', '.kCCCCCCCCCCk.', '.kwwwwwwwwwwk.', '.kwwwwwwwwwwk.'],
  bodyF: ['..kHHHHHHHHk..', '.kHHHaHHaHHHk.', '.kHHHaHHaHHHk.', '.kHHHHHHHHHHk.', '.kHkHHHHHHkHk.', '.kHkHhhhhHkHk.', '.kHkHhhhhHkHk.', '.kmkHHHHHHkmk.', '..kkhhhhhhkk..'],
  bodyB: ['..kHHHHHHHHk..', '.kHHHHHHHHHHk.', '.kHHHHHHHHHHk.', '.kHHHHHHHHHHk.', '.kHkHHHHHHkHk.', '.kHkHHHHHHkHk.', '.kHkHHHHHHkHk.', '.kmkHHHHHHkmk.', '..kkhhhhhhkk..'],
  bodyUp: ['..kHHHHHHHHk..', '..kHHaHHaHHk..', '..kHHaHHaHHk..', '..kHHHHHHHHk..', '..kHHHHHHHHk..', '..kHHhhhhHHk..', '..kHHhhhhHHk..', '..kHHHHHHHHk..', '..kkhhhhhhkk..'],
  stand: ['..kJJJJJJJJk..', '..kJJJkkJJJk..', '..kJJk..kJJk..', '..kJJk..kJJk..', '..kwwk..kwwk..', '...kk....kk...'],
  step1: ['..kJJJJJJJJk..', '..kJJJkkJJJk..', '..kJJk..kJJk..', '..kwwk..kJJk..', '...kk...kwwk..', '.........kk...'],
  step2: ['..kJJJJJJJJk..', '..kJJJkkJJJk..', '..kJJk..kJJk..', '..kJJk..kwwk..', '..kwwk...kk...', '...kk.........'],
  catsleep: ['.........k..k', '..kkkkkk.kkkk', '.kkkkkkkkkSkS', 'kkkkkkkkkkkkk', 'kkkkkkkkkkkk.'],
  catsit: ['k.....k..', 'kk...kk..', 'kkkkkkk..', 'knkkknk..', 'kkkkkkk..', '.kkkkk..k', '.kkkkkk.k', '.kkkkkkkk', '.k.k.kkk.'],
  catsit2: ['k.....k..', 'kk...kk..', 'kkkkkkk..', 'knkkknk..', 'kkkkkkk.k', '.kkkkk..k', '.kkkkkk.k', '.kkkkkkk.', '.k.k.kkk.'],
  heart: ['.r.r.', 'rrrrr', 'rrrrr', '.rrr.', '..r..'],
  trophy: ['..aaaaaaa..', 'aaaaaaaaaaa', 'a.aaaaaaa.a', 'a.aaaaaaa.a', '.aaaaaaaaa.', '...aaaaa...', '....aaa....', '.....a.....', '....aaa....', '...aaaaa...'],
  cup: ['aaaaaaa', 'aaAAaaa', '.aAaaa.', '..aaa..', '...a...', '..aaa..'],
};

// Fuente 3×5: cada cifra es una fila en octal.
const F = {
  A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', F: '74644', G: '34553', H: '55755', I: '72227', J: '11152', K: '55655', L: '44447', M: '57755', N: '65555', O: '75557', P: '65644', Q: '25563', R: '65655', S: '34216', T: '72222', U: '55557', V: '55552', W: '55575', X: '55255', Y: '55222', Z: '71247',
  0: '75557', 1: '26227', 2: '71747', 3: '71717', 4: '55711', 5: '74717', 6: '74757', 7: '71122', 8: '75757', 9: '75717', ':': '02020', '/': '11244',
  Ñ: '70755', '.': '00002', ',': '00024', ';': '02024', '-': '00700', _: '00007', '(': '24442', ')': '21112', '[': '64446', ']': '31113', '#': '57575', '!': '22202', '?': '61202', '+': '02720', '=': '07070', '*': '05250', '<': '12421', '>': '42124', '\'': '22000', '"': '55000', '`': '42000', '&': '25253', '%': '51245', '@': '75747',
};

export class P {
  constructor(c) { this.c = c; }
  r(x, y, w, h, col) { this.c.fillStyle = col; this.c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  /** Caja con contorno, brillo arriba y sombra abajo. */
  box(x, y, w, h, col, hi, lo) {
    this.r(x, y, w, h, C.k); this.r(x + 1, y + 1, w - 2, h - 2, col);
    if (hi) this.r(x + 1, y + 1, w - 2, 1, hi);
    if (lo) this.r(x + 1, y + h - 2, w - 2, 1, lo);
  }
  dots(x, y, w, h, col, step = 2) { for (let j = 0; j < h; j++) for (let i = (j * step / 2) % step | 0; i < w; i += step) this.r(Math.round(x) + i, y + j, 1, 1, col); }
  /** `dye`: colores que cambian, como los de la sudadera. */
  spr(name, x, y, dye) { S[name].forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] !== '.') this.r(x + i, y + j, 1, 1, dye?.[row[i]] ?? C[row[i]]); }); }
  t(txt, x, y, col) { for (const ch of txt.toUpperCase().normalize('NFD').replace(/N\u0303/g, 'Ñ').replace(/[\u0300-\u036f]/g, '')) { const g = F[ch]; if (g) for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if (+g[j] & (4 >> i)) this.r(x + i, y + j, 1, 1, col); x += 4; } }
  tc(txt, cx, y, col) { this.t(txt, cx - (txt.length * 4 - 1) / 2, y, col); }
  disc(cx, cy, r, col) { for (let y = -r; y <= r; y++) { const w = Math.round(Math.sqrt(r * r - y * y + r * 0.6)); this.r(cx - w, cy + y, w * 2 + 1, 1, col); } }
}

export const rng = s => () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296;
export const wave = (t, n = 2) => Math.floor(t) % n;
