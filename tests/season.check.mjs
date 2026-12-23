// node tests/season.check.mjs — cada fecha cae en su época, también en los bordes y al cambiar de año.
import assert from 'node:assert/strict';
import { season } from '../ui/season.js';
const on = (m, d) => season(new Date(2026, m - 1, d));
for (const [m, d, want] of [[12, 1, 'christmas'], [12, 31, 'christmas'], [1, 1, 'christmas'], [1, 6, 'christmas'], [1, 7, 'winter'], [3, 20, 'winter'], [3, 21, 'spring'], [6, 20, 'spring'], [6, 21, 'summer'], [9, 10, 'summer'], [9, 11, 'autumn'], [10, 14, 'autumn'], [10, 15, 'halloween'], [11, 2, 'halloween'], [11, 3, 'autumn'], [11, 30, 'autumn']]) assert.equal(on(m, d), want, `${d}/${m}`);
console.log('season: ok');
