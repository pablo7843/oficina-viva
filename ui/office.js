// La oficina: qué se ve en cada momento. El estado lo decide Rust; el paseo, actor.js.
import { t } from './lang.js';
import { C, P, wave, rng } from './kit.js';
import { cat, head, legs, torso } from './figure.js';
import { alpha, flat, H, Iso, layer, outline, OY, sx, sy, W } from './iso.js';
import { chairBack, chairSeat, CLOCK, depth, furniture, GLOW, LABELS, live, lying, neon, openWindow, PILLOW, SCREEN, shell, SIGN, stretched, tucked, WINDOW } from './room.js';
import { alive, city, clouds, phase, sky, traffic } from './outside.js';
import { commit } from './commit.js';
import { hang, propLive } from './season.js';
import { dye, extras, outfit, rug } from './decor.js';

export { H, LABELS, traffic, W };
const R = rng(11), LINES = Array.from({ length: 24 }, () => [Math.floor(R() * 3), 3 + Math.floor(R() * 5), 2 + Math.floor(R() * 4), Math.floor(R() * 4)]);
const CONFETTI = Array.from({ length: 50 }, (_, i) => [R() * W, R() * 60, 38 + R() * 40, [C.r, C.y, C.c, C.n, C.p][i % 5]]);
const DIM = 'brightness(0.5) saturate(0.8)';
const SIGNS = { asleep: ['ZZZ', C.H], idle: [t('DESCANSO', 'RESTING'), C.n], working: [t('TRABAJO', 'WORKING'), C.A], passed: [t('EN VERDE', 'PASSED'), C.n], failed: [t('FALLO', 'FAILED'), C.r], commit: ['COMMIT', C.c] };

/** Guarda lo último que se calculó mientras no cambie la clave. */
const memo = fn => { const seen = new Map(); return (...k) => { const key = k.join(); if (!seen.has(key)) { if (seen.size > 20) seen.clear(); seen.set(key, fn(...k)); } return seen.get(key); }; };
const items = memo((lampOn, trophies, season = 'spring', extras) => furniture(lampOn, trophies, season, extras).map(it => {
  const on = alpha(it.cv); let top = H, x0 = W, x1 = 0, bottom = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (on(x, y)) { top = Math.min(top, y); bottom = y; x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
  const line = outline(it.cv), full = layer(p => { p.c.drawImage(line, 0, 0); p.c.drawImage(it.cv, 0, 0); });
  return { ...it, on, cv: full, halo: LABELS[it.id] && outline(full, C.y), box: [x0, top, x1 - x0 + 1, bottom - top + 1] };
}));
const inked = cv => { const line = outline(cv); return layer(p => { p.c.drawImage(line, 0, 0); p.c.drawImage(cv, 0, 0); }); };
const chairs = [chairSeat, chairBack].map(inked);
const inBed = memo(() => ({ body: inked(stretched()), heads: [lying(true), lying(false)] })); // la clave es la sudadera puesta
const room = memo((_, extras) => { const cv = inked(shell(rug().look, extras)); openWindow(new Iso(cv.getContext('2d'))); return cv; });

/** Cajas de lo que se puede pulsar, para colocar los botones de teclado. */
export const boxes = () => Object.fromEntries(items(true, 1).filter(i => LABELS[i.id]).map(i => [i.id, i.box]));
/** Qué hay bajo el puntero, mirando el píxel: `undefined` si no se puede pulsar. */
export function hit(x, y) {
  if (onYou(x, y)) return 'you'; // el muñeco va antes que lo que tenga detrás
  const it = [...items(true, 1)].sort((a, b) => b.key - a.key).find(i => i.on(x, y) || (i.id === 'cat' && x >= 148 && x < 166 && y >= 138 && y < 154));
  return it && LABELS[it.id] ? it.id : undefined;
}

const glass = flat(SCREEN.w, SCREEN.h, () => {});
function screen(mood, t, age) {
  const p = new P(glass.getContext('2d')), { w, h } = SCREEN;
  p.r(0, 0, w, h, '#04120a');
  if (mood === 'working') { const n = Math.floor(t * 6); for (let i = 0; i < 5; i++) { const [x, a, b, c] = LINES[(n + i) % LINES.length]; p.r(1 + x, 1 + i * 2, a, 1, [C.n, C.c, C.A, C.p][c]); if (i < 4) p.r(2 + x + a, 1 + i * 2, b, 1, C.S); } }
  else if (mood === 'passed') { p.r(0, 0, w, h, C.G); for (let i = 0; i < 3; i++) p.r(4 + i, 4 + i, 2, 2, C.w); for (let i = 0; i < 5; i++) p.r(7 + i, 6 - i, 2, 2, C.w); }
  else if (mood === 'failed') { p.r(0, 0, w, h, wave(t * 4) ? C.r : C.R); for (let i = 0; i < 6; i++) { p.r(5 + i, 2 + i, 2, 1, C.w); p.r(10 - i, 2 + i, 2, 1, C.w); } }
  else if (mood === 'commit') { // se escribe la orden y aparece el nodo que va a saltar
    if (age < 0.7) { p.r(1, 4, 2, 1, C.n); p.r(4, 4, Math.min(11, age * 16), 1, C.w); p.r(4 + Math.min(11, age * 16), 3, 1, 3, C.n); }
    else { p.r(0, 0, w, h, age < 0.85 ? C.w : '#0c2a40'); p.r(0, 4, w, 2, C.c); p.disc(8, 4, 3, C.c); p.disc(8, 4, 1, C.w); }
  }
  else { const go = (v, max) => Math.abs((v % (max * 2)) - max); p.r(go(t * 3, w - 3), go(t * 2, h - 3), 3, 3, [C.p, C.c, C.r, C.a][wave(t / 4, 4)]); }
  return glass;
}

// El personaje se compone aparte, con los pies en (17, 42), y luego se coloca y se voltea entero.
const body = flat(34, 46, () => {}); body.getContext('2d', { willReadFrequently: true });
let you = [0, 0, false]; // dónde se pintó la última vez y si va volteado
const onYou = (x, y) => { const i = you[2] ? you[0] + 16 - x : x - you[0] + 17, j = y - you[1]; return i >= 0 && j >= 0 && i < 34 && j < 46 && body.getContext('2d').getImageData(i, j, 1, 1).data[3] > 0; };
/** Caja del muñeco, para su botón de teclado. */
export const youBox = () => [you[0] - 10, you[1] + 12, 20, 32];
const glow = flat(34, 46, () => {});
function person({ t, age, mood, season, actor: a }) {
  const c = body.getContext('2d'), p = new P(c), ink = dye(); c.clearRect(0, 0, 34, 46);
  const [dx, dy] = a.look, react = (mood === 'passed' || mood === 'failed') && !a.moving, back = !react && dx + dy < 0;
  const flip = !react && dx - dy < 0, asleep = mood === 'asleep' && a.is('bed'), chair = a.seated && a.spot === 'desk';
  if (a.seated && a.spot === 'bed') { // tumbado: aquí solo la cabeza; el cuerpo está en room.js
    c.drawImage(inBed(outfit()).heads[asleep || t % 4 < 0.14 ? 0 : 1], 8, 14);
    if (asleep) { p.r(8, 27, 4, 3, C.k); p.r(9, 27, 3, 2, C.m); } // una mano junto a la cara
    return { asleep, lying: true, flip: false, px: PILLOW[0], py: PILLOW[1] + 18 };
  }
  const typing = chair && (mood === 'working' || mood === 'commit' && age < 0.8), low = chair ? 2 : 0;
  const hop = react && mood === 'passed' ? Math.round(Math.abs(Math.sin(t * 8)) * 5) : 0, shake = react && mood === 'failed' && age < 0.7 ? wave(t * 14) : 0;
  const x = 10 + shake, y = 27 - low - hop, step = a.moving ? wave(t * 9, 4) : 0;
  if (!chair) legs(p, a.moving ? ['step1', 'stand', 'step2', 'stand'][step] : 'stand', x, 36 - hop, t);
  torso(p, back ? 'bodyB' : react ? 'bodyUp' : 'bodyF', x, y);
  if (typing) { const k = wave(t * 7); p.box(x + 10, y + 2 + k, 5, 4, ink.H); p.box(x - 1, y + 3 - k, 5, 4, ink.H); }
  const hx = x, hy = y - 11 + (a.moving ? step % 2 : typing ? wave(t * 3.5) : wave(t * 0.8));
  const feel = react && (col => { for (const e of [5, 9]) { const list = mood === 'failed' ? [[-1, 0], [1, 0], [0, 1], [-1, 2], [1, 2]] : [[-1, 1], [0, 0], [1, 1]]; list.forEach(([i, j]) => p.r(hx + e + i, hy + 6 + j, 1, 1, mood === 'failed' ? C.r : col)); } });
  head(p, hx, hy, { back, t, season, eyes: feel });
  const cheer = chair && mood === 'commit' && age > 1.5 && age < 3; // puños arriba cuando el nodo engancha
  if (cheer || react && mood === 'passed') for (const s of [-1, 11]) { p.box(x + s, y - 6, 4, 11, ink.H); p.r(x + s + 1, y - 8, 2, 3, C.m); if (cheer) { p.box(x + s * 1.2 - 1, y - 14, 5, 6, C.m); } }
  if (react && mood === 'failed') { p.box(x + 10, y - 3, 4, 8, ink.H); p.r(x + 9, y - 4, 3, 3, C.m); p.box(x, y + 1, 4, 8, ink.H); p.r(x + 1, y + 7, 2, 2, C.m); }
  if (a.mug && !back && !react) { const sip = !a.moving && t % 6 > 4.8 ? 6 : 0; p.box(x + 10, y + 4 - sip, 5, 5, C.w); p.r(x + 15, y + 5 - sip, 1, 2, C.k); }
  const climb = a.dock === 'bed' && a.x < 23 ? 9 : 0; // al subirse a la cama va por encima, no por el suelo
  return { flip, asleep, px: Math.round(sx(a.x, a.y)), py: Math.round(OY + (a.x + a.y) / 2) - climb };
}

/** Texto en un globo, sin salirse de la escena. */
function tag(p, txt, x, y, ink, line) { const w = txt.length * 4 + 7; x = Math.max(1, Math.min(W - w - 1, Math.round(x - w / 2))); y = Math.max(1, Math.round(y)); p.box(x, y, w, 11, '#07120c'); p.r(x + 1, y + 9, w - 2, 1, line); p.t(txt, x + 4, y + 3, ink); }

/** Flecha de «esto se pulsa». */
function arrow(p, x, b) { p.r(x - 4, b - 1, 9, 3, C.k); p.r(x - 3, b + 1, 7, 2, C.k); p.r(x - 2, b + 2, 5, 2, C.k); p.r(x - 1, b + 3, 3, 2, C.k); p.r(x - 3, b, 7, 1, C.y); p.r(x - 2, b + 1, 5, 1, C.y); p.r(x - 1, b + 2, 3, 1, C.y); p.r(x, b + 3, 1, 1, C.y); }
export const YOU = t('Vestir', 'Dress up');

/** La habitación sin muebles: se pinta una vez por cada combinación de luz, hora y estado. */
const backdrop = memo((lit, ph, mood, carpet, extras) => layer(p => {
  if (!lit) p.c.filter = DIM;
  p.c.drawImage(room(carpet, extras), 0, 0); p.c.filter = 'none';
  p.top(24, WINDOW.y + 6, 0, 30, WINDOW.w, GLOW[ph]);
  if (lit) for (const m of [0, 5]) p.top(4 + m, 50 + m, 0, 34 - m * 2, 28 - m * 2, 'rgba(255, 220, 130, 0.13)');
  p.sign(SIGNS[mood][0], SIGN.x, SIGN.z, SIGN.w, SIGN.h, SIGNS[mood][1]);
}));

/**
 * `t`: reloj general. `age`: segundos del estado actual. `hot`: objeto señalado. `hints`: enseñar qué se pulsa.
 * `petted`: segundos desde la última caricia al gato. `say`: lo que dice el personaje. `made`: el commit recién hecho.
 */
export function draw(ctx, s) {
  const { t, age, mood, now, season, actor, hot, hints, lampOn, trophies, petted, say, made } = s, p = new Iso(ctx), ph = phase(now.getHours());
  const lit = lampOn && mood !== 'asleep', dim = on => { ctx.filter = on && !lit ? DIM : 'none'; };
  ctx.drawImage(sky(ph), 0, 0); clouds(p, t, ph);
  ctx.drawImage(city(ph, season), 0, 0); alive(p, t, ph, season);
  ctx.drawImage(backdrop(lit, ph, mood, rug().id, extras()), 0, 0);
  p.sign(`${String(now.getHours()).padStart(2, '0')}${wave(t) ? ':' : ' '}${String(now.getMinutes()).padStart(2, '0')}`, CLOCK.x, CLOCK.z, CLOCK.w, CLOCK.h, C.A);

  hang(p, season, t); if (extras().includes('neon')) neon(p, t, lit);
  const who = person(s); you = [who.px, who.py - 41, who.flip]; const all = items(lit, Math.min(3, trophies && 1 + Math.floor(trophies / 8)), season, extras());
  const scene = all.map(it => [it.key, () => {
    dim(true); ctx.drawImage(it.cv, 0, 0); dim(false);
    if (it.id === 'prop') propLive(p, season, t);
    if (it.id === hot) ctx.drawImage(it.halo, 0, 0);
    if (it.id === 'desk' && mood !== 'asleep') p.pasteX(screen(mood, t, age), SCREEN.x, SCREEN.y, SCREEN.z);
    live(p, it.id, t, mood);
    if (it.id === 'board') for (let i = 0; i < Math.min(s.commits, 5); i++) p.left(96, 46, 22 - i * 2, [9, 6, 11, 7, 10][i], 1, [C.C, C.R, C.G][i % 3]); // una raya por commit de hoy
    if (it.id === 'coffee' && actor.is('coffee')) for (let i = 0; i < 3; i++) p.r(sx(11, 76) + wave(t * 2 + i), sy(11, 76, 31) - (t * 6 + i * 4) % 11, 1, 2, C.w);
    if (it.id === 'cat') {
      const cx = sx(97, 75), cy = sy(97, 75, 3), up = petted < 4 || (mood !== 'idle' && mood !== 'asleep') || actor.is('cat');
      if (up) cat(p, cx - 6, cy + 3, wave(t * 1.5) ? 'sit' : 'sit2'); else { cat(p, cx - 7, cy + 4, 'sleep'); const z = t % 4; if (z < 2) p.t('Z', cx + 7 + z, cy - 9 - z * 4, C.w); }
      if (petted < 2) for (let i = 0; i < 3; i++) if (petted > i * 0.25) p.spr('heart', cx - 8 + i * 7 + wave(petted * 4 + i), cy - 15 - petted * 6 - (i % 2) * 4);
    }
  }]);
  scene.push([depth(59, 24) - 1, () => { dim(true); ctx.drawImage(chairs[0], 0, 0); dim(false); }], [depth(59, 24) + 1, () => { dim(true); ctx.drawImage(chairs[1], 0, 0); dim(false); }]);
  scene.push([depth(actor.x, actor.y), () => {
    if (who.lying) { dim(true); ctx.drawImage(who.asleep ? tucked[wave(t * 0.6)] : inBed(outfit()).body, 0, 0); dim(false); }
    if (!actor.seated && actor.dock !== 'bed') { p.r(who.px - 6, who.py - 1, 12, 3, 'rgba(5, 10, 7, 0.35)'); p.r(who.px - 4, who.py - 2, 8, 5, 'rgba(5, 10, 7, 0.35)'); }
    ctx.save(); ctx.translate(who.px, who.py - 41); if (who.flip) ctx.scale(-1, 1);
    if (hot === 'you') { const g = glow.getContext('2d'); g.globalCompositeOperation = 'copy'; g.drawImage(body, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = C.y; g.fillRect(0, 0, 34, 46); for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.drawImage(glow, i - 17, j); }
    ctx.drawImage(body, -17, 0); ctx.restore();
  }]);
  scene.sort((a, b) => a[0] - b[0]).forEach(([, paint]) => paint());

  if (who.asleep) for (let i = 0; i < 3; i++) { const z = (t * 0.6 + i) % 3; p.t('Z', who.px + 9 + z * 5, who.py - 28 - z * 7, C.w); }
  if (mood === 'passed') for (const [x, y, v, col] of CONFETTI) { const fall = y - 60 + v * age; if (fall > 0 && fall < H) p.r(x + Math.sin(age * 4 + y) * 3, fall, 2, wave(age * 6 + x) + 1, col); }

  // Qué se puede pulsar: flechas al acercar el ratón, y nombre y contorno en lo señalado
  for (const it of all) if (LABELS[it.id]) {
    const x = Math.round(it.box[0] + it.box[2] / 2), y = it.box[1];
    if (it.id === hot) tag(p, LABELS[it.id], x, y - 14, C.w, C.y);
    else if (hints) arrow(p, x, y - 7 - wave(t * 2.5 + x));
  }
  const hx = who.px, hy = who.py - (who.lying ? 26 : 44);
  if (hot === 'you') tag(p, YOU, hx, hy - 12, C.w, C.y); else if (hints && !say) arrow(p, hx, hy - 5 - wave(t * 2.5));
  if (made) commit(p, made);
  if (say) tag(p, say, who.px, who.py - 42, C.w, C.n);
}

/** Aviso de logro nuevo, en la esquina que la habitación deja libre. `age`: segundos que lleva en pantalla. */
export function banner(ctx, name, age, title = t('LOGRO', 'ACHIEVEMENT')) {
  const p = new P(ctx), x = 3 + Math.min(0, Math.round(age * 400) - 100);
  p.box(x, 3, Math.max(name.length, title.length) * 4 + 25, 20, '#07120c', C.a, C.a); p.spr('trophy', x + 5, 8); p.t(title, x + 20, 6, C.A); p.t(name, x + 20, 14, C.y);
}
