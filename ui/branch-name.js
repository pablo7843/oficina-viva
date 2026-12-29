/** De un nombre escrito normal («Arreglo del menú») a uno que Git acepta («arreglo-del-menu»). */
export const clean = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9/]+/g, '-').replace(/-*\/[-/]*/g, '/').slice(0, 60).replace(/^[-/]+|[-/]+$/g, '');
