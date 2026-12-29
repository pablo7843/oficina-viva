// El edificio de las ramas: cada rama es una planta, los commits sin subir son cajas y main da a la calle. Git lo ejecuta src/git.rs.
import { t } from './lang.js';
import { C, P } from './kit.js';
import { hoodie } from './decor.js';
import { lights } from './lights.js';
import { clean } from './branch-name.js';

const { invoke } = window.__TAURI__.core;
const $ = s => document.querySelector(s);
const dialog = $('#branches'), list = $('#floors'), panel = $('#floor');
const street = $('#street'), road = new P(street.getContext('2d'));
const W = 150, H = 34, ROAD = 18, MAX_PARCELS = 5, PARKED = 30, OLD = 21; // `OLD`: días hasta que salen telarañas
street.width = W; street.height = ROAD;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const wait = ms => new Promise(r => setTimeout(r, reduced.matches ? 0 : ms));

let repo = '', changed = () => {}, busy = '';
const ci = {}; // semáforos de cada proyecto, los de la última vez que se buscó en GitHub
let rows = [], here = '', dirty = 0, out = null; // lo que cuenta Rust; `out`: lo que falta por subir de esta rama
let sel = '', cabin = '', mode = '', note = null, slide = 0, typed = ''; // planta señalada, dónde está el ascensor, pregunta abierta, aviso, cajas saliendo y nombre a medio escribir

const PUSHING = t('Subiendo…', 'Pushing…'), COLLECTING = t('Recogiendo…', 'Collecting…');
const el = (tag, props, ...inside) => { const e = Object.assign(document.createElement(tag), props); e.append(...inside); return e; };
const get = name => rows.find(r => r.name === name);
const many = n => `${n} ${n === 1 ? 'commit' : 'commits'}`;
const files = n => t(`${n} ${n === 1 ? 'archivo' : 'archivos'} sin guardar`, `${n} unsaved ${n === 1 ? 'file' : 'files'}`);
const server = () => { const place = out?.Ok?.[2]; return !place || place.startsWith('github.com/') ? 'GitHub' : t('el servidor', 'the server'); };

function person(p, x, y) { p.spr('stand', x, y - 6); p.spr('bodyF', x, y - 14, hoodie().look); p.spr('headF', x, y - 25, hoodie().look); }
function parcel(p, x, y, blue) { p.box(x, y - 8, 10, 8, ...(blue ? ['#66ccff', '#c4ecff', '#1f5f8f'] : ['#d8a657', '#f0c674', '#7a4a22'])); p.r(x + 4, y - 7, 2, 6, '#f4fff2'); }

// Cada rama tiene siempre el mismo color y el mismo mueble: salen de su nombre.
const WALLS = [['#2f6b4d', '#1b4432'], ['#35608a', '#1d3a58'], ['#6b4a94', '#3b2857'], ['#8a4a5c', '#502a36'], ['#7a6a35', '#463d1e'], ['#2f7a7a', '#1a4848']];
const FURNITURE = [
  (p, x, y) => { p.box(x + 5, y - 5, 8, 5, '#c86b3c'); p.disc(x + 8, y - 8, 2, C.n); p.disc(x + 11, y - 7, 1, C.G); }, // planta
  (p, x, y) => { p.r(x, y - 4, 20, 1, '#c8914f'); p.r(x + 1, y - 3, 1, 3, '#7a4a22'); p.r(x + 18, y - 3, 1, 3, '#7a4a22'); p.box(x + 5, y - 10, 10, 7, C.c); }, // mesa con pantalla
  (p, x, y) => { p.box(x, y - 8, 20, 6, C.p); p.box(x, y - 5, 20, 5, C.P, C.p); }, // sofá
  (p, x, y) => { p.r(x, y - 2, 18, 2, C.R); p.spr('catsleep', x + 2, y - 7); }, // gato en su cojín
  (p, x, y) => { p.box(x, y - 10, 18, 10, '#7d5128'); for (let i = 0; i < 7; i++) p.r(x + 2 + i * 2, y - 7, 1, 5, [C.r, C.c, C.y, C.n][i % 4]); }, // libros
];
const pick = (name, from, salt) => from[[...name].reduce((n, c) => (n * 31 + c.codePointAt(0)) >>> 0, salt) % from.length];
function cobweb(p) { for (let i = 0; i < 9; i++) { p.r(148 - i, i, 1, 1, C.s); if (i % 3 === 2) for (let j = 0; j <= i; j++) p.r(148 - j, i - j, 1, 1, C.s); } }
function paint(p, r) {
  const lit = r.here && cabin === r.name, wall = pick(r.name, WALLS, 7);
  p.r(0, 0, W, H, '#050a07'); p.r(1, 0, W - 2, H - 3, r.main ? (lit ? '#7d5128' : '#4d331b') : !r.local ? '#182334' : lit ? wall[0] : wall[1]);
  p.r(1, H - 3, W - 2, 3, '#8a5a2b'); p.r(1, H - 3, W - 2, 1, '#c8914f');
  p.r(4, 0, 20, H - 3, '#0b0f14'); p.r(13, 0, 1, H, '#5b6c62'); // hueco del ascensor
  if (cabin === r.name) { p.box(6, 3, 16, H - 6, '#a5b5ab', '#f4fff2', '#5b6c62'); p.r(8, 6, 12, 20, '#ffe66d'); p.r(13, 6, 1, 20, '#5b6c62'); }
  if (r.main) { // la puerta de la calle, con su toldo
    p.box(122, 6, 22, 25, '#66ccff'); p.r(132, 7, 2, 24, '#7a4a22');
    for (let i = 0; i < 26; i += 4) { p.r(120 + i, 3, 2, 4, '#ff4057'); p.r(122 + i, 3, 2, 4, '#f4fff2'); }
  } else {
    p.box(122, 6, 22, 14, lit ? '#ffe66d' : r.local ? '#1f5f8f' : '#0d1520'); p.r(132, 6, 2, 14, '#050a07');
    if (!r.local) { p.disc(130, 14, 2, '#66ccff'); p.disc(135, 13, 3, '#66ccff'); p.r(128, 14, 11, 3, '#66ccff'); } // solo está en la nube
    else if (r.done) p.spr('trophy', 128, 21);
    else pick(r.name, FURNITURE, 3)(p, 123, H - 3);
    if (light(r)) lamp(p, light(r)[0]);
    if (r.local && r.days >= OLD) cobweb(p);
  }
  if (lit) person(p, 29, H - 3);
  const mine = Math.min(r.ahead, MAX_PARCELS);
  for (let i = 0; i < Math.min(mine + r.behind, MAX_PARCELS); i++) parcel(p, 50 + i * 12 + (r.here && i < mine ? slide : 0), H - 3, i >= mine); // las azules están por recoger
}

const CI = { pass: [C.n, t('Las pruebas de GitHub han salido bien.', 'The checks on GitHub passed.'), t('pruebas bien', 'checks passed')], wait: [C.y, t('Las pruebas de GitHub están en marcha.', 'The checks on GitHub are running.'), t('pruebas en marcha', 'checks running')], fail: [C.r, t('Las pruebas de GitHub han fallado.', 'The checks on GitHub failed.'), t('pruebas mal', 'checks failed')] };
const light = r => CI[r.remote && ci[repo]?.[r.name]];
function lamp(p, on) { p.r(119, 21, 1, H - 24, C.S); p.box(117, 7, 5, 15, '#16202a'); [C.r, C.y, C.n].forEach((c, i) => p.r(118, 9 + i * 4, 3, 3, c === on ? c : '#33404c')); }

/** La calle, siempre a la vista, con la furgoneta que lleva y trae las cajas. */
let trip = 0;
function drawStreet(x = PARKED, load = 0) {
  const p = road, y = ROAD - 5, turn = Math.floor(x / 3) % 2;
  p.r(0, 0, W, ROAD, '#24303c'); p.r(0, 0, W, 3, '#8a97a3'); p.r(0, 3, W, 1, '#4b5863'); for (let i = 4; i < W; i += 14) p.r(i, ROAD - 2, 7, 1, C.y);
  x = Math.round(x); p.box(x, y - 11, 20, 11, C.w, C.w, C.s); p.box(x + 19, y - 8, 9, 8, C.r, '#ff8a96', C.R); p.r(x + 22, y - 7, 4, 3, C.c); p.r(x + 27, y - 3, 2, 1, C.y);
  if (load) parcel(p, x + 5, y - 1, load === 'blue'); else p.t('GIT', x + 4, y - 8, C.C);
  for (const w of [4, 21]) { p.disc(x + w, y, 2, C.k); p.r(x + w - turn, y, 1, 1, C.s); }
}
async function drive(from, to, load) {
  const mine = ++trip;
  for (let i = 1; i <= 22 && mine === trip && !reduced.matches; i++) { drawStreet(from + (to - from) * (i / 22), load); await wait(30); }
  return mine === trip;
}
/** Se lleva las cajas y vuelve vacía. */
async function deliver() { if (await drive(PARKED, W + 4, 'brown') && await drive(-32, PARKED)) drawStreet(); }
/** Llega el cartero. */
async function arriveMail() { if (await drive(-32, PARKED, 'blue')) { await wait(600); drawStreet(); } }

const about = r => (!r.local ? t(`solo en ${server()}`, `only on ${server()}`) : [r.here && !(r.ahead && r.behind) && t('estás aquí', 'you are here'), light(r)?.[2], r.done && t('terminada', 'finished'), r.behind && t(`${r.behind} por recoger`, `${r.behind} to collect`), r.ahead ? t(`${r.ahead} sin subir`, `${r.ahead} to push`) : !r.remote ? t('solo aquí', 'only here') : !r.here && !r.behind && !r.done && t('al día', 'up to date')].filter(Boolean).join(' · '));

function drawFloors() {
  const focus = document.activeElement?.dataset?.branch, top = list.scrollTop;
  list.replaceChildren(...rows.map(r => {
    const canvas = el('canvas', { width: W, height: H });
    paint(new P(canvas.getContext('2d')), r);
    const tag = el('span', { className: 'tag' }, el('b', { textContent: r.name + (r.main ? t(' · la principal', ' · the main one') : '') }), el('span', { textContent: about(r) }));
    const b = el('button', { className: `row${r.main ? ' main' : ''}${r.here && cabin === r.name ? ' here' : ''}`, onclick: () => { if (!busy) show(r.name); } }, canvas, tag);
    b.dataset.branch = r.name; if (sel === r.name && mode !== 'new') b.setAttribute('aria-current', 'true');
    return b;
  }));
  list.scrollTop = top;
  if (focus) [...list.children].find(b => b.dataset.branch === focus)?.focus();
}

/** Siempre una frase y un botón principal. */
function drawPanel() {
  const inside = panel.contains(document.activeElement), r = get(sel), kids = [], add = (...e) => kids.push(...e);
  const p = (text, className = '') => el('p', { className, textContent: text });
  const button = (text, onclick, className = 'go') => el('button', { type: 'button', textContent: text, onclick, className, disabled: !!busy });
  const box = (text, good, ...buttons) => { const e = el('div', { className: good ? 'box good' : 'box' }, p(text)); if (buttons.length) e.append(el('div', { className: 'buttons' }, ...buttons)); return e; };
  const toNew = text => button(text, () => ask('new'), 'alt');
  const official = t('Es la rama principal: la versión oficial del proyecto.', 'This is the main branch: the official version of the project.');

  if (mode === 'new') {
    const hint = p(''), input = el('input', { id: 'branch-name', value: typed, maxLength: 80, autocomplete: 'off', spellcheck: false, disabled: !!busy, placeholder: t('Por ejemplo: arreglo del menú', 'For example: menu fix') });
    const ok = button(busy || t('Construir y entrar', 'Build and go in'), () => create(clean(input.value)));
    input.setAttribute('aria-label', t('Nombre de la rama', 'Branch name')); hint.className = 'soft';
    input.oninput = () => {
      typed = input.value;
      const name = clean(input.value), taken = rows.some(b => b.name.toLowerCase() === name);
      hint.textContent = !name ? t('Escríbelo normal: yo quito espacios y acentos.', 'Write it normally: I remove spaces and accents.') : taken ? t(`Ya hay una rama «${name}».`, `There is already a branch “${name}”.`) : t(`Se llamará «${name}».`, `It will be called “${name}”.`);
      ok.disabled = !!busy || !name || taken;
    };
    input.onkeydown = e => { if (e.key === 'Enter' && !ok.disabled) ok.click(); };
    input.oninput();
    add(el('h3', { textContent: t('Rama nueva', 'New branch') }), p(t('¿En qué vas a trabajar?', 'What are you going to work on?')), input, hint,
      p(t(`Empieza como una copia de «${here}».`, `It starts as a copy of “${here}”.`) + (dirty ? t(` Te llevas ${files(dirty)}.`, ` You take ${files(dirty)} with you.`) : '') + t(' No se sube nada hasta que tú lo digas.', ' Nothing is pushed until you say so.'), 'soft'),
      el('div', { className: 'buttons' }, ok, button(t('Cancelar', 'Cancel'), () => ask(''), 'alt')));
  } else if (!r && busy) add(p(busy, 'soft'));
  else if (!r) {
    add(el('h3', { textContent: rows.length ? t('No estás en ninguna rama', 'You are not on any branch') : t('Aún no hay plantas', 'No floors yet') }),
      p(rows.length ? t('Crea una rama nueva para conservar lo que tienes, o elige una planta.', 'Create a new branch to keep what you have, or choose a floor.') : t('Haz el primer commit y aparecerá la primera.', 'Make the first commit and the first one will appear.')));
  } else if (r.here) {
    const [, , place, fresh, commits] = out?.Ok ?? ['', '', '', false, []];
    add(el('h3', { textContent: r.name }), p(r.main ? official : t('Trabajas aquí. Lo que subas no toca la rama principal.', 'You work here. What you push does not touch the main branch.')));
    if (light(r)) add(p(light(r)[1], 'soft'));
    if (dirty) add(p(t(`Tienes ${files(dirty)}: no se suben hasta que hagas un commit.`, `You have ${files(dirty)}: they are not pushed until you commit them.`), 'soft'));
    if (r.done) add(p(t('Obra terminada: todo lo suyo ya está en la principal. Para cerrar esta planta, ve antes a otra.', 'Work finished: everything here is already on the main branch. To close this floor, go to another one first.')));
    if (r.behind) add(p(t(`Hay ${many(r.behind)} por recoger: las cajas azules.`, `There ${r.behind === 1 ? 'is' : 'are'} ${many(r.behind)} to collect: the blue boxes.`)), button(busy === COLLECTING ? busy : t('Recoger lo nuevo', 'Collect what is new'), collect));
    if (out?.Err) add(p(out.Err));
    if (commits.length) add(p(t(`Listo para enviar (${many(commits.length)}):`, `Ready to send (${many(commits.length)}):`)), el('ul', {}, ...commits.map(([hash, title]) => el('li', {}, el('b', { textContent: hash }), ` ${title}`))));
    if (commits.length || fresh) {
      if (mode === 'sure') add(box(t(`Vas a subir a «${r.name}», la versión oficial, en ${place}. ¿Seguro que va ahí?`, `You are about to push to “${r.name}”, the official version, on ${place}. Are you sure it goes there?`), false, button(t(`Sí, subir a ${r.name}`, `Yes, push to ${r.name}`), send, 'go warn'), toNew(t('Mejor a una rama nueva', 'Rather to a new branch'))));
      else add(button(busy === PUSHING ? busy : (r.main ? t(`Subir a ${r.name}…`, `Push to ${r.name}…`) : t(`Subir a «${r.name}»`, `Push to “${r.name}”`)), start, r.main ? 'go warn' : 'go'));
      if (mode === 'undo') add(box(t(`Se deshace «${commits[0][1]}». Tus archivos se quedan como están, y el mensaje, guardado para el siguiente.`, `“${commits[0][1]}” is undone. Your files stay as they are, and the message is kept for the next one.`), false, button(t('Deshacerlo', 'Undo it'), undo, 'go warn'), button(t('Dejarlo', 'Leave it'), () => ask(''), 'alt')));
      else if (commits.length && mode !== 'sure') add(button(t('Deshacer el último commit', 'Undo the last commit'), () => ask('undo'), 'alt'));
      if (fresh && !busy) add(p(t(`Aún no está en ${server()}: al subir se crea allí.`, `It is not on ${server()} yet: pushing creates it there.`), 'soft'));
    } else if (out?.Ok && !r.main && !r.done && place.startsWith('github.com/')) add(button(t('Pedir que entre en la principal', 'Ask to bring it into the main branch'), review, 'alt'), p(t('Abre GitHub en el navegador para crear la «pull request». Allí decides tú.', 'Opens GitHub in the browser to create the pull request. You decide there.'), 'soft'));
    else if (out?.Ok && !note && !r.behind) add(p(t('Todo subido. No queda nada por enviar.', 'Everything pushed. Nothing left to send.')));
  } else {
    add(el('h3', { textContent: r.name }), p(r.main ? official : !r.local ? t(`Está en ${server()}, pero aún no en este ordenador. Al entrar se trae.`, `It is on ${server()}, but not on this computer yet. Going in brings it.`) : r.done ? t('Obra terminada: todo lo suyo ya está en la principal.', 'Work finished: everything here is already on the main branch.') : r.behind ? t(`Tiene ${many(r.behind)} por recoger. Entra para traerlos.`, `It has ${many(r.behind)} to collect. Go in to bring them.`) : r.ahead ? t(`Tiene ${many(r.ahead)} sin subir.`, `It has ${many(r.ahead)} to push.`) : r.remote ? t('Está al día.', 'It is up to date.') : t('Solo está en este ordenador.', 'It is only on this computer.')));
    if (light(r)) add(p(light(r)[1], 'soft'));
    if (r.local && r.days >= OLD) add(p(t(`Lleva ${r.days} días sin commits.`, `No commits for ${r.days} days.`), 'soft'));
    if (mode === 'close') add(box(t(`Se borra «${r.name}» de este ordenador. No se pierde nada: todo está en la principal.`, `“${r.name}” is deleted from this computer. Nothing is lost: it is all on the main branch.`) + (r.remote ? t(` La copia de ${server()} no se toca.`, ` The copy on ${server()} is not touched.`) : ''), false, button(t('Cerrar la planta', 'Close the floor'), () => close(r.name), 'go warn'), button(t('Dejarla', 'Leave it'), () => ask(''), 'alt')));
    else if (mode === 'carry') add(box(t(`Tienes ${files(dirty)} en «${here}». ¿Qué hago?`, `You have ${files(dirty)} on “${here}”. What should I do?`), false, button(t(`Llevarlos a «${r.name}»`, `Take them to “${r.name}”`), () => go(r.name)), button(t('Me quedo aquí', 'I stay here'), () => show(here), 'alt')));
    else if (!note?.clash) add(button(busy || t('Ir a esta planta', 'Go to this floor'), () => (dirty ? ask('carry') : go(r.name))), p(t(`Ahora estás en «${here}». Al cambiar no se sube nada.`, `You are on “${here}” now. Switching pushes nothing.`), 'soft'));
    if (r.done && r.local && !mode && !busy) add(button(t('Cerrar esta planta', 'Close this floor'), () => ask('close'), 'alt'));
  }
  if (note) {
    const e = box(note.text, note.good, ...(note.clash ? [button(t('Ir a hacer el commit', 'Go and commit'), () => dialog.close(), 'alt')] : []), ...(note.behind && !r?.behind ? [button(t('Recoger lo nuevo', 'Collect what is new'), collect, 'alt')] : []), ...(note.rejected ? [toNew(t('Subirlo a una rama nueva', 'Push it to a new branch'))] : []));
    e.setAttribute('role', note.good ? 'status' : 'alert');
    if (note.detail) e.append(el('details', {}, el('summary', { textContent: t('Lo que ha dicho Git', 'What Git said') }), el('pre', { textContent: note.detail })));
    add(e);
  }
  panel.replaceChildren(...kids);
  if (mode === 'new' && !busy) $('#branch-name').focus();
  else if (inside) (panel.querySelector('button:not(:disabled)') ?? panel).focus();
}
function draw() {
  $('#you-are').textContent = here; $('#new-branch').disabled = !!busy || !rows.length; $('#look').disabled = !!busy;
  drawFloors(); drawPanel();
}
function show(name) { sel = name; mode = ''; note = null; draw(); }
function ask(what) { mode = what; note = null; typed = ''; draw(); }

/** Un error de Rust: primero la explicación y, tras una línea en blanco, lo que ha dicho Git. */
function fail(error, more = {}) {
  const [text, ...detail] = String(error).split('\n\n');
  note = { text, detail: detail.join('\n\n'), ...more };
  if (!dialog.open) dialog.showModal(); // se ha cerrado sin esperar, pero esto hay que verlo
}

async function load() {
  const ahead = invoke('pending', { repo }).then(Ok => ({ Ok }), e => ({ Err: String(e) }));
  const [branch, found, changes] = await invoke('branches', { repo });
  out = await ahead; here = branch; dirty = changes;
  rows = found.map(([name, on, main, local, remote, ahead, behind, done, days]) => ({ name, here: on, main, local, remote, ahead, behind, done, days })).filter(r => r.local || !r.done); // lo terminado que solo queda allí ya no interesa
}
/** Hace algo con Git, vuelve a mirar cómo ha quedado y avisa al panel de cambios. */
async function work(label, act, onError) {
  if (busy) return false;
  busy = label; note = null; draw(); let done = true;
  try { await act(); } catch (e) { done = false; fail(e, onError?.(String(e))); }
  try { await load(); } catch (e) { done = false; fail(e); }
  busy = ''; mode = !done && mode === 'new' ? mode : ''; changed();
  return done;
}

/** El ascensor va planta por planta, sin tardar más de un segundo. */
async function ride(from) {
  const a = rows.findIndex(r => r.name === from), b = rows.findIndex(r => r.here);
  if (a >= 0 && b >= 0) {
    busy = ' ';
    for (let i = a; i !== b; i += Math.sign(b - a)) { cabin = rows[i].name; drawFloors(); list.children[i].scrollIntoView({ block: 'nearest' }); await wait(Math.min(240, 1000 / Math.abs(b - a))); }
    busy = '';
  }
  arrive();
}
function arrive() { sel = cabin = rows.find(r => r.here)?.name ?? ''; draw(); [...list.children].find(b => b.dataset.branch === sel)?.scrollIntoView({ block: 'nearest' }); }

async function go(to) {
  const from = here, carried = dirty;
  if (await work(t('Cambiando…', 'Switching…'), () => invoke('switch_branch', { repo, from, to }), e => ({ clash: /would be overwritten/.test(e) }))) {
    note = { good: true, text: t(`Ya estás en «${to}».`, `You are now on “${to}”.`) + (carried ? t(' Tus archivos sin guardar han venido contigo.', ' Your unsaved files came with you.') : '') };
    await ride(from);
  } else draw();
}
async function create(name) {
  const from = here;
  if (await work(t('Construyendo…', 'Building…'), () => invoke('create_branch', { repo, from, name }))) {
    note = { good: true, text: t(`Rama «${name}» lista y ya estás dentro.`, `Branch “${name}” is ready and you are in it.`) };
    await ride(from);
  } else draw();
}
/** A la rama principal nunca se sube con un solo clic. */
function start() { if (get(here)?.main) ask('sure'); else send(); }
async function send() {
  const [branch, head, place, , commits] = out.Ok; let leaving = true;
  (async () => { for (slide = 0; leaving && slide < 100; slide += 5) { drawFloors(); await wait(30); } })();
  const done = await work(PUSHING, () => Promise.all([invoke('push', { repo, branch, head, place }), wait(600)]), e => ({ rejected: /rejected\]/.test(e), behind: /\[rejected\]/.test(e) }));
  leaving = false; slide = 0;
  if (done) deliver();
  if (done) note = { good: true, text: commits.length ? t(`Subido a «${branch}», en ${place}: ${many(commits.length)}.`, `Pushed to “${branch}”, on ${place}: ${many(commits.length)}.`) : t(`«${branch}» ya está en ${place}.`, `“${branch}” is now on ${place}.`) };
  draw();
}

async function collect() {
  let count = 0; const branch = here;
  const done = await work(COLLECTING, async () => { count = await invoke('pull', { repo, branch }); });
  if (done) { note = { good: true, text: count ? t(`Recogido: ${many(count)}. Ya está en tus archivos.`, `Collected: ${many(count)}. It is in your files now.`) : t('No había nada nuevo.', 'There was nothing new.') }; if (count) arriveMail(); }
  draw();
}
async function undo() {
  const [branch, head] = out.Ok; let message = '';
  if (await work(t('Deshaciendo…', 'Undoing…'), async () => { message = await invoke('undo_commit', { repo, branch, head }); })) { note = { good: true, text: t('Commit deshecho. Tus archivos siguen igual, y el mensaje te espera en el panel de cambios.', 'Commit undone. Your files are the same, and the message is waiting in the changes panel.') }; changed(message); }
  draw();
}
async function close(name) {
  if (await work(t('Cerrando…', 'Closing…'), () => invoke('close_branch', { repo, name }))) { arrive(); note = { good: true, text: t(`Planta «${name}» cerrada.`, `Floor “${name}” closed.`) }; }
  draw();
}
async function review() { try { await invoke('open_review', { repo, branch: here }); } catch (e) { fail(e); draw(); } }

/** `push`: viene del botón de subir del panel de cambios. */
export async function openBranches(id, name, onChange, push = false) {
  if (!dialog.open) dialog.showModal();
  if (busy) return; // aún está con lo anterior: se enseña eso
  repo = id; changed = onChange; rows = []; out = null; here = sel = cabin = mode = ''; note = null; dirty = 0;
  trip++; drawStreet();
  $('#branches-project').textContent = name; busy = t('Mirando las ramas…', 'Looking at the branches…'); draw();
  try { await load(); } catch (e) { fail(e); }
  busy = ''; arrive();
  if (push && dialog.open && out?.Ok && (out.Ok[4].length || out.Ok[3])) start();
}
$('#new-branch').addEventListener('click', () => ask('new'));
/** Si el proyecto está en GitHub, pregunta además cómo han ido las pruebas. Sin respuesta, se queda sin semáforos y se dice. */
async function checks() {
  if (!out?.Ok?.[2].startsWith('github.com/')) return '';
  try { ci[repo] = lights(await invoke('checks', { repo })); return Object.keys(ci[repo]).length ? '' : t(' Sin semáforo: el proyecto no tiene pruebas automáticas en GitHub.', ' No checks: the project has no automatic checks on GitHub.'); } catch (e) { delete ci[repo]; return ` ${String(e).split('\n')[0]}`; }
}
$('#look').addEventListener('click', async () => {
  const before = rows.length; let why = '';
  if (await work(t('Buscando…', 'Looking…'), async () => { [, why] = await Promise.all([invoke('fetch', { repo }), checks()]); })) { const n = rows.length - before; const late = rows.filter(r => r.behind).length; note = { good: true, text: late ? t(`Hay cosas por recoger en ${late} ${late === 1 ? 'planta' : 'plantas'}: son las cajas azules.`, `There are things to collect on ${late} ${late === 1 ? 'floor' : 'floors'}: they are the blue boxes.`) : n > 0 ? t(`He encontrado ${n} ${n === 1 ? 'rama nueva' : 'ramas nuevas'}.`, `I found ${n} new ${n === 1 ? 'branch' : 'branches'}.`) : t('No hay nada nuevo.', 'There is nothing new.') }; note.text += why; }
  draw();
});
$('#branches-close').addEventListener('click', () => dialog.close());
// Al volver de la terminal o del editor puede haber cambiado todo.
addEventListener('focus', async () => { if (!dialog.open || busy || mode || !repo) return; try { await load(); } catch { return; } if (busy || mode) return; if (!get(sel) || cabin !== here) arrive(); else draw(); });
