import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

// Un navegador de mentira y un reloj parado, para que el resultado no dependa del día.
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.document = { addEventListener() {} };
const Reloj = Date;
function hoyEs(dia) {
  globalThis.Date = class extends Reloj {
    constructor(...a) { super(...(a.length ? a : [`${dia}T12:00:00`])); }
    static now() { return new Reloj(`${dia}T12:00:00`).getTime(); }
  };
}
test('el modo sin conexión guarda todos los archivos', () => {
  const sw = readFileSync('service-worker.js', 'utf8');
  const lista = [...sw.slice(0, sw.indexOf('];')).matchAll(/'([a-z][^' ]*\.[a-z0-9]+)'/g)].map((m) => m[1]);
  lista.forEach((f) => assert.ok(existsSync(f), `falta ${f}`));
  assert.ok(sw.includes(`VERSION = '${readFileSync('js/version.js', 'utf8').match(/'(.*?)'/)[1]}'`), 'js/version.js y service-worker.js deben tener la misma versión');
  readdirSync('js').forEach((f) => assert.ok(lista.includes(`js/${f}`), `js/${f} no está en service-worker.js`));
});

hoyEs('2026-12-31'); // jueves
const d = await import('../js/datos.js');
const { mensaje } = await import('../supabase/functions/avisos/mensaje.js');
const habito = (dias, x = {}) => d.normalizar({ habits: [{ id: 'a', name: 'g', emoji: '📖', createdAt: '2026-12-01', completions: Object.fromEntries(dias.map((f) => [f, 'done'])), ...x }] }).habits[0];

test('racha diaria: el descanso no la rompe y hoy no cuenta en contra', () => {
  const h = habito(['2026-12-27', '2026-12-28', '2026-12-30']);
  assert.equal(d.racha(h), 1);
  h.completions['2026-12-29'] = 'skip';
  assert.equal(d.racha(h), 3);
});
test('veces por semana: solo obliga cuando ya no sobran días', () => {
  hoyEs('2026-12-31');
  assert.equal(d.toca(habito([], { weekly: 3 }), '2026-12-31'), false);
  hoyEs('2027-01-01');
  assert.equal(d.toca(habito([], { weekly: 3 }), '2027-01-01'), true);
  hoyEs('2026-12-31');
});
test('racha semanal: la semana en curso no la rompe', () => {
  const h = habito(['2026-12-14', '2026-12-16', '2026-12-18', '2026-12-21', '2026-12-22', '2026-12-27', '2026-12-28'], { weekly: 3 });
  assert.equal(d.racha(h), 2);
});
test('reordenar nunca pierde hábitos', () => {
  const datos = d.normalizar({ habits: ['a', 'b', 'c', 'z'].map((id) => ({ id, name: id, routine: id === 'c' ? 'Noche' : 'Mañana', archived: id === 'z' })) });
  d.mover(datos, 'a', 'Noche', 1);
  assert.deepEqual(datos.habits.map((h) => h.id), ['b', 'c', 'a', 'z']);
  assert.equal(datos.habits[2].routine, 'Noche');
});
test('los entrenamientos se marcan una sola vez', () => {
  const datos = { habits: [habito([], { auto: 'gimnasio', autoDesde: '2026-12-30' })] }, h = datos.habits[0];
  assert.equal(d.marcarEntrenos(datos, { '2026-12-29': true, '2026-12-31': true }), 1);
  delete h.completions['2026-12-31'];
  assert.equal(d.marcarEntrenos(datos, { '2026-12-31': true }), 0);
  assert.equal(h.completions['2026-12-31'], undefined);
});
test('el recordatorio dice lo mismo que la app', () => {
  const ahora = new Reloj('2026-12-31T21:00:00Z');
  const datos = { habits: [habito([]), habito(['2026-12-31']), habito([], { weekly: 3 }), habito([], { archived: true })] };
  assert.equal(mensaje('habitos', datos, 'Atlantic/Canary', ahora).titulo, 'Te queda 1 hábito');
  assert.equal(mensaje('habitos', { habits: [habito(['2026-12-31'])] }, 'Atlantic/Canary', ahora), null);
  // Con la medianoche de cada huso horario.
  assert.ok(mensaje('habitos', { habits: [habito(['2026-12-31'])] }, 'Asia/Tokyo', ahora));
});
