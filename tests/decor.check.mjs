// node tests/decor.check.mjs
import assert from 'node:assert/strict';
import { chosen, DECOR, extras, has, isOpen, KINDS, next, of, sinceMorning, stopTrying, trying, wear } from '../ui/decor.js';

assert.equal(new Set(DECOR.map(d => d.id)).size, DECOR.length, 'nombres sin repetir');
for (const k of KINDS) assert.equal(of(k.id)[0].points, 0, `${k.id}: lo primero es gratis`);
assert.equal(next(0).points, Math.min(...DECOR.map(d => d.points).filter(Boolean))); assert.equal(next(1e6), undefined, 'lo que es premio de un logro no se compra');
const crown = DECOR.find(d => d.id === 'crown'); assert.ok(!isOpen(crown, 1e6, new Set()) && isOpen(crown, 0, new Set(['week'])));

// Una sudadera cada vez; los muebles, sueltos.
assert.equal(chosen('hoodie').id, 'green'); wear('blue'); assert.ok(has('blue') && !has('green')); wear('green'); assert.ok(has('green') && !has('blue'));
wear('arcade'); wear('poster'); assert.equal(extras(), 'poster arcade'); wear('arcade'); assert.equal(extras(), 'poster');

// Lo que no es tuyo se prueba, y al salir vuelve lo de antes.
wear('red', false); wear('arcade', false); assert.equal(chosen('hoodie').id, 'red'); assert.ok(has('arcade')); assert.equal(trying().length, 2);
wear('arcade', false); assert.ok(!has('arcade'), 'probar otra vez lo quita'); stopTrying(); assert.equal(chosen('hoodie').id, 'green'); assert.deepEqual(trying(), []);
wear('red', false); wear('blue'); assert.equal(chosen('hoodie').id, 'blue'); assert.deepEqual(trying(), []);

// El día empieza en cero y cuenta desde los totales de la mañana.
let r = sinceMorning(null, 'lunes', [10, 2]); assert.deepEqual(r.today, [0, 0]);
r = sinceMorning(r.start, 'lunes', [13, 3]); assert.deepEqual(r.today, [3, 1]);
assert.deepEqual(sinceMorning(r.start, 'martes', [13, 3]).today, [0, 0]);
assert.deepEqual(sinceMorning(r.start, 'lunes', [0, 0]).today, [0, 0], 'si los logros se pierden, nunca negativo');
console.log('decoración: ok');
