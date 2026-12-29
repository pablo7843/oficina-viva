// Puntos y decoración: qué se desbloquea, con cuántos puntos y qué está puesto. Los puntos los cuenta src/awards.rs.
import { t } from './lang.js';
import { C } from './kit.js';

/** `kind`: de una misma clase solo hay uno puesto; los de `extra` se ponen y se quitan sueltos. */
export const DECOR = [
  { id: 'green', kind: 'hoodie', name: t('Sudadera verde', 'Green hoodie'), points: 0, look: { H: C.H, h: C.h, light: '#3c8560' } },
  { id: 'violet', kind: 'rug', name: t('Alfombra morada', 'Purple rug'), points: 0, look: ['#3a2570', '#6b46b8', '#4a2f86', '#5a3aa0'] },
  { id: 'blue', kind: 'hoodie', name: t('Sudadera azul', 'Blue hoodie'), points: 25, look: { H: '#35608a', h: '#1d3a58', light: '#4a7eb3' } },
  { id: 'poster', kind: 'extra', name: t('Póster', 'Poster'), points: 60 },
  { id: 'forest', kind: 'rug', name: t('Alfombra verde', 'Green rug'), points: 100, look: ['#174428', '#3f9b5c', '#1f5a38', '#2f7a45'] },
  { id: 'beanbag', kind: 'extra', name: t('Puf', 'Beanbag'), points: 150 },
  { id: 'red', kind: 'hoodie', name: t('Sudadera roja', 'Red hoodie'), points: 220, look: { H: '#a8324a', h: '#611a2a', light: '#cf4a64' } },
  { id: 'sea', kind: 'rug', name: t('Alfombra azul', 'Blue rug'), points: 300, look: ['#1d3a58', '#4a7eb3', '#27507a', '#35608a'] },
  { id: 'arcade', kind: 'extra', name: t('Máquina recreativa', 'Arcade machine'), points: 400 },
  { id: 'purple', kind: 'hoodie', name: t('Sudadera morada', 'Purple hoodie'), points: 550, look: { H: '#6b4a94', h: '#3b2857', light: '#8a64ba' } },
];
/** Lo siguiente por desbloquear; `undefined` si ya está todo. */
export const next = points => DECOR.find(d => d.points > points);
export const unlocked = (before, now) => DECOR.filter(d => d.points > before && d.points <= now);

const KEY = 'oficina-decoracion', store = globalThis.window && window.localStorage;
const read = () => { try { const ids = JSON.parse(store?.getItem(KEY)); return Array.isArray(ids) ? ids : []; } catch { return []; } };
const on = new Set(read().filter(id => DECOR.some(d => d.id === id)));

/** El aspecto elegido de una clase; sin elegir, el primero. */
const chosen = kind => DECOR.find(d => d.kind === kind && d.points && on.has(d.id)) ?? DECOR.find(d => d.kind === kind);
export const hoodie = () => chosen('hoodie'), rug = () => chosen('rug');
export const has = id => { const d = DECOR.find(x => x.id === id); return d.kind === 'extra' ? on.has(id) : chosen(d.kind) === d; };
/** Los extras puestos, en una palabra que sirve de clave. */
export const extras = () => DECOR.filter(d => d.kind === 'extra' && on.has(d.id)).map(d => d.id).join(' ');
export function wear(id) {
  const d = DECOR.find(x => x.id === id), was = on.has(id);
  if (d.kind !== 'extra') for (const other of DECOR) if (other.kind === d.kind) on.delete(other.id);
  if (d.kind === 'extra' && was) on.delete(id); else on.add(id);
  store?.setItem(KEY, JSON.stringify([...on]));
}

/** Lo que va de día: los totales menos los que había al empezarlo. `saved`: lo último que se guardó. */
export function sinceMorning(saved, day, totals) {
  const start = saved?.day === day && Array.isArray(saved.totals) ? saved : { day, totals };
  return { start, today: totals.map((n, i) => Math.max(0, n - (start.totals[i] ?? n))) };
}
