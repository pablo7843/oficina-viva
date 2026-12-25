// Panel de cambios: qué hay sin guardar en cada proyecto hacer un commit con lo que marques y subirlo. Git lo ejecuta src/git.rs.
import { t } from './lang.js';
import { parse } from './diff.js';
import { risky } from './secrets.js';

const { invoke } = window.__TAURI__.core;
const $ = s => document.querySelector(s);
const dialog = $('#git'), project = $('#project'), files = $('#files'), diff = $('#diff'), note = $('#git-note');
const all = $('#all input'), form = $('#commit'), message = $('#message'), button = $('#commit button'), problem = $('#commit-error');
const push = $('#push'), pending = $('#pending'), outcome = $('#push-note');
const KIND = { new: [t('N', 'A'), t('Nuevo', 'New')], modified: ['M', t('Modificado', 'Modified')], deleted: [t('B', 'D'), t('Borrado', 'Deleted')], renamed: ['R', t('Renombrado', 'Renamed')], conflict: ['!', t('En conflicto', 'In conflict')] };
const EVERY = 2000, MAX_FILES = 500, MAX_ROWS = 5000, MAX_LOG = 100;
let path = null, shown = '', timer, turn = 0, awake = true;
let list = [], branch = '', busy = false, warned = false;
let out = null, pushing = false; // lo que falta por subir, tal como lo cuenta Rust
const picked = new Set(); // rutas marcadas para el commit; nada entra sin marcarlo

const el = (tag, className, text = '') => Object.assign(document.createElement(tag), { className, textContent: text });
const say = text => { if (note.textContent !== text) note.textContent = text; };

/** Los conflictos y los repositorios anidados no se pueden incluir desde aquí. */
const allowed = ([kind, name]) => kind !== 'conflict' && !name.endsWith('/');
const names = paths => paths.slice(0, 3).join(', ') + (paths.length > 3 ? t(` y ${paths.length - 3} más`, ` and ${paths.length - 3} more`) : '');

/** Pone al día casillas y botón. */
function drawForm() {
  const can = list.filter(allowed).length, n = picked.size;
  all.checked = n > 0 && n === can; all.indeterminate = n > 0 && n < can; all.disabled = busy || !can;
  for (const box of files.querySelectorAll('input')) { box.checked = picked.has(box.value); box.disabled = busy || !allowed([box.dataset.kind, box.value]); }
  button.disabled = busy || !n || !message.value.trim(); message.disabled = busy; project.disabled = busy || pushing || !project.length;
  button.textContent = busy ? t('Haciendo commit…', 'Committing…') : warned ? t('Incluir igualmente', 'Include anyway') : n ? t(`Commit de ${n} ${n === 1 ? 'archivo' : 'archivos'}`, `Commit ${n} ${n === 1 ? 'file' : 'files'}`) : 'Commit';
}
/** Cambiar lo marcado anula el «incluir igualmente». */
function pick(change) { change(); warned = false; problem.textContent = ''; drawForm(); }

const count = n => (n >= MAX_LOG ? t(`${n} commits o más`, `${n} commits or more`) : `${n} ${n === 1 ? 'commit' : 'commits'}`);
const tell = (text, failed = false) => { outcome.textContent = text; outcome.className = failed ? 'failed' : ''; };
function drawPush() {
  const [, , place, fresh, commits] = out?.Ok ?? ['', '', '', false, []], n = commits.length;
  $('#place').textContent = out?.Err ?? (!place || n ? '' : fresh ? t(`Esta rama aún no está en ${place}`, `This branch is not on ${place} yet`) : t(`Todo subido a ${place}`, `Everything pushed to ${place}`));
  pending.hidden = !n; pending.firstElementChild.textContent = t(`${count(n)} sin subir a ${place}`, `${count(n)} to push to ${place}`);
  pending.lastElementChild.replaceChildren(...commits.map(([hash, title]) => { const item = el('li'); item.append(el('b', '', hash), ` ${title}`); return item; }));
  push.hidden = !n && !fresh; push.disabled = pushing;
  push.textContent = pushing ? t('Subiendo…', 'Pushing…') : place.startsWith('github.com/') ? t('Subir a GitHub', 'Push to GitHub') : t('Subir', 'Push');
}

function drawFiles() {
  const focus = document.activeElement?.dataset.focus;
  files.replaceChildren(...list.slice(0, MAX_FILES).map(([kind, name, from]) => {
    const item = el('li'), b = el('button'), [letter, word] = KIND[kind], cut = name.replace(/\/$/, '').lastIndexOf('/') + 1;
    const badge = el('span', `kind ${kind}`, letter); badge.setAttribute('aria-label', word); badge.setAttribute('role', 'img');
    b.append(badge, el('span', 'name', name.slice(cut)), el('span', 'folder', from ? t(`antes ${from}`, `was ${from}`) : name.slice(0, cut)));
    b.title = `${word}: ${from ? `${from} → ` : ''}${name}`;
    if (name === path) b.setAttribute('aria-current', 'true');
    b.addEventListener('click', () => { path = name; refresh(); });
    if (kind !== 'deleted' && risky(name)) b.append(el('span', 'risky', t('puede llevar claves', 'may contain keys')));
    const box = Object.assign(el('input'), { type: 'checkbox', value: name }); box.dataset.kind = kind; box.setAttribute('aria-label', t(`Incluir ${name}`, `Include ${name}`));
    box.addEventListener('change', () => pick(() => (box.checked ? picked.add(name) : picked.delete(name))));
    box.dataset.focus = `c ${name}`; b.dataset.focus = `b ${name}`;
    item.append(box, b); return item;
  }));
  if (list.length > MAX_FILES) files.append(el('li', 'more', t(`y ${list.length - MAX_FILES} archivos más`, `and ${list.length - MAX_FILES} more files`)));
  if (focus) [...files.querySelectorAll('[data-focus]')].find(e => e.dataset.focus === focus)?.focus();
  drawForm();
}

function drawDiff({ Ok, Err }) {
  if (Err != null) return diff.replaceChildren(el('p', 'message', Err || t('Git no ha podido comparar este archivo.', 'Git could not compare this file.')));
  const rows = parse(Ok[0]), table = el('table'), cut = Ok[1] || rows.length > MAX_ROWS;
  for (const [type, a, b, text] of rows.slice(0, MAX_ROWS)) {
    const tr = el('tr', type); tr.append(el('td', 'n', a), el('td', 'n', b), el('td', 'sign', { add: '+', del: '−' }[type]), el('td', 'code', type === 'hunk' ? text || '···' : text));
    table.append(tr);
  }
  diff.replaceChildren(table); if (cut) diff.append(el('p', 'message', t('El diff es muy largo: aquí solo está el principio.', 'The diff is very long: this is only the beginning.')));
}

function clear(message) { out = null; drawPush(); list = []; pick(() => picked.clear()); path = null; shown = ''; files.replaceChildren(); $('#branch').textContent = ''; diff.replaceChildren(el('p', 'message', message)); }

/** Pregunta a Git y repinta solo lo que ha cambiado, para no mover lo que estás leyendo. */
async function refresh() {
  clearTimeout(timer);
  const mine = ++turn, repo = project.value;
  if (!dialog.open) return;
  if (repo && awake) {
    const ahead = invoke('pending', { repo }).then(Ok => ({ Ok }), e => ({ Err: String(e) }));
    try {
      const [onBranch, found, selected, change] = await invoke('changes', { repo, path });
      if (mine !== turn || !dialog.open) return; // mientras tanto has cambiado de proyecto o de archivo
      const now = JSON.stringify([repo, onBranch, found, selected, change]);
      if (now !== shown) {
        const [oldRepo, , oldList, oldSelected, oldChange] = JSON.parse(shown || '[]'), before = oldList?.[oldSelected]?.[1], name = found[selected]?.[1];
        path = name ?? null; list = found; branch = onBranch;
        const can = new Set(list.filter(allowed).map(c => c[1])); for (const p of picked) if (!can.has(p)) picked.delete(p);
        $('#branch').textContent = branch; say(list.length ? t(`${list.length} ${list.length === 1 ? 'archivo cambiado' : 'archivos cambiados'}`, `${list.length} changed ${list.length === 1 ? 'file' : 'files'}`) : t('Sin cambios', 'No changes'));
        const top = files.scrollTop; drawFiles(); files.scrollTop = top;
        if (!list.length) diff.replaceChildren(el('p', 'message', t('Todo guardado: no hay cambios desde el último commit.', 'All saved: no changes since the last commit.')));
        else if (oldRepo !== repo || before !== name || JSON.stringify(oldChange) !== JSON.stringify(change)) {
          const at = [diff.scrollTop, diff.scrollLeft]; drawDiff(change); [diff.scrollTop, diff.scrollLeft] = oldRepo === repo && before === name ? at : [0, 0];
        }
        shown = now;
      }
      const next = await ahead; if (mine !== turn || !dialog.open) return;
      if (JSON.stringify(next) !== JSON.stringify(out)) {
        out = next; drawPush();
        if (out.Ok?.[4].length && !outcome.className) tell(''); // el «Subido» anterior ya no viene a cuento
      }
    } catch (e) { if (mine !== turn) return; if (shown !== `error ${e}`) { clear(String(e)); say(t('No puedo leer el proyecto', 'I cannot read the project')); } }
  }
  timer = setTimeout(refresh, EVERY);
}

async function loadProjects(added) {
  const found = await invoke('projects');
  project.replaceChildren(...found.map(([id, name, folder]) => Object.assign(el('option', '', name), { value: id, title: folder })));
  const wanted = added ?? localStorage.project; if (found.some(([id]) => id === wanted)) project.value = wanted;
  path = null; shown = ''; out = null; drawPush(); tell(''); pick(() => picked.clear());
  if (found.length) refresh(); else { clear(t('Aún no hay proyectos. Pulsa «Añadir proyecto» y elige la carpeta en la que trabajas.', 'No projects yet. Press “Add project” and choose the folder you work in.')); say(''); }
}

export async function openGit() {
  if (dialog.open) return;
  dialog.showModal(); say('');
  try { await loadProjects(); } catch (e) { clear(String(e)); }
}
/** Con la ventana guardada en la bandeja no se pregunta nada. */
export function setAwake(on) { awake = on; if (on) refresh(); }

project.addEventListener('change', () => { localStorage.project = project.value; path = null; shown = ''; out = null; drawPush(); tell(''); pick(() => picked.clear()); refresh(); });
$('#add').addEventListener('click', async () => {
  $('#add').disabled = true;
  try { const id = await invoke('add_project'); if (id) { localStorage.project = id; await loadProjects(id); } } catch (e) { say(String(e)); } finally { $('#add').disabled = false; }
});
all.addEventListener('change', () => pick(() => { picked.clear(); if (all.checked) for (const c of list.filter(allowed)) picked.add(c[1]); }));
message.addEventListener('input', () => { if (!warned) problem.textContent = ''; drawForm(); });
message.addEventListener('keydown', e => { if (e.key === 'Enter' && e.ctrlKey && !button.disabled) { e.preventDefault(); form.requestSubmit(); } });
form.addEventListener('submit', async e => {
  e.preventDefault(); if (busy || button.disabled) return;
  const danger = list.filter(([kind, name]) => kind !== 'deleted' && picked.has(name) && risky(name)).map(c => c[1]);
  if (danger.length && !warned) { warned = true; problem.textContent = t(`Ojo: ${names(danger)}. Suele llevar claves, y un commit las deja en el historial para siempre. Desmárcalo o pulsa otra vez para incluirlo.`, `Careful: ${names(danger)}. It usually contains keys, and a commit leaves them in the history forever. Unselect it or press again to include it.`); drawForm(); return; }
  busy = true; problem.textContent = ''; drawForm();
  let failed = null;
  try { await invoke('commit', { repo: project.value, branch, paths: [...picked], message: message.value }); } catch (err) { failed = String(err) || t('Git no ha hecho el commit y no ha dicho por qué.', 'Git did not make the commit and did not say why.'); }
  busy = warned = false;
  if (failed == null) { message.value = ''; picked.clear(); dialog.close(); } // deja ver la animación
  else { if (!dialog.open) await openGit(); problem.textContent = failed; refresh(); }
  drawForm();
});
push.addEventListener('click', async () => {
  const [onBranch, head, place, , commits] = out.Ok; let failed = null;
  pushing = true; tell(''); drawPush(); drawForm();
  try { await invoke('push', { repo: project.value, branch: onBranch, head, place }); out = { Ok: [onBranch, head, place, false, []] }; } catch (err) { failed = String(err) || t('Git no lo ha subido y no ha dicho por qué.', 'Git did not push it and did not say why.'); }
  pushing = false;
  if (failed != null && !dialog.open) await openGit();
  tell(failed ?? (commits.length ? t(`Subido a ${place}: ${count(commits.length)}.`, `Pushed to ${place}: ${count(commits.length)}.`) : t(`Rama creada en ${place}.`, `Branch created on ${place}.`)), failed != null);
  drawPush(); drawForm(); refresh();
});
$('#close').addEventListener('click', () => dialog.close());
// El aviso de cierre llega con retraso: si ya se ha reabierto, no debe parar la consulta nueva.
dialog.addEventListener('close', () => { if (!dialog.open) { turn++; clearTimeout(timer); } });
