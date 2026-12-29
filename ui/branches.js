// El edificio de las ramas: cada rama es una planta, los commits sin subir son cajas y main da a la calle. Git lo ejecuta src/git.rs.
import { t } from './lang.js';
import { C, P } from './kit.js';
import { BOX, FLOOR, floor, H, parcel, puff, ROAD, ROOF, roof, SIDE, slot, street, TRUCK, truck } from './building.js';
import { phase } from './outside.js';
import { calendar } from './season.js';
import { lights } from './lights.js';
import { clean } from './branch-name.js';

const { invoke } = window.__TAURI__.core;
const $ = s => document.querySelector(s);
const dialog = $('#branches'), list = $('#floors'), panel = $('#floor');
const roofs = $('#roof'), road = $('#street'), air = $('#air'); // `air`: por delante de todo, para lo que cae por la calle
const MAX = 5, OLD = 21; // cajas que caben y días hasta que salen telarañas
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const wait = ms => new Promise(r => setTimeout(r, reduced.matches ? 0 : ms));

let repo = '', changed = () => {}, busy = '';
const ci = {}; // semáforos de cada proyecto, los de la última vez que se buscó en GitHub
let rows = [], here = '', dirty = 0, out = null; // lo que cuenta Rust; `out`: lo que falta por subir de esta rama
let sel = '', mode = '', note = null, typed = ''; // planta señalada, pregunta abierta, aviso y nombre a medio escribir

const PUSHING = t('Subiendo…', 'Pushing…'), COLLECTING = t('Recogiendo…', 'Collecting…');
const el = (tag, props, ...inside) => { const e = Object.assign(document.createElement(tag), props); e.append(...inside); return e; };
const get = name => rows.find(r => r.name === name);
const many = n => `${n} ${n === 1 ? 'commit' : 'commits'}`;
const files = n => t(`${n} ${n === 1 ? 'archivo' : 'archivos'} sin guardar`, `${n} unsaved ${n === 1 ? 'file' : 'files'}`);
const server = () => { const place = out?.Ok?.[2]; return !place || place.startsWith('github.com/') ? 'GitHub' : t('el servidor', 'the server'); };

const CI = { pass: [t('Las pruebas de GitHub han salido bien.', 'The checks on GitHub passed.'), t('pruebas bien', 'checks passed')], wait: [t('Las pruebas de GitHub están en marcha.', 'The checks on GitHub are running.'), t('pruebas en marcha', 'checks running')], fail: [t('Las pruebas de GitHub han fallado.', 'The checks on GitHub failed.'), t('pruebas mal', 'checks failed')] };
const state = r => r.remote && ci[repo]?.[r.name], light = r => CI[state(r)];

// Lo que se mueve. El ascensor va por plantas (`lift`, con decimales entre una y otra); el muñeco está en `spot` o, si no, dentro.
let W = 224, scale = 2, lift = 0, open = 1, spot = '', walk = 1, hatch = '', moving = 0;
const van = { x: 0, dip: 0, v: 0, turn: 0, load: [] }, flying = [], smoke = [];
const parked = () => W - TRUCK - 1;
const animated = () => dialog.open && !document.hidden && awake && !reduced.matches;
/** Lleva algo de 0 a 1 en `ms`; sin animaciones, de golpe. */
async function tween(ms, set) { moving++; for (const from = performance.now(); animated();) { const k = Math.min(1, (performance.now() - from) / ms); set(k); if (k === 1) break; await wait(16); } set(1); moving--; }

/** El ancho de los dibujos sale del hueco que haya: cada píxel mide siempre un número entero de los de la pantalla. */
function fit() {
  const room = list.clientWidth * devicePixelRatio; if (!room) return;
  const k = Math.max(1, Math.round(room / 230)), was = W; W = Math.floor(room / k); scale = k / devicePixelRatio;
  $('#building').style.setProperty('--px', `${scale}px`);
  for (const [cv, h] of [[roofs, ROOF], [road, ROAD], ...[...list.children].map(b => [b.firstChild, H])]) { if (cv.width !== W || cv.height !== h) { cv.width = W; cv.height = h; } cv.style.width = `${W * scale}px`; }
  if (van.x === was - TRUCK - 1 || !van.x) van.x = parked();
}
const pen = cv => { const c = cv.getContext('2d'); c.clearRect(0, 0, cv.width, cv.height); return new P(c); };
/** Alto, desde la azotea, del suelo de una planta y de la calle. */
const levelOf = name => { const b = [...list.children].find(e => e.dataset.branch === name); return b ? (list.offsetTop - roofs.offsetTop + b.offsetTop - list.scrollTop) / scale + FLOOR : ROOF; };
const streetTop = () => (road.offsetTop - roofs.offsetTop) / scale;
const WHEELS = ROAD - 4; // donde pisan las ruedas

function paint() {
  const now = performance.now(), t = reduced.matches ? 1 : now / 1000, scene = { t, ph: phase(new Date().getHours()), season: calendar.now }, top = list.scrollTop, bottom = top + list.clientHeight;
  rows.forEach((r, i) => {
    const b = list.children[i]; if (!b || b.offsetTop > bottom || b.offsetTop + b.offsetHeight < top) return;
    floor(pen(b.firstChild), W, r, { ...scene, up: rows.length - 1 - i, lift: (lift - i) * H, open, rider: !spot, walk: spot === r.name ? walk : undefined, hop: busy === PUSHING && r.here, hatch: hatch === r.name ? 1 : 0, ci: state(r), old: r.local && !r.main && r.days >= OLD, max: MAX });
  });
  roof(pen(roofs), W, scene);
  const p = pen(road); street(p, W, scene); const rumble = busy === PUSHING ? Math.round(Math.sin(now / 25) * 0.6) : 0;
  truck(p, van.x, WHEELS, { ...van, dip: van.dip + rumble, load: van.load.map(b => ({ ...b, flat: now - b.at < 90 ? 1 : 0 })) });
  for (const s of smoke) puff(p, s.x + s.vx * (now - s.at) / 1000, s.y + s.vy * (now - s.at) / 1000, (now - s.at) / s.life, s.col);
  // Las cajas que van por el aire, sobre las plantas y la calle
  air.hidden = !flying.length; if (!flying.length) return;
  const high = Math.round(streetTop()) + ROAD; if (air.width !== W || air.height !== high) { air.width = W; air.height = high; } air.style.cssText = `top: ${roofs.offsetTop}px; left: ${roofs.offsetLeft}px; width: ${W * scale}px`;
  const q = pen(air); for (const f of flying) {
    const [x, y] = f.where(now); if (y < ROOF) continue;
    if (f.rope) { q.r(x + BOX / 2, f.rope, 1, Math.max(0, y - BOX - f.rope + 1), '#c8d2cc'); q.r(x + BOX / 2 - 1, y - BOX, 3, 2, C.A); }
    else if (f.fast?.(now)) for (const i of [1, BOX - 3]) q.r(x + i, y - BOX - 7, 1, 5, '#ffffff90');
    parcel(q, x, y, f.blue);
  }
}
const dust = (x, y, vx, vy, life, col) => smoke.push({ x, y, vx, vy, life, col, at: performance.now() });
let awake = true, timer, last = 0, puffed = 0;
window.__TAURI__.event.listen('visible', e => { awake = e.payload; });
/** Mientras el panel está abierto: con calma si no pasa nada, y fluido si algo se mueve. */
function loop() {
  clearTimeout(timer); if (!dialog.open) return;
  const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (animated()) {
    van.v += (-260 * van.dip - 13 * van.v) * dt; van.dip += van.v * dt; // la suspensión
    if ((busy === PUSHING || van.lights) && now - puffed > 110) { puffed = now; dust(van.x + 23, WHEELS - 32, 8 + Math.random() * 10, -14, 700); }
    for (let i = smoke.length; i--;) if (now - smoke[i].at >= smoke[i].life) smoke.splice(i, 1);
    paint();
  }
  timer = setTimeout(loop, moving || flying.length || smoke.length || busy === PUSHING ? 33 : 125);
}

const ease = k => (k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2);
let trip = 0;
/** Una caja deja de volar. Puede que ya no esté, si se ha vuelto a abrir el panel entretanto. */
const land = box => { const i = flying.indexOf(box); if (i >= 0) flying.splice(i, 1); };
const reveal = name => [...list.children].find(b => b.dataset.branch === name)?.scrollIntoView({ block: 'nearest' });
/** El camión va de un sitio a otro, mirando a la izquierda. `shape`: cómo coge velocidad. */
async function drive(to, ms, shape) { const from = van.x; van.lights = true; await tween(ms, k => { van.x = from + (to - from) * shape(k); van.turn = Math.round((from - van.x) / 3); }); van.lights = false; }
const come = () => { van.x = W + 6; return drive(parked(), 1100, k => 1 - (1 - k) ** 3).then(() => { van.v = -28; }); };
/** Las cajas salen por la escotilla, caen al camión, y se van. */
async function deliver(name, n) {
  const mine = ++trip; if (!animated()) return;
  Object.assign(van, { x: parked(), load: [], strap: false }); hatch = name; reveal(name); const y = levelOf(name), B = W - SIDE; moving++;
  await Promise.all(Array.from({ length: n }, (_, i) => new Promise(done => {
    const [sx, sy] = slot(i), from = 51 + (n - 1 - i) * (BOX + 2), to = parked() + sx, ground = streetTop() + WHEELS - 32 + sy, start = performance.now() + i * 260, slide = 240 + (B - from) * 2, fall = Math.sqrt(2 * Math.max(1, ground - y) / 460) * 1000;
    const box = { where: now => { const a = Math.max(0, now - start), k = Math.min(1, a / slide), f = Math.min(1, Math.max(0, a - slide) / fall); return [k < 1 ? from + (B - 4 - from) * k * k : B - 4 + (to - B + 4) * (1 - (1 - f) ** 2), y + (ground - y) * f * f]; }, fast: now => now - start - slide > fall * 0.45 };
    flying.push(box);
    setTimeout(() => {
      land(box); if (mine !== trip) return done();
      van.load.push({ at: performance.now() }); van.v += 42; for (const s of [-1, 1]) for (const j of [1, 2]) dust(to + BOX / 2 + s * 5, WHEELS - 32 + sy, s * j * 14, -5 * j, 420, '232, 214, 180'); done();
    }, i * 260 + slide + fall);
  })));
  moving--; hatch = ''; if (mine !== trip) return;
  moving++; await wait(260); van.strap = true; await wait(200); van.honk = true; await wait(260); van.honk = false; moving--;
  if (mine !== trip) return; await drive(-TRUCK - 12, 1500, k => k ** 2.2);
  if (mine !== trip) return; Object.assign(van, { load: [], strap: false }); await wait(400); if (mine === trip) await come();
}
/** Llega el camión con lo nuevo y la polea lo sube a tu planta. */
async function arriveMail(name, n) {
  const mine = ++trip; if (!animated()) return;
  Object.assign(van, { load: Array.from({ length: n }, () => ({ blue: true, at: 0 })), strap: true }); await come(); if (mine !== trip) return;
  moving++; van.strap = false; hatch = name; reveal(name); const y = levelOf(name), B = W - SIDE;
  for (let i = n - 1; i >= 0 && mine === trip; i--) {
    const [sx, sy] = slot(i), x = parked() + sx, ground = streetTop() + WHEELS - 32 + sy, start = performance.now(), ms = 380 + (ground - y) * 2.2; van.load.pop(); van.v -= 22;
    const box = { blue: true, rope: Math.max(ROOF, y - H + 6), where: now => { const k = ease(Math.min(1, (now - start) / ms)); return [x + (B + 4 - x) * Math.min(1, k * 2), ground + (y - ground) * k]; } };
    flying.push(box); await wait(ms); land(box);
  }
  hatch = mine === trip ? '' : hatch; moving--;
}

const about = r => (!r.local ? t(`solo en ${server()}`, `only on ${server()}`) : [r.here && !(r.ahead && r.behind) && t('estás aquí', 'you are here'), light(r)?.[1], r.done && t('terminada', 'finished'), r.behind && t(`${r.behind} por recoger`, `${r.behind} to collect`), r.ahead ? t(`${r.ahead} sin subir`, `${r.ahead} to push`) : !r.remote ? t('solo aquí', 'only here') : !r.here && !r.behind && !r.done && t('al día', 'up to date')].filter(Boolean).join(' · '));

function drawFloors() {
  const focus = document.activeElement?.dataset?.branch, top = list.scrollTop, at = rows.findIndex(r => r.name === spot);
  list.replaceChildren(...rows.map(r => {
    const tag = el('span', { className: 'tag', title: r.name }, el('b', { textContent: r.name + (r.main ? t(' · la principal', ' · the main one') : '') }), el('span', { textContent: about(r) }));
    const b = el('button', { className: `row${r.main ? ' main' : ''}${spot === r.name ? ' here' : ''}`, onclick: () => { if (!busy) show(r.name); } }, el('canvas', { width: W, height: H }), tag);
    b.dataset.branch = r.name; if (sel === r.name && mode !== 'new') b.setAttribute('aria-current', 'true');
    return b;
  }));
  if (at >= 0) lift = at;
  if (focus) [...list.children].find(b => b.dataset.branch === focus)?.focus();
  fit(); list.scrollTop = top; if (dialog.open) paint(); // el desplazamiento, cuando las plantas ya tienen su alto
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
    if (light(r)) add(p(light(r)[0], 'soft'));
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
    if (light(r)) add(p(light(r)[0], 'soft'));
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

/** Entra en el ascensor, viaja y sale en la planta nueva. */
async function ride(from) {
  const a = rows.findIndex(r => r.name === from), b = rows.findIndex(r => r.here);
  if (a >= 0 && b >= 0 && a !== b && animated()) {
    busy = ' '; spot = from; draw();
    await tween(260, k => { walk = 1 - k; }); spot = ''; draw(); await tween(200, k => { open = 1 - k; });
    await tween(Math.min(1500, 380 + Math.abs(b - a) * 240), k => { lift = a + (b - a) * ease(k); const mid = lift * H * scale; list.scrollTop = Math.max(0, mid - (list.clientHeight - H * scale) / 2); });
    await tween(200, k => { open = k; }); walk = 0; spot = rows[b].name; draw(); await tween(300, k => { walk = k; }); busy = '';
  }
  arrive();
}
function arrive() { sel = spot = rows.find(r => r.here)?.name ?? ''; walk = open = 1; draw(); reveal(sel); }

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
  const [branch, head, place, , commits] = out.Ok;
  const done = await work(PUSHING, () => Promise.all([invoke('push', { repo, branch, head, place }), wait(600)]), e => ({ rejected: /rejected\]/.test(e), behind: /\[rejected\]/.test(e) }));
  if (done) deliver(branch, Math.min(commits.length, MAX) || 1);
  if (done) note = { good: true, text: commits.length ? t(`Subido a «${branch}», en ${place}: ${many(commits.length)}.`, `Pushed to “${branch}”, on ${place}: ${many(commits.length)}.`) : t(`«${branch}» ya está en ${place}.`, `“${branch}” is now on ${place}.`) };
  draw();
}

async function collect() {
  let count = 0; const branch = here;
  const done = await work(COLLECTING, async () => { count = await invoke('pull', { repo, branch }); });
  if (done) { note = { good: true, text: count ? t(`Recogido: ${many(count)}. Ya está en tus archivos.`, `Collected: ${many(count)}. It is in your files now.`) : t('No había nada nuevo.', 'There was nothing new.') }; if (count) arriveMail(branch, Math.min(count, MAX)); }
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
  repo = id; changed = onChange; rows = []; out = null; here = sel = spot = mode = ''; note = null; dirty = 0;
  trip++; flying.length = smoke.length = 0; Object.assign(van, { x: parked(), load: [], strap: false, lights: false, honk: false, dip: 0, v: 0 }); hatch = ''; loop();
  $('#branches-project').textContent = name; busy = t('Mirando las ramas…', 'Looking at the branches…'); draw();
  try { await load(); } catch (e) { fail(e); }
  busy = ''; arrive();
  if (push && dialog.open && out?.Ok && (out.Ok[4].length || out.Ok[3])) start();
}
$('#new-branch').addEventListener('click', () => ask('new'));
new ResizeObserver(() => { if (dialog.open) { fit(); paint(); } }).observe(list);
list.addEventListener('scroll', () => { if (dialog.open) paint(); });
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
addEventListener('focus', async () => { if (!dialog.open || busy || mode || !repo) return; try { await load(); } catch { return; } if (busy || mode) return; if (!get(sel) || spot !== here) arrive(); else draw(); });
