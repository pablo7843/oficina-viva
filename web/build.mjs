// node web/build.mjs → _site/: la ventana de la app tal cual (ui/) más la demo (web/).
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url), out = new URL('_site/', root), URL_ = 'https://pablo7843.github.io/oficina-viva/';
rmSync(out, { recursive: true, force: true });
for (const [from, to] of [['ui/', 'ui/'], ['web/', 'web/'], ['icons/icon.png', 'icon.png'], ['docs/en-verde.png', 'cover.png']]) cpSync(new URL(from, root), new URL(to, out), { recursive: true });
rmSync(new URL('ui/index.html', out)); rmSync(new URL('web/build.mjs', out));
const put = (html, from, to) => { if (html.split(from).length !== 2) throw Error(`index.html ha cambiado: ${from}`); return html.replace(from, () => to); };
let html = readFileSync(new URL('ui/index.html', root), 'utf8');
html = put(html, '<title>Oficina viva</title>', `<title>Oficina viva</title>
  <base href="ui/">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; connect-src 'none'; form-action 'none'">
  <meta name="description" content="Juega con Oficina viva: una oficina en pixel art que reacciona a lo que programas. Play it in your browser.">
  <meta property="og:title" content="Oficina viva">
  <meta property="og:image" content="${URL_}cover.png">
  <link rel="canonical" href="${URL_}">
  <link rel="icon" href="../icon.png">`);
html = put(html, '<link rel="stylesheet" href="style.css">', '<link rel="stylesheet" href="style.css">\n  <link rel="stylesheet" href="../web/demo.css">');
html = put(html, '<script type="module" src="main.js"></script>', '<script type="module" src="../web/demo.js"></script>\n  <script type="module" src="main.js"></script>');
writeFileSync(new URL('index.html', out), html); console.log('_site: ok');
