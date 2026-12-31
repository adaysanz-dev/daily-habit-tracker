// Datos de los hábitos y cálculos (rachas, porcentajes). Aquí no hay nada de pantalla.
import { crearAlmacen } from './almacen.js';
import { diaSemana, hoy, sumar } from './fechas.js';

export const COLORES = ['#0b8465', '#2a68cf', '#7950cf', '#b93a7e', '#c4452c', '#96610a', '#0b7690'];
const TODOS = [0, 1, 2, 3, 4, 5, 6];
const RUTINAS_ANTIGUAS = { morning: 'Mañana', afternoon: 'Tarde', evening: 'Noche' };

export const valido = (d) => Boolean(d) && Array.isArray(d.habits) && d.habits.every((h) => h && typeof h.name === 'string' && h.id);
export const vacio = () => ({ habits: [] });

// Completa lo que falte en datos de versiones anteriores, sin quitar nada.
export function normalizar(d) {
  d.habits.forEach((h) => {
    h.completions ??= {}; h.notes ??= {};
    if (!Array.isArray(h.frequency) || !h.frequency.length) h.frequency = [...TODOS];
    h.type ??= 'boolean'; h.archived ??= false; h.emoji ??= '✅';
    h.createdAt ??= Object.keys(h.completions).sort()[0] ?? hoy();
    h.routine = (h.routine || RUTINAS_ANTIGUAS[h.timeOfDay] || 'General').trim();
    if (!COLORES.includes(h.color)) h.color = COLORES[[...String(h.id)].reduce((n, c) => n + c.charCodeAt(0), 0) % COLORES.length];
    for (const f in h.completions) if (h.completions[f] === true) h.completions[f] = 'done';
  });
  return d;
}

export const hecho = (h, v) => v === 'done' || (h.type === 'numeric' && typeof v === 'number' && v >= h.target);
export const toca = (h, dia) => h.frequency.includes(diaSemana(dia));
const inicio = (h) => { const p = Object.keys(h.completions).sort()[0]; return p && p < h.createdAt ? p : h.createdAt; };

export function racha(h) {
  const fin = hoy(), desde = inicio(h);
  let n = 0;
  for (let d = fin; d >= desde; d = sumar(d, -1)) {
    const v = h.completions[d];
    if (hecho(h, v)) n++;
    else if (v !== 'skip' && toca(h, d) && d !== fin) break;
  }
  return n;
}
export function mejorRacha(h) {
  const fin = hoy();
  let mejor = 0, n = 0;
  for (let d = inicio(h); d <= fin; d = sumar(d, 1)) {
    const v = h.completions[d];
    if (hecho(h, v)) mejor = Math.max(mejor, ++n);
    else if (v !== 'skip' && toca(h, d) && d !== fin) n = 0;
  }
  return mejor;
}
// Porcentaje cumplido. El día de hoy no resta mientras no se haya acabado.
export function exito(h, desde = inicio(h), hasta = hoy()) {
  let total = 0, si = 0;
  const ini = desde > inicio(h) ? desde : inicio(h);
  for (let d = ini; d <= hasta; d = sumar(d, 1)) {
    const v = h.completions[d], ok = hecho(h, v);
    if (!toca(h, d) || v === 'skip' || (d === hoy() && !ok)) continue;
    total++; if (ok) si++;
  }
  return total ? Math.round((si / total) * 100) : null;
}
// Hábitos que cuentan un día concreto y cuántos están hechos.
export function balance(habitos, dia) {
  const cuentan = habitos.filter((h) => dia >= inicio(h) && ((toca(h, dia) && h.completions[dia] !== 'skip') || hecho(h, h.completions[dia])));
  return { total: cuentan.length, hechos: cuentan.filter((h) => hecho(h, h.completions[dia])).length };
}
// Agrupa por rutina respetando el orden de la lista.
export function porRutina(habitos) {
  const m = new Map();
  habitos.forEach((h) => m.set(h.routine, [...(m.get(h.routine) ?? []), h]));
  return m;
}
// Coloca un hábito en una rutina y posición. Los demás, archivados incluidos, no se tocan.
export function mover(d, id, rutina, pos) {
  const h = d.habits.find((x) => x.id === id);
  if (!h) return;
  const grupos = porRutina(d.habits.filter((x) => !x.archived && x.id !== id));
  h.routine = rutina;
  const g = grupos.get(rutina) ?? [];
  g.splice(pos, 0, h); grupos.set(rutina, g);
  d.habits = [...[...grupos.values()].flat(), ...d.habits.filter((x) => x.archived && x.id !== id)];
}

export const crear = (alFallar) => crearAlmacen({ clave: 'cadena-data', vacio, normalizar, valido, alFallar });
