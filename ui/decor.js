// Puntos, ropa y decoración: qué hay, cómo se consigue y qué está puesto. Los puntos y los logros los cuenta src/awards.rs.
import { t } from './lang.js';

/** Lo que se elige, en orden. De cada cosa hay siempre una puesta; los de `extra` se ponen y se quitan sueltos. `view`: en qué pantalla sale. */
export const KINDS = [
  { id: 'hat', view: 'me', name: t('Cabeza', 'Head') }, { id: 'eyes', view: 'me', name: t('Ojos', 'Eyes') }, { id: 'face', view: 'me', name: t('Gafas', 'Glasses') },
  { id: 'hoodie', view: 'me', name: t('Sudadera', 'Hoodie') }, { id: 'print', view: 'me', name: t('Dibujo', 'Print') }, { id: 'neck', view: 'me', name: t('Cuello', 'Neck') },
  { id: 'legs', view: 'me', name: t('Pantalón', 'Trousers') }, { id: 'shoes', view: 'me', name: t('Zapatillas', 'Shoes') },
  { id: 'cat', view: 'room', name: t('Gato', 'Cat') }, { id: 'rug', view: 'room', name: t('Alfombra', 'Rug') }, { id: 'wall', view: 'room', name: t('Pared', 'Wall') },
];
const hoodies = (H, h, l) => ({ H, h, l }), legs = (J, j) => ({ J, j }), shoes = (w, v) => ({ w, v });
const none = es => t(es, 'None');
/** [id, nombre, puntos o logro que lo desbloquea, aspecto]. Lo primero de cada clase es lo que hay de entrada. */
const LIST = {
  hat: [['season', t('Según la época', 'Seasonal'), 0], ['bare', none('Nada'), 0], ['headphones', t('Auriculares', 'Headphones'), 15], ['cap', t('Gorra', 'Cap'), 40], ['ears', t('Orejas de gato', 'Cat ears'), 90], ['wool', t('Gorro de lana', 'Woolly hat'), 130], ['wizard', t('Sombrero de mago', 'Wizard hat'), 260], ['helmet', t('Casco de obra', 'Hard hat'), 'builder'], ['courier', t('Gorra de reparto', 'Delivery cap'), 'courier'], ['crown', t('Corona', 'Crown'), 'week']],
  eyes: [['lime', t('Verdes', 'Green'), 0, '#2bff6a'], ['sky', t('Azules', 'Blue'), 0, '#66ccff'], ['amber', t('Ámbar', 'Amber'), 20, '#ffc233'], ['rose', t('Rosas', 'Pink'), 70, '#ff8ad0'], ['fire', t('Rojos', 'Red'), 160, '#ff4057']],
  face: [['clear', none('Ninguna'), 0], ['glasses', t('Redondas', 'Round'), 30], ['shades', t('De sol', 'Sunglasses'), 95], ['cinema', t('De cine 3D', '3D cinema'), 110], ['visor', t('Visor', 'Visor'), 350]],
  hoodie: [['green', t('Verde', 'Green'), 0, hoodies('#2f6b4d', '#1b4432', '#4b8f6b')], ['black', t('Negra', 'Black'), 0, hoodies('#3a434c', '#20262c', '#59656f')], ['blue', t('Azul', 'Blue'), 25, hoodies('#35608a', '#1d3a58', '#5a8cc0')], ['pink', t('Rosa', 'Pink'), 120, hoodies('#c46a94', '#7d3a5c', '#e898bc')], ['orange', t('Naranja', 'Orange'), 180, hoodies('#c8682a', '#7d3a14', '#ee9450')], ['red', t('Roja', 'Red'), 220, hoodies('#a8324a', '#611a2a', '#d85870')], ['purple', t('Morada', 'Purple'), 280, hoodies('#6b4a94', '#3b2857', '#9470c4')], ['cream', t('Crema', 'Cream'), 420, hoodies('#d8ccb0', '#a08e6c', '#f6eed8')]],
  print: [['plain', none('Ninguno'), 0], ['code', t('Código', 'Code'), 10], ['love', t('Corazón', 'Heart'), 50], ['bolt', t('Rayo', 'Bolt'), 140], ['fork', t('Rama de Git', 'Git branch'), 200]],
  neck: [['free', none('Nada'), 0], ['scarf', t('Bufanda roja', 'Red scarf'), 80], ['stripes', t('Bufanda a rayas', 'Striped scarf'), 240], ['medal', t('Medalla', 'Medal'), 'untouchable']],
  legs: [['jeans', t('Vaquero', 'Jeans'), 0, legs('#35486a', '#212f48')], ['dark', t('Negro', 'Black'), 0, legs('#2a2e34', '#181b1f')], ['sand', t('Beis', 'Beige'), 45, legs('#b89a68', '#866c42')], ['army', t('Verde militar', 'Army green'), 105, legs('#5f6a3a', '#3e4724')], ['pyjama', t('De pijama', 'Pyjama'), 170, { ...legs('#7fa8d8', '#4a6ea0'), check: '#f4fff2' }]],
  shoes: [['white', t('Blancas', 'White'), 0, shoes('#f4fff2', '#a5b5ab')], ['ruby', t('Rojas', 'Red'), 55, shoes('#ff4057', '#8f1d2f')], ['sun', t('Amarillas', 'Yellow'), 115, shoes('#ffe66d', '#b8862a')], ['neonled', t('Con luces', 'Light-up'), 210, { ...shoes('#f4fff2', '#2bff6a'), blink: ['#2bff6a', '#66ccff', '#ff8ad0'] }]],
  cat: [['soot', t('Negro', 'Black'), 0, { x: '#2a3338', X: '#3b474e', e: '#2bff6a' }], ['smoke', t('Gris', 'Grey'), 75, { x: '#8a98a0', X: '#66747c', e: '#ffe66d', y: '#c8d2d6' }], ['snow', t('Blanco', 'White'), 150, { x: '#f4f2ea', X: '#cfd2cc', e: '#66ccff' }], ['siam', t('Siamés', 'Siamese'), 320, { x: '#ecdcc0', X: '#cdb890', e: '#66ccff', E: '#5a4030', M: '#5a4030' }], ['ginger', t('Naranja', 'Ginger'), 'cuddles', { x: '#f09a44', X: '#c86a1e', e: '#2f7a45', y: '#ffe2b8' }]],
  rug: [['violet', t('Morada', 'Purple'), 0, ['#3a2570', '#6b46b8', '#4a2f86', '#5a3aa0']], ['forest', t('Verde', 'Green'), 100, ['#174428', '#3f9b5c', '#1f5a38', '#2f7a45']], ['brick', t('Roja', 'Red'), 190, ['#5a1a22', '#d8a657', '#8f2d38', '#a83a46']], ['sea', t('Azul', 'Blue'), 300, ['#1d3a58', '#4a7eb3', '#27507a', '#35608a']]],
  wall: [['wood', none('Nada'), 0], ['poster', t('Póster del cohete', 'Rocket poster'), 60], ['feline', t('Póster del gato', 'Cat poster'), 135], ['neon', t('Neón', 'Neon sign'), 380]],
  extra: [['keyboard', t('Teclado con luces', 'RGB keyboard'), 65], ['beanbag', t('Puf', 'Beanbag'), 150], ['aquarium', t('Acuario', 'Fish tank'), 250], ['screen', t('Segunda pantalla', 'Second screen'), 330], ['arcade', t('Máquina recreativa', 'Arcade machine'), 400]],
};
export const DECOR = Object.entries(LIST).flatMap(([kind, list]) => list.map(([id, name, cost, look]) => ({ id, kind, name, look, ...(typeof cost === 'string' ? { award: cost, points: Infinity } : { points: cost }) })));
export const of = kind => DECOR.filter(d => d.kind === kind);
const find = id => DECOR.find(d => d.id === id);

/** `earned`: los logros conseguidos. */
export const isOpen = (d, points, earned) => (d.award ? earned.has(d.award) : d.points <= points);
/** Lo más barato que queda por desbloquear con puntos; `undefined` si ya no queda nada. */
export const next = points => DECOR.filter(d => !d.award && d.points > points).sort((a, b) => a.points - b.points)[0];

const KEY = 'oficina-decoracion', store = globalThis.window && window.localStorage;
const read = () => { try { const ids = JSON.parse(store?.getItem(KEY)); return Array.isArray(ids) ? ids : []; } catch { return []; } };
const on = new Set(read().filter(find));
/** Lo que se está probando sin tenerlo: se ve, pero no se guarda. Clave: la clase o, en los extras, su nombre. */
const trial = new Map();

/** Lo puesto de una clase. */
export const chosen = kind => find(trial.get(kind)) ?? DECOR.find(d => d.kind === kind && on.has(d.id)) ?? of(kind)[0];
export const has = id => { const d = find(id); return d.kind === 'extra' ? trial.has(id) || on.has(id) : chosen(d.kind) === d; };
export const trying = () => [...trial.values()].map(find);
export const stopTrying = () => trial.clear();
/** Ponerse algo. Lo que aún no es tuyo (`open` falso) solo se prueba. */
export function wear(id, open = true) {
  const d = find(id), extra = d.kind === 'extra', key = extra ? id : d.kind;
  if (!open) { if (extra && trial.has(id)) trial.delete(id); else trial.set(key, id); return; }
  trial.delete(key);
  if (extra) { if (!on.delete(id)) on.add(id); } else { for (const other of of(d.kind)) on.delete(other.id); on.add(id); }
  store?.setItem(KEY, JSON.stringify([...on]));
}

export const rug = () => chosen('rug');
/** Los muebles sueltos y lo de la pared, en una palabra que sirve de clave. */
export const extras = () => [chosen('wall').id, ...of('extra').filter(d => has(d.id)).map(d => d.id)].join(' ');
/** Colores del muñeco, por letra del dibujo. */
export const dye = () => ({ ...chosen('hoodie').look, ...chosen('legs').look, ...chosen('shoes').look });
/** Cambia si cambia la ropa. */
export const outfit = () => ['hoodie', 'legs', 'shoes'].map(k => chosen(k).id).join(' ');

/** Lo que va de día: los totales menos los que había al empezarlo. `saved`: lo último que se guardó. */
export function sinceMorning(saved, day, totals) {
  const start = saved?.day === day && Array.isArray(saved.totals) ? saved : { day, totals };
  return { start, today: totals.map((n, i) => Math.max(0, n - (start.totals[i] ?? n))) };
}
