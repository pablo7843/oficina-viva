// Español o inglés. Lo decide Rust (src/lang.rs) antes de cargar la página, para que ventana, bandeja y terminal hablen igual.
export const LANG = globalThis.OFICINA_LANG === 'en' ? 'en' : 'es';
export const t = (es, en) => (LANG === 'en' ? en : es);

/** Los textos fijos de index.html llevan al lado su versión inglesa. */
if (LANG === 'en') {
  document.documentElement.lang = LANG;
  for (const e of document.querySelectorAll('[data-en]')) e.textContent = e.dataset.en;
  for (const name of ['aria-label', 'title', 'placeholder']) for (const e of document.querySelectorAll(`[data-en-${name}]`)) e.setAttribute(name, e.getAttribute(`data-en-${name}`));
}
