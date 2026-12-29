// node tests/branch-name.check.mjs
import assert from 'node:assert/strict';
import { clean } from '../ui/branch-name.js';
for (const [text, name] of [['Arreglo del menú', 'arreglo-del-menu'], ['  ¡Ñandú!  ', 'nandu'], ['feat/Modo noche', 'feat/modo-noche'], ['--a // -b/', 'a/b'], ['x..y.lock', 'x-y-lock'], ['¿?', ''], [`${'a'.repeat(59)} b`, 'a'.repeat(59)]]) assert.equal(clean(text), name);
