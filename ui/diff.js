// Convierte el diff de un archivo en filas. Solo texto, sin pintar: se comprueba con tests/diff.check.mjs.

import { t } from './lang.js';

/** Filas `[tipo, línea antigua, línea nueva, texto]`; tipo: same, add, del, hunk o note. */
export function parse(diff) {
  const rows = []; let a = 0, b = 0, inside = false, renamed = false, mode = false;
  for (const raw of diff.split('\n')) {
    const line = raw.replace(/\r$/, ''), at = line.match(/^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@ ?(.*)/);
    if (at) { inside = true; a = +at[1]; b = +at[2]; rows.push(['hunk', '', '', at[3]]); continue; }
    // Dentro de un trozo todas las líneas llevan signo; una sin él es la cabecera de otro archivo.
    if (inside && line[0] === '+') rows.push(['add', '', b++, line.slice(1)]);
    else if (inside && line[0] === '-') rows.push(['del', a++, '', line.slice(1)]);
    else if (inside && line[0] === ' ') rows.push(['same', a++, b++, line.slice(1)]);
    else if (inside && line[0] === '\\') rows.push(['note', '', '', t('Sin salto de línea al final', 'No newline at the end')]);
    else {
      inside = false;
      if (line.startsWith('Binary files')) rows.push(['note', '', '', t('Archivo binario: no se puede enseñar línea a línea', 'Binary file: it cannot be shown line by line')]);
      renamed ||= line.startsWith('rename to '); mode ||= line.startsWith('new mode ');
    }
  }
  if (!rows.length) rows.push(['note', '', '', renamed ? t('Solo cambia el nombre', 'Only the name changes') : mode ? t('Solo cambian los permisos', 'Only the permissions change') : t('Sin líneas que enseñar: archivo vacío o igual que en el último commit', 'No lines to show: the file is empty or the same as in the last commit')]);
  return rows;
}
