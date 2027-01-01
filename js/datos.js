// Datos de los hábitos y cálculos (rachas, porcentajes). Aquí no hay nada de pantalla.
import { crearAlmacen } from './almacen.js';
import { diaSemana, hoy, lunesDe, sumar } from './fechas.js';

export const COLORES = ['#0b8465', '#2a68cf', '#7950cf', '#b93a7e', '#c4452c', '#96610a', '#0b7690'];
const TODOS = [0, 1, 2, 3, 4, 5, 6];
// Momentos del día en el orden en que se muestran. Después van los que escriba el usuario.
export const TODO_EL_DIA = 'Todo el día';
export const MOMENTOS = [TODO_EL_DIA, 'Mañana', 'Tarde', 'Noche'];
const RUTINAS_ANTIGUAS = { anytime: TODO_EL_DIA, morning: 'Mañana', afternoon: 'Tarde', evening: 'Noche' };

export const valido = (d) => Boolean(d) && Array.isArray(d.habits) && d.habits.every((h) => h && typeof h.name === 'string' && h.id);
export const vacio = () => ({ habits: [] });

// Completa lo que falte en datos de versiones anteriores, sin quitar nada.
export function normalizar(d) {
  d.habits.forEach((h) => {
    h.completions ??= {}; h.notes ??= {};
    if (!Array.isArray(h.frequency) || !h.frequency.length) h.frequency = [...TODOS];
    h.weekly = Number(h.weekly) > 0 ? Math.min(7, Number(h.weekly)) : null; // veces por semana, o null si va por días
    h.type ??= 'boolean'; h.archived ??= false; h.emoji ??= '✅';
    h.createdAt ??= Object.keys(h.completions).sort()[0] ?? hoy();
    h.routine = (h.routine || RUTINAS_ANTIGUAS[h.timeOfDay] || TODO_EL_DIA).trim();
    if (h.routine === 'General') h.routine = TODO_EL_DIA;
    if (!COLORES.includes(h.color)) h.color = COLORES[[...String(h.id)].reduce((n, c) => n + c.charCodeAt(0), 0) % COLORES.length];
    for (const f in h.completions) if (h.completions[f] === true) h.completions[f] = 'done';
  });
  return d;
}

export const hecho = (h, v) => v === 'done' || (h.type === 'numeric' && typeof v === 'number' && v >= h.target);
// Veces hecho en la semana de ese día.
export function enSemana(h, dia) {
  const lunes = lunesDe(dia);
  let n = 0;
  for (let i = 0; i < 7; i++) if (hecho(h, h.completions[sumar(lunes, i)])) n++;
  return n;
}
// Un hábito de «3 veces por semana» solo obliga cuando ya no sobran días para llegar.
export function toca(h, dia) {
  if (!h.weekly) return h.frequency.includes(diaSemana(dia));
  if (dia < hoy()) return false;
  const quedanDias = 7 - ((diaSemana(dia) + 6) % 7);
  const faltan = h.weekly - enSemana(h, dia) + (hecho(h, h.completions[dia]) ? 1 : 0);
  return faltan > 0 && faltan >= quedanDias;
}
// Lo que suma cada toque en los hábitos de cantidad.
export function paso(h) {
  if (h.step > 0) return h.step;
  if (h.target <= 12) return 1;
  const pot = 10 ** Math.floor(Math.log10(h.target / 8));
  return [1, 2, 2.5, 5, 10].find((x) => x * pot >= h.target / 8) * pot;
}
const inicio = (h) => { const p = Object.keys(h.completions).sort()[0]; return p && p < h.createdAt ? p : h.createdAt; };

// Semanas desde el inicio: { lunes, n (veces hecho), actual }
function semanas(h, desde = inicio(h)) {
  const l = [], ahora = lunesDe(hoy());
  for (let s = lunesDe(desde > inicio(h) ? desde : inicio(h)); s <= ahora; s = sumar(s, 7)) l.push({ n: enSemana(h, s), actual: s === ahora, primera: s < inicio(h) });
  return l;
}
// La racha se mide en días o, si el hábito va por veces a la semana, en semanas cumplidas.
export function racha(h) {
  if (h.weekly) {
    let r = 0;
    for (const s of semanas(h).reverse()) { if (s.n >= h.weekly) r++; else if (!s.actual) break; }
    return r;
  }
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
  if (h.weekly) { let m = 0, r = 0; for (const s of semanas(h)) { if (s.n >= h.weekly) m = Math.max(m, ++r); else if (!s.actual) r = 0; } return m; }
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
  if (h.weekly) {
    const l = semanas(h, desde).filter((s) => s.n >= h.weekly || (!s.actual && !s.primera));
    return l.length ? Math.round((l.reduce((t, s) => t + Math.min(1, s.n / h.weekly), 0) / l.length) * 100) : null;
  }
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
  const puesto = (r) => { const i = MOMENTOS.indexOf(r); return i < 0 ? MOMENTOS.length : i; };
  return new Map([...m].sort(([a], [b]) => puesto(a) - puesto(b)));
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

// Porcentaje cumplido cada día de la semana (0 = domingo) en los últimos 90 días.
export function porDiaSemana(h) {
  const r = Array.from({ length: 7 }, () => ({ si: 0, total: 0 })), desde = sumar(hoy(), -89);
  for (let d = inicio(h) > desde ? inicio(h) : desde; d <= hoy(); d = sumar(d, 1)) {
    const v = h.completions[d], ok = hecho(h, v), x = r[diaSemana(d)];
    if (v === 'skip' || (!ok && (d === hoy() || (!h.weekly && !toca(h, d))))) continue;
    x.total++; if (ok) x.si++;
  }
  return r.map((x) => (x.total ? Math.round((x.si / x.total) * 100) : null));
}
// Rachas que se celebran: en días o, si va por semanas, en semanas.
const HITOS = [7, 21, 30, 50, 100, 150, 200, 365, 500, 1000], HITOS_SEMANA = [4, 12, 26, 52, 104];
export function hitoNuevo(h) {
  const n = racha(h);
  if (!(h.weekly ? HITOS_SEMANA : HITOS).includes(n) || h.hitos?.[n] === hoy()) return null;
  h.hitos = { ...h.hitos, [n]: hoy() };
  return n;
}
// Resumen de un mes: días completos y porcentaje cumplido. El día de hoy no resta.
export function resumenMes(habitos, dias) {
  let completos = 0, total = 0, si = 0;
  dias.filter((d) => d <= hoy()).forEach((d) => {
    const b = balance(habitos, d);
    if (b.total && b.hechos === b.total) completos++;
    if (d === hoy()) { total += b.hechos; si += b.hechos; } else { total += b.total; si += b.hechos; }
  });
  return { completos, pct: total ? Math.round((si / total) * 100) : null };
}
// Marca un hábito enlazado con los días entrenados en Gimnasio. Cada día se marca una sola vez,
// para respetar que luego lo desmarques a mano. Devuelve cuántos días nuevos ha marcado.
export function marcarEntrenos(d, historial) {
  let n = 0;
  d.habits.filter((h) => h.auto === 'gimnasio').forEach((h) => {
    h.autoVistos ??= [];
    Object.keys(historial ?? {}).filter((dia) => historial[dia] && dia >= h.autoDesde && !h.autoVistos.includes(dia)).forEach((dia) => {
      h.autoVistos.push(dia);
      if (!hecho(h, h.completions[dia])) { h.completions[dia] = 'done'; n++; }
    });
  });
  return n;
}

export const crear = (alFallar) => crearAlmacen({ clave: 'cadena-data', vacio, normalizar, valido, alFallar });
