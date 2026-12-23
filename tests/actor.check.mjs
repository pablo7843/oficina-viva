// node tests/actor.check.mjs
import assert from 'node:assert/strict';
import { Actor, FOOT, SPOTS } from '../ui/actor.js';

const inside = (x, y) => Object.entries(FOOT).find(([, [fx, fy, w, d]]) => x > fx && x < fx + w && y > fy && y < fy + d)?.[0];

// Ningún camino entre dos sitios atraviesa un mueble (salvo la cama al acostarse).
for (const [a, from] of Object.entries(SPOTS)) for (const [b, to] of Object.entries(SPOTS)) for (let i = 0; i <= 100; i++) {
  const x = from.at[0] + (to.at[0] - from.at[0]) * i / 100, y = from.at[1] + (to.at[1] - from.at[1]) * i / 100;
  assert.equal(inside(x, y), undefined, `${a} -> ${b}`);
}

const run = (actor, seconds, mood) => { for (let i = 0; i < seconds * 30; i++) actor.update(1 / 30, mood); };

// Llega y se sienta donde toca, venga de donde venga, aunque le cambien los planes a medio camino.
for (const start of Object.keys(SPOTS)) {
  const a = new Actor(() => 0);
  a.visit(start); run(a, 1, 'idle'); run(a, 6, 'working');
  assert.ok(a.is('desk') && a.seated, `${start}: a trabajar`);
  assert.deepEqual([a.x, a.y], SPOTS.desk.seat);
  run(a, 8, 'asleep');
  assert.ok(a.is('bed') && a.seated, `${start}: a dormir`);
}

// Para celebrar se levanta, y después vuelve a su silla.
const a = new Actor(() => 0);
run(a, 1, 'working'); run(a, 2, 'passed');
assert.ok(!a.seated && !a.moving); assert.deepEqual([a.x, a.y], SPOTS.desk.at);
run(a, 2, 'working'); assert.ok(a.seated);

// Al levantarse sale por delante del asiento, no a través del respaldo.
const b = new Actor(() => 0); run(b, 8, 'asleep'); b.visit('coffee'); b.update(0.1, 'idle');
assert.equal(b.y, SPOTS.bed.seat[1]);

// Tampoco si cambia de idea mientras se está sentando o levantando.
for (const cut of [1.05, 1.15, 1.25, 1.35, 1.45, 1.6]) {
  const s = new Actor(() => 0); run(s, 1, 'working'); s.visit('bed'); run(s, cut, 'idle'); s.visit('coffee');
  for (let i = 0; i < 180; i++) { s.update(1 / 30, 'idle'); if (inside(s.x, s.y) === 'bed') assert.equal(s.y, SPOTS.bed.seat[1]); }
  assert.ok(s.is('coffee'));
}

// Al acabar de trabajar se va a la cama él solo.
const d = new Actor(() => 0); run(d, 7, 'working'); run(d, 12, 'idle'); assert.ok(d.is('bed') && d.seated);

// En descanso pasea sin quedarse atascado.
const seen = new Set(), c = new Actor(); for (let i = 0; i < 3000; i++) { run(c, 1, 'idle'); seen.add(c.spot); }
assert.deepEqual([...seen].sort(), Object.keys(SPOTS).sort());
console.log('actor: ok');
