// node tests/diff.check.mjs — cada línea del diff cae en su fila y con su número.
import assert from 'node:assert/strict';
import { parse } from '../ui/diff.js';
const head = 'diff --git a/x b/x\nindex 1..2 100644\n--- a/x\n+++ b/x\n';
assert.deepEqual(parse(`${head}@@ -3,3 +3,4 @@ fn main()\n igual\n---- era un título\n+++ más\r\n+\n fin\n\\ No newline at end of file\n`), [
  ['hunk', '', '', 'fn main()'], ['same', 3, 3, 'igual'], ['del', 4, '', '--- era un título'], ['add', '', 4, '++ más'], ['add', '', 5, ''], ['same', 5, 6, 'fin'], ['note', '', '', 'Sin salto de línea al final'],
]);
assert.deepEqual(parse(`${head}@@ -0,0 +1 @@\n+a\n${head}@@ -9 +9 @@\n-b\n`).map(r => r.slice(0, 3)), [['hunk', '', ''], ['add', '', 1], ['hunk', '', ''], ['del', 9, '']]);
assert.match(parse('diff --git a/x b/x\nBinary files a/x and b/x differ\n')[0][3], /binario/);
assert.match(parse('diff --git a/x b/y\nsimilarity index 100%\nrename from x\nrename to y\n')[0][3], /nombre/);
assert.equal(parse('').length, 1);
console.log('diff: ok');
