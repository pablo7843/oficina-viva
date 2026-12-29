// Las medallas de los logros. Cada logro de src/awards.rs tiene aquí su dibujo, por su nombre.
import { C, P } from './kit.js';
import { paint } from './figure.js';

const INK = { q: '#e23a4e', Q: '#a81c34', o: '#e0803a', O: '#a8481c', g: '#ffc233', G: '#ffe890', z: '#b8782a', i: '#3d7ab8', I: '#25527f', u: '#8a97a3', U: '#4b5863', x: '#2a3338', B: '#7a4a22', b: '#cf9a55', l: '#eec48a', e: '#2f8a4a' };
const ART = {
  floppy: ['kkkkkkkkkk.', 'kikwwwukikk', 'kikwwwukiik', 'kikwwwwkiik', 'kiiiiiiiiik', 'kikkkkkkkik', 'kikwwwwwkik', 'kikwqqqwkik', 'kikwwwwwkik', 'kikwqqwwkik', 'kkkkkkkkkkk'],
  box: ['..kkkkkkkk.', '..kqkwwkqqk', '.kkkkkkkkqk', '.kgkwwkggkk', 'kkkkkkkkgkk', 'kikwwkiikkk', 'kikwwkiiikk', 'kiiiiiiiikk', 'kikwwwwkik.', 'kikwqqwkik.', 'kkkkkkkkkk.'],
  archive: ['.kkkkkkkkk.', '.kuuuuuuUk.', '.kukwwkuUk.', '.kuukkuuUk.', '.kkkkkkkkk.', '.kuuuuuuUk.', '.kukwwkuUk.', '.kuukkuuUk.', '.kkkkkkkkk.', '.kuuwwuuUk.', '.kkkkkkkkk.'],
  servers: ['kkkkkkkkkkk', 'kUUUUUUUUUk', 'kUnUcUkkkUk', 'kkkkkkkkkkk', 'kUUUUUUUUUk', 'kUnUnUkkkUk', 'kkkkkkkkkkk', 'kUUUUUUUUUk', 'kUyUcUkkkUk', 'kkkkkkkkkkk', '.kk.....kk.'],
  week: ['...........', 'k....k....k', 'kk..kGk..kk', 'kGkkGgGkkGk', 'kGgGgggGgzk', 'kGgggggggzk', 'kGrgggggczk', 'kGgggggggzk'.replace(' ', ''), 'kzzzzzzzzzk', '.kkkkkkkkk.'],
  early: ['.....y.....', '.y...y...y.', '..y.....y..', '....kkk....', '...kGGGk...', '..kGggggk..', 'yykGgggzkyy', '..kggggzk..', 'kkkkkkkkkkk', '.eeeeeeeee.', '..eeeeeee..'],
  owl: ['kk.......kk', 'kBkkkkkkkBk', 'kBBBBBBBBBk', 'kBGGkBkGGBk', 'kBGkGBGkGBk', 'kBGGGoGGGBk', 'kBBBBoBBBBk', 'kBlblblblBk', 'kBblblblbBk', '.kBblblbBk.', '..kkkkkkk..'],
  green: ['.........kk', '........knk', '.......knLk', 'kk....knLk.', 'knk..knLk..', 'knLkknLk...', '.knLnLk....', '..knLk.....', '...kk......'],
  lights: ['..kkkkkkk..', '..kUUUUUk..', '..kUqqqUk..', '..kUQqqUk..', '..kUUUUUk..', '..kUgggUk..', '..kUzggUk..', '..kUUUUUk..', '..kUnnnUk..', '..kUnLnUk..', '..kkkkkkk..'],
  unstoppable: ['....kk.....', '...kqk.....', '..kqqk.k...', '..kqqqkqk..', '.kqqoqqqk..', '.kqoooqqqk.', 'kqqogoooqk.', 'kqoggGgoqk.', 'kqogGGgoqk.', '.kqoGGoqk..', '..kkkkkk...'],
  untouchable: ['.....k.....', '..kkkikkk..', 'kkiiiiiiikk', 'kiiiwwiiiIk', 'kiiiwwiiiIk', 'kiwwwwwwiIk', 'kiwwwwwwiIk', '.kiiwwiiIk.', '.kiiwwiIIk.', '..kiiiIIk..', '...kkkkk...'],
  bug: ['..k.....k..', '...k...k...', '...kkkkk...', 'k.kkwkwkk.k', '.kkqqkqqkk.', '..kqkkkqk..', 'kkqqqkqqqkk', '..kkqkqkk..', '.kkqqkqqkk.', 'k..kqkqk..k', '....kkk....'],
  comeback: ['.....k.....', '....knk....', '...knLnk...', '..knnLnnk..', '.knnnLnnnk.', '.kkkkLnkkk.', '....kLnk...', '....kLnk...', '.kkkkLnk...', 'kLLLLnnk...', '.kkkkkk....'],
  lives: ['kk.......kk', 'kxk.....kxk', 'kxPk...kPxk', 'kxxxkkkxxxk', 'kxxxxxxxxxk', 'kxnkxxxnkxk', 'kxnkxxxnkxk', 'kxxxxPxxxxk', '.kxxxxxxxk.', '..kkkkkkk..'],
  parcel: ['.kkkkkkkkk.', 'kllllllllbk', 'klllwwlllbk', 'kkkkwwkkkkk', 'kbbbwwbbbBk', 'kbbbwwbbbBk', 'kbbbbbbbbBk', 'kbwwwbbbbBk', 'kbwkwbbbbBk', 'kkkkkkkkkkk'],
  courier: ['....kkkkkkk', '....kwwwwwk', '.kkkkwwqqwk', 'kqqqkwwwqwk', 'kqckkwwqqwk', 'kqcckwwwwwk', 'kqqqkqqqqqk', 'kgqqqqqqqqk', 'kkkkkkkkkkk', '.kwk...kwk.', '..k.....k..'],
  mail: ['...........', 'kkkkkkkkkkk', 'kwwwwwwwwwk', 'kskwwwwwksk', 'kwskwwwkswk', 'kwwskkkswwk', 'kwwwsqswwwk', 'kwwswwwswwk', 'kwswwwwwswk', 'kkkkkkkkkkk'],
  brick: ['kkkkkkkkkkk', 'kqqqkqqqqqk', 'kQQQkQQQQQk', 'kkkkkkkkkkk', 'kqqqqqkqqqk', 'kQQQQQkQQQk', 'kkkkkkkkkkk', 'kqqkqqqqkqk', 'kQQkQQQQkQk', 'kkkkkkkkkkk'],
  builder: ['...........', '....kkk....', '..kkGgGkk..', '.kGgGgGggk.', '.kGgGgGgzk.', 'kGggGgGggzk', 'kGggGgGggzk', 'kgggggggzzk', 'kkkkkkkkkkk', 'kGGGGGGGGzk', '.kkkkkkkkk.'],
  done: ['..kkkkkkk..', 'kkkGgggzkkk', 'kgkGgggzkgk', 'kgkGgggzkgk', '.kkGgggzkk.', '...kgggk...', '....kgk....', '....kgk....', '...kgggk...', '..kBBBBBk..', '..kkkkkkk..'],
  cuddles: ['.kkk...kkk.', 'kqqqk.kqqqk', 'kqwqqkqqqqk', 'kqwqqqqqqqk', 'kqqqqqqqqQk', '.kqqqqqqQk.', '..kqqqqQk..', '...kqqQk...', '....kQk....', '.....k.....'],
  coffee: ['...w..w....', '..w..w.....', '...w..w....', '.kkkkkkkk..', 'kwBBBBBBwkk', 'kwwwwwwwskk', 'kwwqqwwwsk.', 'kwwqqwwwskk', '.kwwwwwskk.', '.kkkkkkkk..', 'ksssssssssk'],
};
/** Un calendario con lo que lleves marcado. */
const month = (p, txt, marks) => { p.box(6, 6, 13, 13, C.w); p.r(7, 7, 11, 3, C.r); p.r(9, 5, 1, 3, C.k); p.r(15, 5, 1, 3, C.k); p.tc(txt, 13, 12, '#1f3a5a'); if (marks) for (let i = 0; i < 3; i++) p.r(8 + i * 4, 17, 2, 1, C.G); };

/** Medalla de 24×30: la cinta, el canto y el dibujo. */
export function medal(id, done) {
  const cv = Object.assign(document.createElement('canvas'), { width: 24, height: 30, ariaHidden: 'true' }), p = new P(cv.getContext('2d')), k = Math.max(1, Math.round(2.2 * devicePixelRatio)) / devicePixelRatio;
  cv.style.width = `${24 * k}px`; cv.style.height = `${30 * k}px`;
  if (done) for (const s of [0, 1]) { p.r(4 + s * 9, 17, 7, 13, C.k); p.r(5 + s * 9, 17, 5, 12, s ? '#a81c34' : '#e23a4e'); p.r(5 + s * 9, 17, 1, 11, s ? '#d8384c' : '#ff8a96'); p.r(7 + s * 9, 27, 1, 3, C.k); p.c.clearRect(7 + s * 9, 29, 1, 1); }
  p.disc(12, 12, 11, C.k); p.disc(12, 12, 10, done ? '#b8782a' : '#33404a'); p.disc(12, 11, 9, done ? '#ffc233' : '#4b5863'); p.disc(12, 12, 8, done ? '#fff0c0' : '#1b2a33');
  if (id === 'habit') month(p, '3', true); else if (id === 'month') month(p, '30'); else paint(p, ART[id], Math.round(12 - ART[id][0].length / 2) + 1, Math.round(12.5 - ART[id].length / 2), INK);
  if (done) for (const [x, y] of [[5, 6], [6, 5], [6, 6]]) p.r(x, y, 1, 1, C.w);
  return cv;
}
export const MEDALS = [...Object.keys(ART), 'habit', 'month'];
