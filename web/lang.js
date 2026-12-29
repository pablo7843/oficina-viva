// Va el primero: `ui/lang.js` lee el idioma al cargarse. En la app lo decide Rust; aquí, `?lang=en` o el navegador.
const asked = new URLSearchParams(location.search).get('lang') ?? navigator.language ?? 'es';
globalThis.OFICINA_LANG = asked.startsWith('es') ? 'es' : 'en';
globalThis.OFICINA_POINTS = 10; // ver `Stats.TIMES` en git.js
for (const key of ['oficina-decoracion', 'oficina-dia', 'project']) localStorage.removeItem(key); // cada visita empieza de cero, como los puntos
