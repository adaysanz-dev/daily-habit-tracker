// Gestos de las tarjetas: deslizar a cada lado y mantener pulsado para ordenar.
import { vibrar } from './ui.js';
const PULSACION = 420, UMBRAL = 90;

export function activarGestos(raiz, { alDerecha, alIzquierda, alMover }) {
  let g = null, tragarClic = false;
  const limpiar = () => { if (g) { clearTimeout(g.reloj); g = null; } };

  raiz.addEventListener('touchstart', (e) => {
    const caja = e.target.closest('.habit');
    if (g || e.touches.length !== 1 || !caja) return;
    const t = e.touches[0];
    g = { caja, tarjeta: caja.querySelector('.card'), x: t.clientX, y: t.clientY, dx: 0, modo: null, id: caja.dataset.id };
    if (caja.dataset.fijo === undefined && raiz.querySelector('[data-ordenable]')) g.reloj = setTimeout(levantar, PULSACION);
  }, { passive: true });

  raiz.addEventListener('touchmove', (e) => {
    if (!g) return;
    const t = e.touches[0], dx = t.clientX - g.x, dy = t.clientY - g.y;
    if (!g.modo && Math.hypot(dx, dy) > 8) { clearTimeout(g.reloj); g.modo = Math.abs(dx) > Math.abs(dy) ? 'deslizar' : 'scroll'; }
    if (g.modo === 'deslizar') {
      e.preventDefault(); g.dx = dx;
      g.tarjeta.style.transition = 'none'; g.tarjeta.style.transform = `translateX(${dx}px)`;
      g.caja.dataset.lado = dx > 0 ? 'derecha' : 'izquierda';
      g.caja.toggleAttribute('data-listo', Math.abs(dx) > UMBRAL);
    } else if (g.modo === 'ordenar') { e.preventDefault(); arrastrar(t.clientY); }
  }, { passive: false });

  function levantar() {
    if (!g || g.modo) return;
    g.modo = 'ordenar'; vibrar(12);
    const caja = (el) => { const r = el.getBoundingClientRect(); return { el, id: el.dataset.id, rutina: el.closest('[data-rutina]').dataset.rutina, centro: r.top + r.height / 2 }; };
    const todos = [...raiz.querySelectorAll('.habit')].map(caja);
    g.origen = todos.findIndex((c) => c.id === g.id);
    g.centro = todos[g.origen].centro; g.resto = todos.filter((c) => c.id !== g.id);
    g.grupos = [...raiz.querySelectorAll('[data-rutina]')].map((s) => ({ nombre: s.dataset.rutina, arriba: s.getBoundingClientRect().top }));
    g.alto = g.caja.offsetHeight + 10; g.caja.classList.add('lifted');
  }
  function arrastrar(y) {
    const d = y - g.y, centro = g.centro + d;
    g.caja.style.transform = `translateY(${d}px) scale(1.03)`;
    g.resto.forEach((c, i) => {
      const antesAhora = c.centro < centro, antesOrigen = i < g.origen;
      c.el.style.transform = antesAhora === antesOrigen ? '' : `translateY(${antesOrigen ? g.alto : -g.alto}px)`;
    });
    g.destino = g.grupos.filter((s) => s.arriba <= centro).at(-1)?.nombre ?? g.grupos[0].nombre;
    g.pos = g.resto.filter((c) => c.rutina === g.destino && c.centro < centro).length;
  }

  function soltar(cancelado) {
    if (!g) return;
    const { modo, dx, id, tarjeta, caja, resto, destino, pos } = g;
    limpiar();
    if (modo === 'deslizar' || modo === 'ordenar') { tragarClic = true; setTimeout(() => { tragarClic = false; }, 350); }
    if (modo === 'deslizar') {
      tarjeta.style.transition = '';
      if (cancelado || Math.abs(dx) <= UMBRAL) { tarjeta.style.transform = ''; return; }
      tarjeta.style.transform = `translateX(${dx > 0 ? 110 : -110}%)`; vibrar(10);
      setTimeout(() => (dx > 0 ? alDerecha : alIzquierda)(id), 180);
    } else if (modo === 'ordenar') {
      caja.classList.remove('lifted'); caja.style.transform = ''; resto.forEach((c) => { c.el.style.transform = ''; });
      if (!cancelado && destino !== undefined) alMover(id, destino, pos);
    }
  }
  raiz.addEventListener('touchend', () => soltar(false));
  raiz.addEventListener('touchcancel', () => soltar(true));
  raiz.addEventListener('contextmenu', (e) => { if (g) e.preventDefault(); });
  raiz.addEventListener('click', (e) => { if (tragarClic) { e.stopPropagation(); e.preventDefault(); } }, true);
}
