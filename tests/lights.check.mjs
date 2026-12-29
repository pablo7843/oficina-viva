// node tests/lights.check.mjs
import assert from 'node:assert/strict';
import { lights } from '../ui/lights.js';

const run = (head_branch, head_sha, workflow_id, status, conclusion, from = 'a/b') => ({ head_branch, head_sha, workflow_id, status, conclusion, repository: { full_name: 'a/b' }, head_repository: { full_name: from } });
const read = (...workflow_runs) => lights(JSON.stringify({ workflow_runs }));
assert.deepEqual(read(run('main', '2', 1, 'completed', 'success'), run('main', '1', 1, 'completed', 'failure')), { main: 'pass' }, 'solo el último commit');
assert.deepEqual(read(run('x', '1', 1, 'completed', 'success'), run('x', '1', 2, 'in_progress', null)), { x: 'wait' });
assert.deepEqual(read(run('x', '1', 1, 'queued', null), run('x', '1', 2, 'completed', 'timed_out')), { x: 'fail' });
assert.deepEqual(read(run('x', '1', 1, 'completed', 'success'), run('x', '1', 1, 'completed', 'failure')), { x: 'pass' }, 'cuenta el último intento');
assert.deepEqual(read(run('main', '1', 1, 'completed', 'failure', 'otra/b')), {}, 'copias ajenas');
assert.deepEqual(read(run('constructor', '1', 1, 'completed', 'success')), { constructor: 'pass' });
assert.deepEqual(lights('{}'), {});
console.log('semáforo: ok');
