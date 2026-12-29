// node tests/decor.check.mjs
import assert from 'node:assert/strict';
import { DECOR, extras, has, hoodie, next, sinceMorning, unlocked, wear } from '../ui/decor.js';

assert.deepEqual(DECOR.map(d => d.points), DECOR.map(d => d.points).sort((a, b) => a - b), 'de menos a más puntos');
assert.equal(next(0).id, 'blue'); assert.equal(next(1e6), undefined);
assert.deepEqual(unlocked(24, 60).map(d => d.id), ['blue', 'poster']); assert.deepEqual(unlocked(60, 60), []);

// Una sudadera cada vez; los extras, sueltos.
assert.ok(has('green')); wear('blue'); assert.ok(has('blue') && !has('green') && hoodie().id === 'blue'); wear('green'); assert.ok(has('green') && !has('blue'));
wear('arcade'); wear('poster'); assert.equal(extras(), 'poster arcade'); wear('arcade'); assert.equal(extras(), 'poster');

// El día empieza en cero y cuenta desde los totales de la mañana.
let r = sinceMorning(null, 'lunes', [10, 2]); assert.deepEqual(r.today, [0, 0]);
r = sinceMorning(r.start, 'lunes', [13, 3]); assert.deepEqual(r.today, [3, 1]);
assert.deepEqual(sinceMorning(r.start, 'martes', [13, 3]).today, [0, 0]);
assert.deepEqual(sinceMorning(r.start, 'lunes', [0, 0]).today, [0, 0], 'si los logros se pierden, nunca negativo');
console.log('decoración: ok');
