// node tests/web.check.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Git, Stats } from '../web/git.js';
import { parse } from '../ui/diff.js';
import { lights } from '../ui/lights.js';
import { DECOR } from '../ui/decor.js';
import { MEDALS } from '../ui/medals.js';

let clock = Date.UTC(2026, 0, 10, 12); const git = new Git(() => clock), find = name => git.branches()[1].find(b => b[0] === name), all = () => git.changes()[1].map(f => f[1]);
const save = message => git.commit(git.here, all(), message), head = () => git.pending()[1];

// Empieza en una rama que no es la principal, con cambios que se pueden enseñar.
const start = git.here; assert.notEqual(start, 'main'); assert.ok(all().length);
for (let i = 0; i < 8; i++) { git.program(); for (const f of git.changes()[1]) { const rows = parse(git.changes(f[1])[3].Ok[0]); assert.ok(rows.some(r => r[0] === 'add' || r[0] === 'del') && !rows.some(r => r[0] === 'note'), f[1]); } }
assert.ok(find('pie-de-pagina')[7] && find('pedidos-por-voz')[8] > 21 && !find('carta-en-ingles')[3]);

// Commit, deshacer y subir. Lo subido no se deshace.
save('uno'); assert.deepEqual(all(), []); assert.equal(git.undo(start, head()), 'uno'); assert.ok(all().length);
save('dos'); assert.equal(git.pending()[4].length, 1); assert.ok(git.pending()[3]);
git.push(start, head()); assert.deepEqual(git.pending()[4], []); assert.throws(() => git.undo(start, head()), /ya está subido/);
assert.equal(lights(git.checks())[start], 'wait'); clock += 7000; assert.equal(lights(git.checks())[start], 'pass');

// Llega algo: no se ve hasta buscarlo, la subida se rechaza y se junta solo con todo guardado.
assert.equal(git.arrive(), start); assert.equal(find(start)[6], 0); git.program(); save('tres');
assert.throws(() => git.push(start, head()), /\[rejected\]/); git.fetch(); assert.equal(find(start)[6], 1);
git.program(); assert.throws(() => git.pull(start), /No he tocado nada/); save('cuatro'); assert.equal(git.pull(start), 1); assert.equal(find(start)[6], 0); assert.throws(() => git.undo(start, head()), /junta dos ramas/);
git.push(start, head());

// Ramas: lo pendiente viaja contigo, y solo se cierra lo terminado.
git.program(); const carried = all(); git.create(start, 'nueva'); assert.deepEqual(all(), carried); assert.throws(() => git.create('nueva', 'main'), /Ya hay/); assert.throws(() => git.create('nueva', 'main/x'), /choca/);
assert.throws(() => git.close(start), /No he cerrado/); assert.ok(git.accept(start) > 0); assert.ok(!find(start)[7]); git.fetch(); assert.ok(find(start)[7]); git.close(start); assert.equal(find(start)[3], false);
git.switchTo('nueva', 'carta-en-ingles'); assert.equal(git.here, 'carta-en-ingles');
assert.deepEqual(git.today(clock / 1000 - 3600)[0][1].Ok.sort(), ['cuatro', 'dos', 'tres']);

// Los mismos logros que la app, y puntos para desbloquear algo con el primer commit.
const stats = new Stats(); assert.deepEqual(stats.record('commit'), ['Primer disquete']); assert.equal(stats.tally()[0], 50); assert.deepEqual(stats.record('failed'), ['Le pasa a todos']); assert.deepEqual(stats.record('passed'), ['En verde', 'Remontada']);
const rust = readFileSync(new URL('../src/awards.rs', import.meta.url), 'utf8'); const flat = rust.replace(/\s+/g, ' ').replaceAll('( ', '('); assert.equal(stats.awards().length, [...flat.matchAll(/ award\("/g)].length);
for (const [name, how, , goal, id] of stats.awards()) { const at = flat.indexOf(`award("${id}", ("${name}"`), line = flat.slice(at, at + 260); assert.ok(at > 0 && line.includes(`("${how}"`) && line.includes(`), ${goal}, |s|`), name); assert.ok(MEDALS.includes(id), `falta la medalla de ${id}`); }
for (const d of DECOR) if (d.award) assert.ok(stats.awards().some(a => a[4] === d.award), `${d.id}: no hay logro ${d.award}`);
// Tres días seguidos con commits; el mismo día no cuenta dos veces.
const days = new Stats(); assert.deepEqual([[100, 12], [100, 7], [101, 3], [103, 12], [104, 12], [105, 12]].map(a => days.commitAt(...a).length), [0, 1, 1, 0, 0, 1]);

// La demo contesta a todo lo que pide la ventana.
const demo = readFileSync(new URL('../web/demo.js', import.meta.url), 'utf8');
for (const file of ['main', 'git', 'branches', 'board', 'wardrobe']) for (const [, name] of readFileSync(new URL(`../ui/${file}.js`, import.meta.url), 'utf8').matchAll(/invoke\('(\w+)'/g)) assert.match(demo, new RegExp(`\\b${name}:`), name);
console.log('web: ok');
