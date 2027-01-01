// Pantallas de la app de hábitos.
import { abrirHoja, avisar, avisoInstalar, cabecera, cadena, calendario, cerrarHoja, esc, hayHoja, icon, on, pantallaDeError, pestanas, pintarEn, plural, preguntar, sumarMes, uid, vibrar } from './ui.js';
import { aFecha, corta, corte, DIAS, diasDelMes, hoy, larga, LETRAS, lunesDe, mesDe, SEMANA, diaSemana, sumar } from './fechas.js';
import { balance, COLORES, crear, enSemana, exito, hecho, hitoNuevo, marcarEntrenos, mejorRacha, MOMENTOS, mover, paso, porDiaSemana, porRutina, racha, resumenMes, toca, TODO_EL_DIA, vacio, valido } from './datos.js';
import { EMOJIS } from './emojis.js';
import { activarGestos } from './gestos.js';
import { escribir, leer } from './almacen.js';
import { crearAjustes } from './ajustes.js';
import { crearCuenta, mmss, pitar, prepararSonido } from './cuenta-atras.js';
import { activarSinConexion } from './sin-conexion.js';

const raiz = document.getElementById('app');
const almacen = crear((m) => avisar(m, { dura: 9000 }));
let vista = 'hoy', verArchivados = false, mes = mesDe(hoy()), diaPintado = hoy();
let dsel = hoy(); // día que se ve en la pantalla Hoy
let recien = null; // hábito recién marcado, para animar solo su botón
let soloPendientes = leer('cadena-pendientes') === '1';

const habitos = () => almacen.datos.habits;
const activos = () => habitos().filter((h) => !h.archived);
const buscar = (id) => habitos().find((h) => h.id === id);
const guardar = () => { almacen.guardar(); pintar(); };
const nota = (h, d) => (h.notes[d] ?? '').trim();
const pendiente = (h, d) => toca(h, d) && h.completions[d] !== 'skip' && !hecho(h, h.completions[d]);
const diaCorto = (d) => (d === hoy() ? 'Hoy' : d === sumar(hoy(), -1) ? 'Ayer' : DIAS[diaSemana(d)]);
const medida = (h) => `${h.target.toLocaleString('es-ES')}${h.unit ? ` ${h.unit}` : ''}`;

// ---------- Hoy ----------
function dia(h, d) {
  const v = h.completions[d];
  const clase = hecho(h, v) ? 'on' : v === 'skip' ? 'skip' : typeof v === 'number' ? 'part' : toca(h, d) ? '' : 'off';
  return { clase, extra: `${d === dsel ? 'today' : ''} ${d > hoy() ? 'next' : ''}` };
}
function semana(h) {
  const dias = Array.from({ length: 7 }, (_, i) => sumar(hoy(), i - 6));
  return cadena(dias.map((d) => ({ ...dia(h, d), texto: LETRAS[diaSemana(d)], attrs: `data-do="detalle" data-id="${h.id}" data-dia="${d}" aria-label="${larga(d)}"` })), `--c:${h.color}`);
}
function boton(h) {
  const v = h.completions[dsel], ok = hecho(h, v);
  let dentro = '', clase = ok ? `done ${recien === h.id ? 'new' : ''}` : '';
  if (ok) dentro = icon('check');
  else if (v === 'skip') { dentro = icon('pause'); clase = 'rest'; }
  else if (h.type === 'timer' && dsel === hoy()) dentro = icon('play');
  else if (h.type === 'numeric') dentro = v ? `<b>${Math.round((v / h.target) * 100)}%</b>` : icon('plus');
  const que = ok ? 'Desmarcar' : h.type === 'numeric' ? `Sumar ${paso(h).toLocaleString('es-ES')} a` : 'Marcar';
  return `<button class="tick ${clase} ${toca(h, dsel) || h.weekly ? '' : 'free'}" data-do="marcar" data-id="${esc(h.id)}" aria-label="${que} ${esc(h.name)}">${dentro}</button>`;
}
function linea(h) {
  const n = racha(h), v = h.completions[dsel];
  if (v === 'skip') return 'Descanso';
  if (typeof v === 'number' && !hecho(h, v)) return `${v.toLocaleString('es-ES')} de ${medida(h)}`;
  if (h.weekly) return `${enSemana(h, dsel)} de ${h.weekly} esta semana${n > 1 ? `, ${n} semanas seguidas` : ''}`.replace('esta semana', dsel < lunesDe(hoy()) ? 'esa semana' : 'esta semana');
  if (!toca(h, dsel) && !hecho(h, v)) return 'No toca';
  if (n) return plural(n, 'día seguido', 'días seguidos');
  return h.type === 'numeric' ? medida(h) : h.type === 'timer' ? `${h.duration} min` : 'Empieza hoy';
}
const tarjeta = (h) => `<div class="habit" data-k="h-${esc(h.id)}" data-id="${esc(h.id)}" style="--c:${h.color}" ${h.archived ? 'data-fijo' : ''}>
  <span class="under left">${h.archived ? `${icon('archive')}Recuperar` : `${icon('pause')}${h.completions[dsel] === 'skip' ? 'Quitar descanso' : 'Descanso'}`}</span><span class="under right ${h.archived ? 'bad' : ''}">${h.archived ? `Eliminar${icon('trash')}` : `Editar${icon('edit')}`}</span>
  <article class="card"><div class="card-top">
    <button class="open" data-do="detalle" data-id="${esc(h.id)}" data-dia="${dsel}"><span class="emoji">${esc(h.emoji)}</span><span class="grow"><strong>${esc(h.name)}</strong><small>${linea(h)}${nota(h, dsel) ? icon('note') : ''}</small></span></button>
    ${h.archived ? '' : boton(h)}</div>${h.archived ? '' : semana(h)}</article></div>`;

// Los últimos siete días: se toca uno para ver o corregir ese día.
function tira(lista) {
  return `<div class="week">${Array.from({ length: 7 }, (_, i) => sumar(hoy(), i - 6)).map((d) => {
    const b = balance(lista, d), p = b.total ? Math.round((b.hechos / b.total) * 100) : 0;
    return `<button data-do="ver-dia" data-dia="${d}" aria-pressed="${d === dsel}" aria-label="${larga(d)}, ${b.hechos} de ${b.total}"><span>${LETRAS[diaSemana(d)]}</span><i class="${p === 100 ? 'full' : ''}" style="--a:${p * 3.6}deg"><b>${p === 100 ? icon('check') : Number(d.slice(8))}</b></i></button>`;
  }).join('')}</div>`;
}
const IDEAS = [
  ['💧', 'Beber agua', { type: 'numeric', target: 2000, unit: 'ml', routine: TODO_EL_DIA }], ['🧘', 'Meditar', { type: 'timer', duration: 10, routine: 'Mañana' }],
  ['🏋️', 'Ir al gimnasio', { weekly: 3, routine: 'Tarde' }], ['🚶', 'Salir a caminar', { type: 'timer', duration: 30, routine: 'Tarde' }],
  ['📖', 'Leer', { type: 'numeric', target: 10, unit: 'páginas', routine: 'Noche' }], ['🧴', 'Skincare', { routine: 'Noche' }],
  ['📵', 'Un rato sin móvil', { routine: TODO_EL_DIA }], ['🛌', 'Acostarme pronto', { routine: 'Noche' }],
];
const ideas = () => `<div class="chips ideas">${IDEAS.map(([e, n], i) => `<button data-do="idea" data-i="${i}">${e} ${n}</button>`).join('')}</div>`;
const elegidas = new Set();
function bienvenida() {
  const n = elegidas.size;
  return `${avisoInstalar()}<header class="top"><div><h1>¿Qué quieres hacer cada día?</h1><p>Elige dos o tres para empezar. Podrás cambiarlo todo después.</p></div></header>
    <div class="picks">${IDEAS.map(([e, t], i) => `<button data-do="elegir" data-i="${i}" aria-pressed="${elegidas.has(i)}" style="--c:${COLORES[i % COLORES.length]}"><span class="emoji">${e}</span><strong>${t}</strong><span class="mark">${icon('check')}</span></button>`).join('')}</div>
    <div class="btns"><button class="btn main" data-do="empezar" ${n ? '' : 'disabled'}>${n ? `Empezar con ${plural(n, 'hábito', 'hábitos')}` : 'Elige al menos uno'}</button></div>
    <button class="btn plain" data-do="editar">Crear el mío desde cero</button>`;
}

function vistaHoy() {
  if (verArchivados) {
    const lista = habitos().filter((h) => h.archived);
    return `<header class="top"><h1>Archivados</h1><button class="round" data-do="archivados" aria-label="Volver">${icon('close')}</button></header>
      ${lista.length ? `<p class="hint">Conservan su historial. Desliza a la derecha para recuperar uno.</p><section class="section" data-rutina="">${lista.map(tarjeta).join('')}</section>` : '<div class="empty"><h2>No hay hábitos archivados</h2></div>'}`;
  }
  const lista = activos(), b = balance(lista, dsel), faltan = lista.filter((h) => pendiente(h, dsel)).length;
  const archivados = habitos().length - lista.length;
  const pie = archivados ? `<button class="link" data-do="archivados" style="margin:18px 4px 0">Ver archivados (${archivados})</button>` : '';
  const mas = `<button class="round main" data-do="editar" aria-label="Nuevo hábito">${icon('plus')}</button>`;
  if (!habitos().length) return bienvenida();
  if (!lista.length) return `<header class="top"><div><h1>Hoy</h1><p>${larga(hoy())}</p></div>${mas}</header><div class="empty"><h2>No tienes hábitos activos</h2><p>Recupera uno de los archivados o crea otro.</p></div>${pie}`;
  const esHoy = dsel === hoy();
  const titulo = !esHoy ? diaCorto(dsel) : !b.total ? 'Hoy no toca nada' : !faltan ? 'Todo hecho por hoy' : faltan === 1 ? 'Te queda 1 hábito' : `Te quedan ${faltan} hábitos`;
  const ver = soloPendientes ? lista.filter((h) => pendiente(h, dsel) || (h.weekly && enSemana(h, dsel) < h.weekly && !hecho(h, h.completions[dsel]) && h.completions[dsel] !== 'skip')) : lista;
  const parados = lista.filter((h) => h.completions[dsel] === 'skip').length;
  const quitar = parados > 1 ? `<button class="link rest-all" data-do="quitar-descanso">${icon('restart')}Quitar el descanso de ${parados} hábitos</button>` : '';
  const descanso = lista.filter((h) => pendiente(h, dsel)).length > 1 ? `<button class="link rest-all" data-do="descansar-todo">${icon('moon')}Descansar de todo ${esHoy ? 'hoy' : 'este día'}</button>` : '';
  const grupos = [...porRutina(ver)].map(([r, hs]) => `<section class="section" data-k="r-${esc(r)}" data-rutina="${esc(r)}" ${soloPendientes ? '' : 'data-ordenable'}><div class="section-head"><h2>${esc(r)}</h2>${hs.filter((h) => pendiente(h, dsel)).length > 1 ? `<button class="link" data-do="rutina" data-r="${esc(r)}">Marcar todo</button>` : ''}</div>${hs.map(tarjeta).join('')}</section>`);
  return `${avisoInstalar()}<header class="top"><div><h1>${titulo}</h1><p>${larga(dsel)}</p></div>${mas}</header>${tira(lista)}
    <div class="under-week">${esHoy ? '' : '<button class="link" data-do="ver-dia">Volver a hoy</button>'}<button class="link" data-do="pendientes" aria-pressed="${soloPendientes}">${soloPendientes ? 'Ver todos' : 'Ver solo lo pendiente'}</button></div>
    ${grupos.join('') || '<div class="empty"><h2>Nada pendiente</h2><p>Ya está todo. Puedes cerrar la app tranquilo.</p></div>'}${descanso}${quitar}${pie}`;
}

// ---------- Progreso ----------
let periodo = 'mes';
// El último año, una columna por semana. Cuanto más intenso, más hábitos cumplidos.
function anual(lista) {
  const fin = hoy(), ini = lunesDe(sumar(fin, -364)), celdas = [], meses = [];
  let completos = 0, conAlgo = 0, col = 0;
  for (let d = ini; d <= fin; d = sumar(d, 1)) {
    const b = balance(lista, d), p = b.total ? b.hechos / b.total : 0;
    if (p === 1) completos++; if (b.hechos) conAlgo++;
    if (diaSemana(d) === 1) { col++; if (Number(d.slice(8)) <= 7) meses.push([col, aFecha(d).toLocaleDateString('es-ES', { month: 'short' })]); }
    celdas.push(`<i class="${d === fin ? 'now' : ''}" style="--v:${p ? 25 + Math.round(p * 3) * 25 : 0}%"></i>`);
  }
  return `<dl class="stats"><div><dt>Días completos</dt><dd>${completos}</dd></div><div><dt>Días con algo hecho</dt><dd>${conAlgo}</dd></div></dl>
    <div class="panel"><div class="year" role="img" aria-label="Último año: ${completos} días completos"><div class="months">${meses.map(([c, m]) => `<span style="grid-column:${c}">${m}</span>`).join('')}</div><div class="cells">${celdas.join('')}</div></div></div>
    <p class="hint">Los últimos doce meses. Cuanto más oscuro, más hábitos cumpliste ese día.</p>`;
}
function vistaProgreso() {
  const lista = activos();
  if (!lista.length) return '<header class="top"><h1>Progreso</h1></header><div class="empty"><h2>Todavía no hay nada que contar</h2><p>Crea un hábito y aquí verás cómo te va cada mes.</p></div>';
  const cal = calendario(mes, (d) => {
    const b = balance(lista, d);
    if (d > hoy() || !b.total) return { clase: 'off', extra: d > hoy() ? 'next' : '' };
    const p = b.hechos / b.total;
    return { clase: p === 1 ? 'on' : p ? 'part' : '', extra: `${d === hoy() ? 'today' : ''} fill`, attrs: `data-do="dia" data-dia="${d}" style="--p:${Math.round(p * 100)}%" aria-label="${larga(d)}: ${b.hechos} de ${b.total}"` };
  });
  const desde = sumar(hoy(), -29), r = resumenMes(lista, diasDelMes(mes)), antes = resumenMes(lista, diasDelMes(sumarMes(mes, -1)));
  const dif = r.pct !== null && antes.pct !== null ? r.pct - antes.pct : null;
  return `<header class="top"><h1>Progreso</h1></header>
    <div class="segments" style="margin-bottom:18px">${[['mes', 'Mes'], ['ano', 'Año']].map(([p, t]) => `<button data-do="periodo" data-p="${p}" aria-pressed="${periodo === p}">${t}</button>`).join('')}</div>
    ${periodo === 'ano' ? anual(lista) : `    <dl class="stats"><div><dt>Cumplido</dt><dd>${r.pct === null ? '–' : `${r.pct} %`}</dd></div><div><dt>Días completos</dt><dd>${r.completos}</dd></div>${dif === null ? '' : `<div><dt>Frente al mes anterior</dt><dd>${dif > 0 ? '+' : ''}${dif}<small> puntos</small></dd></div>`}</dl><div class="panel">${cal}</div><p class="hint">Un día lleno significa que cumpliste todos los hábitos que tocaban.</p>`}
    <section class="section"><div class="section-head"><h2>Últimos 30 días</h2></div><div class="list">${lista.map((h) => ({ h, p: exito(h, desde) })).sort((a, b) => (b.p ?? -1) - (a.p ?? -1)).map(({ h, p }) => `<button class="item" data-do="detalle" data-id="${esc(h.id)}"><span class="emoji" style="--c:${h.color}">${esc(h.emoji)}</span><span class="grow">${esc(h.name)}<span class="meter" style="--c:${h.color}"><i style="width:${p ?? 0}%"></i></span></span><b class="num">${p === null ? 'Nuevo' : `${p} %`}</b></button>`).join('')}</div></section>`;
}

// ---------- Pintar ----------
const ajustes = crearAjustes({
  app: 'habitos', almacen, vacio, valido, pintar: () => pintar(),
  estaVacio: () => !habitos().length,
  resumen: (d) => plural(d.habits.length, 'hábito', 'hábitos'),
  avisoTexto: 'Te llegará un aviso a estas horas solo si te queda algún hábito por hacer.', horaInicial: '21:00',
  alSincronizar: traerEntrenos,
});
// Si hay un hábito enlazado con Gimnasio, mira en la nube qué días has entrenado.
async function traerEntrenos(nube) {
  if (!habitos().some((h) => h.auto === 'gimnasio')) return;
  try {
    const [fila] = await nube.consultar('/rest/v1/app_data?app=eq.gimnasio&select=historial:data->history');
    if (marcarEntrenos(almacen.datos, fila?.historial)) { guardar(); refrescarDetalle(); avisar('Entrenamiento marcado desde Gimnasio'); }
  } catch { /* se intentará en la próxima sincronización */ }
}
const ajusteCorte = () => `<section class="section"><div class="section-head"><h2>El día acaba a las</h2></div><div class="segments">${[[0, '0:00'], [2, '2:00'], [4, '4:00']].map(([h, t]) => `<button data-do="corte" data-h="${h}" aria-pressed="${corte() === h}">${t}</button>`).join('')}</div><p class="hint">Si te acuestas tarde, lo que marques antes de esa hora contará para el día anterior.</p></section>`;
function pintar() { try { pintarVista(); } catch (e) { pantallaDeError(raiz, e); } }
function pintarVista() {
  diaPintado = hoy();
  pintarEn(raiz, `<main class="screen" data-k="${vista}${verArchivados ? '-arch' : ''}">${{ hoy: vistaHoy, progreso: vistaProgreso, ajustes: () => ajustes.html(ajusteCorte()) }[vista]()}</main>${pestanas([['hoy', 'today', 'Hoy'], ['progreso', 'chart', 'Progreso'], ['ajustes', 'settings', 'Ajustes']], vista)}`);
  recien = null;
  // Número sobre el icono: cuántos quedan hoy (el iPhone lo muestra si has permitido los avisos).
  if (window.Notification?.permission === 'granted') navigator.setAppBadge?.(activos().filter((h) => pendiente(h, hoy())).length).catch(() => {});
}

function celebrar() {
  const b = balance(activos(), hoy());
  if (b.total && b.hechos >= b.total) confeti();
}
function confeti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (let i = 0; i < 44; i++) {
    const p = document.createElement('i'); p.className = 'confetti'; p.style.background = COLORES[i % COLORES.length];
    (document.querySelector('dialog[open]:not(.leaving)') ?? document.body).append(p);
    const x = (Math.random() - 0.5) * innerWidth, y = -Math.random() * innerHeight * 0.45;
    p.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${x * 0.8}px, ${y}px) rotate(${x}deg)`, opacity: 1, offset: 0.4, easing: 'ease-in' }, { transform: `translate(${x}px, ${innerHeight * 0.4}px) rotate(${x * 4}deg)`, opacity: 0 }], { duration: 1500 + Math.random() * 700, easing: 'ease-out' }).onfinish = () => p.remove();
  }
}

// ---------- Marcar ----------
function mostrarHito(h, n) {
  const unidad = h.weekly ? 'semanas seguidas' : 'días seguidos';
  abrirHoja(`<div class="sheet-head"><span></span><button class="round" data-do="cerrar" aria-label="Cerrar">${icon('close')}</button></div>
    <div class="milestone" style="--c:${h.color}"><span class="emoji">${esc(h.emoji)}</span><b>${n}</b><h2>${unidad}</h2><p>${esc(h.name)}. ${n >= mejorRacha(h) ? 'Es tu mejor racha hasta ahora.' : `Tu mejor racha es de ${mejorRacha(h)}.`}</p></div>
    <div class="btns"><button class="btn main" data-do="cerrar">Seguir</button></div>`, { pequena: true });
  vibrar([20, 60, 20]); confeti();
}
function poner(h, d, valor) {
  const antes = balance(activos(), hoy()).hechos;
  if (valor === null) delete h.completions[d]; else h.completions[d] = valor;
  if (d === dsel && hecho(h, valor)) recien = h.id;
  const hito = d === hoy() && hecho(h, valor) ? hitoNuevo(h) : null;
  guardar(); refrescarDetalle();
  if (hito) setTimeout(() => { if (hayHoja()) avisar(`${h.name}: ${hito} ${h.weekly ? 'semanas' : 'días'} seguidos`, { dura: 4000 }); else mostrarHito(h, hito); }, 450);
  else if (d === hoy() && balance(activos(), hoy()).hechos > antes) celebrar();
}
let marca = null; // { id, dia } de la hoja de cantidad o temporizador
function registrar(h, d) {
  if (hecho(h, h.completions[d])) {
    const v = h.completions[d];
    poner(h, d, null);
    avisar(`${h.name}: desmarcado`, { boton: 'Deshacer', hacer: () => { const x = buscar(h.id); if (x) poner(x, d, v); } });
  } else if (h.type === 'numeric') {
    // Cada toque suma; el aviso permite escribir la cifra exacta.
    const v = typeof h.completions[d] === 'number' ? h.completions[d] : 0, total = Math.round((v + paso(h)) * 100) / 100;
    poner(h, d, total); vibrar(10);
    avisar(`${total.toLocaleString('es-ES')} de ${medida(h)}`, { boton: 'Escribir cantidad', dura: 5000, hacer: () => { const x = buscar(h.id); if (x) abrirCantidad(x, d); } });
  }
  else if (h.type === 'timer' && d === hoy()) abrirTemporizador(h);
  else { poner(h, d, 'done'); vibrar(10); }
}
function abrirCantidad(h, d) {
  marca = { id: h.id, dia: d };
  const v = typeof h.completions[d] === 'number' ? h.completions[d] : 0, n = paso(h);
  abrirHoja(`${cabecera(h.name)}<p class="hint" style="margin-top:0">Objetivo: ${esc(medida(h))}</p>
    <div class="stepper"><button class="round" data-do="paso" data-n="${-n}" aria-label="Quitar ${n}">${icon('minus')}</button><input id="cantidad" type="number" inputmode="decimal" step="any" min="0" value="${v || ''}" placeholder="0" aria-label="Cantidad"><button class="round main" data-do="paso" data-n="${n}" aria-label="Añadir ${n}">${icon('plus')}</button></div>
    <div class="btns"><button class="btn" data-do="cantidad-toda">Completar</button><button class="btn main" data-do="cantidad-ok">Guardar</button></div>`, { pequena: true });
}
const cuenta = crearCuenta({
  alPasar() { const t = document.getElementById('tiempo'); if (!t) return; t.textContent = mmss(cuenta.segundos); document.getElementById('tiempo-boton').innerHTML = cuenta.enMarcha ? `${icon('pause')}Pausar` : `${icon('play')}${cuenta.segundos < cuenta.total ? 'Seguir' : 'Empezar'}`; document.getElementById('tiempo-barra').style.width = `${100 - (cuenta.segundos / cuenta.total) * 100}%`; },
  alAcabar() { pitar(); vibrar([100, 80, 100]); terminarTiempo(); },
});
let bloqueo = null;
const despierto = async (si) => { try { if (si) bloqueo = await navigator.wakeLock?.request('screen'); else { await bloqueo?.release(); bloqueo = null; } } catch { /* no disponible */ } };
document.addEventListener('visibilitychange', () => { if (!document.hidden && cuenta.enMarcha) despierto(true); });
function abrirTemporizador(h) {
  marca = { id: h.id, dia: hoy() };
  abrirHoja(`${cabecera(h.name)}<div class="timer" id="tiempo" role="timer"></div><div class="meter big" style="--c:${h.color}"><i id="tiempo-barra"></i></div>
    <div class="btns"><button class="btn main with-icon" id="tiempo-boton" data-do="tiempo"></button></div><button class="btn" style="margin-top:10px" data-do="tiempo-fin">Ya lo he hecho</button>`,
  { pequena: true, alCerrar: () => { cuenta.pausar(); despierto(false); } });
  cuenta.fijar(h.duration * 60);
}
function terminarTiempo() { const { id, dia: d } = marca; cerrarHoja(); const h = buscar(id); if (h) poner(h, d, 'done'); }

// ---------- Detalle ----------
let det = null; // { id, dia, mes, hoja }
function htmlDetalle() {
  const h = buscar(det.id), d = det.dia, v = h.completions[d], estado = hecho(h, v) ? 'done' : v === 'skip' ? 'skip' : '';
  const notas = Object.keys(h.notes).filter((f) => nota(h, f) && f !== d).sort().reverse().slice(0, 30);
  const p = exito(h), uds = (n) => `${n}<small> ${h.weekly ? 'sem.' : n === 1 ? 'día' : 'días'}</small>`;
  const cal = calendario(det.mes, (f) => ({ ...dia(h, f), clase: f > hoy() ? 'off' : dia(h, f).clase, extra: `${f === hoy() ? 'today' : ''} ${f > hoy() ? 'next' : ''} ${f === d ? 'sel' : ''} ${nota(h, f) ? 'noted' : ''}`, attrs: f > hoy() ? 'disabled' : `data-do="elegir-dia" data-dia="${f}" aria-label="${larga(f)}"` }), `--c:${h.color}`);
  return `<div class="sheet-head"><h2>${esc(h.emoji)} ${esc(h.name)}</h2><span class="head-actions"><button class="round" data-do="editar" data-id="${esc(h.id)}" aria-label="Editar">${icon('edit')}</button><button class="round" data-do="cerrar" aria-label="Cerrar">${icon('close')}</button></span></div>
    <dl class="stats"><div><dt>Racha</dt><dd>${uds(racha(h))}</dd></div><div><dt>Mejor racha</dt><dd>${uds(mejorRacha(h))}</dd></div><div><dt>Cumplido</dt><dd>${p === null ? '–' : `${p} %`}</dd></div></dl>
    <div class="panel">${cal}</div>
    <section class="section"><div class="section-head"><h2>${d === hoy() ? 'Hoy' : larga(d)}</h2>${h.type === 'numeric' ? `<button class="link" data-do="cantidad">${typeof v === 'number' ? `${v.toLocaleString('es-ES')} de ${esc(medida(h))}` : 'Poner cantidad'}</button>` : ''}</div>
      <div class="segments">${[['', 'Sin hacer'], ['skip', 'Descanso'], ['done', 'Hecho']].map(([e, n]) => `<button data-do="estado" data-e="${e}" aria-pressed="${estado === e}">${n}</button>`).join('')}</div>
      <label class="field"><span>Nota</span><textarea class="input" data-change="nota" placeholder="Cómo fue, qué lo hizo fácil o difícil">${esc(h.notes[d] ?? '')}</textarea></label></section>
    ${(() => { const s = porDiaSemana(h); return s.filter((x) => x !== null).length < 4 ? '' : `<section class="section"><div class="section-head"><h2>Por día de la semana</h2></div><div class="panel"><div class="bars" style="--c:${h.color}">${SEMANA.map((i) => `<div><i class="${s[i] ? '' : 'none'}" style="height:${Math.max(4, (s[i] ?? 0) * 0.78)}%"></i><span aria-label="${DIAS[i]}: ${s[i] ?? 0} %">${LETRAS[i]}</span></div>`).join('')}</div></div></section>`; })()}
    ${notas.length ? `<section class="section"><div class="section-head"><h2>Otras notas</h2></div><div class="list">${notas.map((f) => `<button class="item" data-do="elegir-dia" data-dia="${f}"><span class="grow">${esc(nota(h, f))}<small>${corta(f)}</small></span></button>`).join('')}</div></section>` : ''}`;
}
function refrescarDetalle() { if (det && buscar(det.id)) det.hoja.pintar(htmlDetalle()); }

// ---------- Crear y editar ----------
let ed = null; // borrador del hábito que se edita
const nuevo = () => ({ busca: '', name: '', emoji: '💧', frequency: [...SEMANA], weekly: null, type: 'boolean', routine: TODO_EL_DIA, color: COLORES[habitos().length % COLORES.length] });
const sinTildes = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
function rejilla() {
  const q = sinTildes(ed.busca);
  const pool = EMOJIS.flatMap(([, l]) => l);
  let lista = q ? pool.filter(([e, t]) => e === ed.busca.trim() || t.split(' ').some((p) => p.startsWith(q))) : pool;
  // También vale cualquier emoji escrito con el teclado.
  const propio = ed.busca.match(/\p{Extended_Pictographic}[\u{fe0f}\u{200d}\u{1f3fb}-\u{1f3ff}\p{Extended_Pictographic}]*/u)?.[0];
  if (propio && !lista.some(([e]) => e === propio)) lista = [[propio, ''], ...lista];
  if (!q && !pool.some(([e]) => e === ed.emoji)) lista = [[ed.emoji, ''], ...lista];
  return lista.map(([e]) => `<button data-do="emoji" data-e="${esc(e)}" aria-pressed="${e === ed.emoji}">${e}</button>`).join('') || '<p class="hint">Nada con ese nombre. Puedes escribir un emoji con el teclado.</p>';
}
function htmlEditar() {
  const momentos = [...new Set([...MOMENTOS, ...habitos().map((h) => h.routine)])], propio = !momentos.includes(ed.routine);
  return `${cabecera(ed.id ? 'Editar hábito' : 'Nuevo hábito')}
    ${ed.id || ed.name ? '' : ideas()}
    <label class="field" style="margin-top:4px"><span>Nombre</span><input class="input" id="f-nombre" maxlength="40" placeholder="Leer 10 páginas" value="${esc(ed.name)}"></label>
    <div class="field"><span>Cada cuánto</span><div class="segments">${[['', 'Días fijos'], ['1', 'Veces por semana']].map(([w, n]) => `<button data-do="cada" data-w="${w}" aria-pressed="${Boolean(ed.weekly) === Boolean(w)}">${n}</button>`).join('')}</div></div>
    <div class="days" id="f-veces" style="margin-top:10px" ${ed.weekly ? '' : 'hidden'}>${[1, 2, 3, 4, 5, 6].map((n) => `<button data-do="veces" data-n="${n}" aria-pressed="${ed.weekly === n}" aria-label="${n} por semana">${n}</button>`).join('')}</div>
    <div id="f-dias" ${ed.weekly ? 'hidden' : ''}><div class="days" style="margin-top:10px">${SEMANA.map((d) => `<button data-do="freq" data-d="${d}" aria-pressed="${ed.frequency.includes(d)}" aria-label="${DIAS[d]}">${LETRAS[d]}</button>`).join('')}</div></div>
    <div class="field"><span>Cómo se mide</span><div class="segments">${[['boolean', 'Hecho o no'], ['numeric', 'Cantidad'], ['timer', 'Tiempo']].map(([t, n]) => `<button data-do="tipo" data-t="${t}" aria-pressed="${ed.type === t}">${n}</button>`).join('')}</div></div>
    <div class="row" id="f-num" ${ed.type === 'numeric' ? '' : 'hidden'}><label class="field"><span>Objetivo</span><input class="input" id="f-obj" type="number" inputmode="decimal" min="0" step="any" placeholder="2000" value="${ed.target ?? ''}"></label><label class="field"><span>Unidad</span><input class="input" id="f-uni" maxlength="10" placeholder="ml" value="${esc(ed.unit ?? '')}"></label><label class="field"><span>Cada toque</span><input class="input" id="f-paso" type="number" inputmode="decimal" min="0" step="any" placeholder="Auto" value="${ed.step ?? ''}"></label></div>
    <label class="field" id="f-tim" ${ed.type === 'timer' ? '' : 'hidden'}><span>Minutos</span><input class="input" id="f-min" type="number" inputmode="numeric" min="1" max="1440" placeholder="15" value="${ed.duration ?? ''}"></label>
    ${ajustes.nube.correo ? `<label class="switch" id="f-auto-caja" ${ed.type === 'boolean' ? '' : 'hidden'}><span>Marcarlo al entrenar<small>Se marca solo cuando guardas una sesión en Gimnasio</small></span><input type="checkbox" id="f-auto" ${ed.auto === 'gimnasio' ? 'checked' : ''}></label>` : ''}
    <div class="field"><span>Momento del día</span><div class="chips">${momentos.map((r) => `<button data-do="usar-rutina" data-r="${esc(r)}" aria-pressed="${ed.routine === r}">${esc(r)}</button>`).join('')}<button data-do="usar-rutina" aria-pressed="${propio}">Otro</button></div></div>
    <label class="field" id="f-otro" ${propio ? '' : 'hidden'}><span>Nombre del momento</span><input class="input" id="f-rut" maxlength="30" placeholder="Después de comer" value="${esc(ed.routine)}"></label>
    <div class="field"><span>Color</span><div class="colors">${COLORES.map((c, i) => `<button data-do="color" data-c="${c}" style="--c:${c}" aria-pressed="${ed.color === c}" aria-label="Color ${i + 1}"></button>`).join('')}</div></div>
    <label class="field"><span>Icono</span><input class="input" id="f-busca" type="search" placeholder="Buscar: agua, correr, leer" autocomplete="off"></label><div class="emojis" id="emojis">${ed.rejillaLista ? rejilla() : ''}</div>
    <div class="btns"><button class="btn main" data-do="guardar-habito">${ed.id ? 'Guardar cambios' : 'Crear hábito'}</button></div>
    ${ed.id ? `<div class="btns" style="margin-top:10px"><button class="btn" data-do="archivar">${ed.archived ? 'Recuperar' : 'Archivar'}</button><button class="btn danger" data-do="eliminar">Eliminar</button></div>` : ''}`;
}
document.addEventListener('input', (e) => { if (e.target.id === 'f-busca') { ed.busca = e.target.value; document.getElementById('emojis').innerHTML = rejilla(); } });
// Abre el editor y, si se cierra con cambios a medias, ofrece recuperarlos.
function campos(el) {
  const v = (i) => el.querySelector(i)?.value.trim() ?? '';
  return { name: v('#f-nombre'), routine: v('#f-rut'), target: v('#f-obj'), unit: v('#f-uni'), step: v('#f-paso'), duration: v('#f-min') };
}
function abrirEditor() {
  const mio = ed;
  mio.rejillaLista = false;
  const foto = () => JSON.stringify([campos(mio.hoja.el), mio.emoji, mio.frequency, mio.weekly, mio.type, mio.color]);
  mio.listo = false;
  mio.hoja = abrirHoja(htmlEditar(), { alCerrar: () => {
    if (mio.listo || foto() === inicial) return;
    avisar('Cambios sin guardar', { boton: 'Recuperar', hacer: () => { ed = { ...mio, ...campos(mio.hoja.el) }; abrirEditor(); } });
  } });
  const inicial = foto();
  setTimeout(() => { mio.rejillaLista = true; const c = mio.hoja.el.querySelector('#emojis'); if (c && !c.childElementCount) c.innerHTML = rejilla(); }, 360);
}
const unoDe = (el) => el.parentElement.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b === el));
function falta(id, texto) { const c = document.getElementById(id); c.classList.add('bad'); c.focus(); c.addEventListener('input', () => c.classList.remove('bad'), { once: true }); avisar(texto); }

function archivar(id) {
  const h = buscar(id); if (!h) return;
  h.archived = !h.archived; guardar();
  avisar(h.archived ? `${h.name}: archivado` : `${h.name}: recuperado`, { boton: 'Deshacer', hacer: () => { const x = buscar(id); if (x) { x.archived = !x.archived; guardar(); } } });
}
function eliminar(id) {
  const i = habitos().findIndex((h) => h.id === id); if (i < 0) return;
  const [h] = habitos().splice(i, 1); guardar();
  avisar(`${h.name}: eliminado`, { boton: 'Deshacer', hacer: () => { habitos().splice(Math.min(i, habitos().length), 0, h); guardar(); } });
}

on({
  elegir: ({ i }) => { const n = Number(i); if (!elegidas.delete(n)) elegidas.add(n); vibrar(8); pintar(); },
  empezar: () => {
    [...elegidas].sort((a, b) => a - b).forEach((i) => {
      const [emoji, name, extra] = IDEAS[i];
      habitos().push({ id: uid(), name, emoji, frequency: [...SEMANA], weekly: null, type: 'boolean', target: null, unit: null, step: null, duration: null, color: COLORES[i % COLORES.length], archived: false, createdAt: hoy(), completions: {}, notes: {}, ...extra });
    });
    elegidas.clear(); guardar(); scrollTo(0, 0);
    avisar(ajustes.nube.correo ? 'Todo listo. Toca el círculo cuando cumplas uno.' : 'Todo listo. En Ajustes puedes activar la copia en la nube.', { dura: 5000 });
  },
  periodo: ({ p }) => { periodo = p; pintar(); const y = raiz.querySelector('.year'); if (y) y.scrollLeft = y.scrollWidth; },
  'ver-dia': ({ dia: d = hoy() }) => { dsel = d; pintar(); },
  pendientes: () => { soloPendientes = !soloPendientes; escribir('cadena-pendientes', soloPendientes ? '1' : '0'); pintar(); },
  idea: ({ i }) => { const [emoji, name, extra] = IDEAS[i]; const abierta = hayHoja(); Object.assign(abierta ? ed : (ed = nuevo()), { emoji, name, type: 'boolean', weekly: null, ...extra }); if (abierta) ed.hoja.pintar(htmlEditar()); else abrirEditor(); },
  cada: ({ w }, el) => { ed.weekly = w ? ed.weekly || 3 : null; unoDe(el); const v = document.getElementById('f-veces'); v.hidden = !w; document.getElementById('f-dias').hidden = Boolean(w); if (w) unoDe(v.querySelector(`[data-n="${ed.weekly}"]`)); },
  veces: ({ n }, el) => { ed.weekly = Number(n); unoDe(el); },
  ir: ({ a }) => { vista = a; dsel = hoy(); verArchivados = false; mes = mesDe(hoy()); pintar(); scrollTo(0, 0); },
  archivados: () => { verArchivados = !verArchivados; pintar(); scrollTo(0, 0); },
  marcar: ({ id }) => {
    const h = buscar(id);
    if (h.completions[dsel] === 'skip') { poner(h, dsel, null); avisar('Descanso quitado'); } else registrar(h, dsel);
  },
  corte: ({ h }) => { escribir('dia-corte', h); dsel = hoy(); pintar(); },
  'quitar-descanso': () => {
    const d = dsel, l = activos().filter((h) => h.completions[d] === 'skip').map((h) => h.id);
    l.forEach((id) => { delete buscar(id).completions[d]; }); guardar();
    avisar('Descanso quitado', { boton: 'Deshacer', hacer: () => { l.forEach((id) => { const h = buscar(id); if (h) h.completions[d] = 'skip'; }); guardar(); } });
  },
  'descansar-todo': () => {
    const d = dsel, pend = activos().filter((h) => pendiente(h, d)), antes = pend.map((h) => [h.id, h.completions[d]]);
    pend.forEach((h) => { h.completions[d] = 'skip'; }); guardar();
    avisar('Día de descanso. Tus rachas siguen igual.', { boton: 'Deshacer', hacer: () => { antes.forEach(([id, v]) => { const h = buscar(id); if (!h) return; if (v === undefined) delete h.completions[d]; else h.completions[d] = v; }); guardar(); } });
  },
  rutina: ({ r }) => {
    const d = dsel, pend = activos().filter((h) => h.routine === r && pendiente(h, d)), antes = pend.map((h) => [h.id, h.completions[d]]);
    pend.forEach((h) => { h.completions[d] = h.type === 'numeric' ? h.target : 'done'; });
    guardar(); if (d === hoy()) celebrar();
    avisar(`${r}: ${plural(pend.length, 'hábito marcado', 'hábitos marcados')}`, { boton: 'Deshacer', hacer: () => { antes.forEach(([id, v]) => { const h = buscar(id); if (!h) return; if (v === undefined) delete h.completions[d]; else h.completions[d] = v; }); guardar(); } });
  },
  paso: ({ n }) => { const c = document.getElementById('cantidad'); c.value = Math.max(0, Math.round(((parseFloat(c.value) || 0) + Number(n)) * 100) / 100); },
  cantidad: () => abrirCantidad(buscar(det.id), det.dia),
  'cantidad-ok': () => { const n = parseFloat(document.getElementById('cantidad').value), { id, dia: d } = marca; cerrarHoja(); poner(buscar(id), d, n > 0 ? n : null); },
  'cantidad-toda': () => { const { id, dia: d } = marca, h = buscar(id); cerrarHoja(); poner(h, d, h.target); },
  tiempo: () => { if (cuenta.enMarcha) { cuenta.pausar(); despierto(false); } else { prepararSonido(); cuenta.empezar(); despierto(true); } },
  'tiempo-fin': terminarTiempo,

  detalle: ({ id, dia: d = hoy() }) => { det = { id, dia: d, mes: mesDe(d) }; det.hoja = abrirHoja(htmlDetalle(), { alCerrar: () => { det = null; } }); },
  mes: ({ n }) => { if (det) { det.mes = sumarMes(det.mes, Number(n)); refrescarDetalle(); } else { mes = sumarMes(mes, Number(n)); pintar(); } },
  'elegir-dia': ({ dia: d }) => { det.dia = d; det.mes = mesDe(d); refrescarDetalle(); },
  estado: ({ e }) => { const h = buscar(det.id); if (e === 'done' && hecho(h, h.completions[det.dia])) return; poner(h, det.dia, e === 'done' && h.type === 'numeric' ? h.target : e || null); },
  nota: (_, el) => { const h = buscar(det?.id); if (!h) return; const t = el.value.trim(); if (t) h.notes[det.dia] = t; else delete h.notes[det.dia]; guardar(); avisar('Nota guardada'); },
  dia: ({ dia: d }) => {
    const lista = activos().filter((h) => toca(h, d) || h.completions[d] !== undefined || nota(h, d));
    abrirHoja(`${cabecera(larga(d))}<div class="list">${lista.map((h) => { const v = h.completions[d]; return `<div class="item"><span class="emoji" style="--c:${h.color}">${esc(h.emoji)}</span><span class="grow">${esc(h.name)}${nota(h, d) ? `<small>${esc(nota(h, d))}</small>` : ''}</span><span class="hint" style="margin:0">${hecho(h, v) ? 'Hecho' : v === 'skip' ? 'Descanso' : typeof v === 'number' ? `${v} de ${esc(medida(h))}` : 'Sin hacer'}</span></div>`; }).join('')}</div>`);
  },

  editar: ({ id }) => {
    const h = id && buscar(id);
    ed = h ? structuredClone(h) : nuevo();
    ed.busca = ''; abrirEditor();
  },
  freq: ({ d }, el) => { const n = Number(d), si = ed.frequency.includes(n); if (si && ed.frequency.length === 1) { avisar('Deja al menos un día'); return; } ed.frequency = si ? ed.frequency.filter((x) => x !== n) : [...ed.frequency, n]; el.setAttribute('aria-pressed', !si); },
  tipo: ({ t }, el) => { ed.type = t; unoDe(el); document.getElementById('f-num').hidden = t !== 'numeric'; document.getElementById('f-tim').hidden = t !== 'timer'; const a = document.getElementById('f-auto-caja'); if (a) a.hidden = t !== 'boolean'; },
  color: ({ c }, el) => { ed.color = c; unoDe(el); },
  emoji: ({ e }, el) => { ed.emoji = e; unoDe(el); },
  'usar-rutina': ({ r }, el) => {
    const c = document.getElementById('f-rut'), otro = r === undefined;
    unoDe(el); document.getElementById('f-otro').hidden = !otro;
    c.value = otro ? '' : r; if (otro) c.focus();
  },
  'guardar-habito': () => {
    const val = (i) => document.getElementById(i).value.trim();
    const cambios = { name: val('f-nombre'), emoji: ed.emoji, frequency: ed.frequency, type: ed.type, color: ed.color, routine: val('f-rut') || TODO_EL_DIA, weekly: ed.weekly || null, target: null, unit: null, step: null, duration: null };
    if (!cambios.name) return falta('f-nombre', 'Ponle un nombre al hábito');
    if (ed.type === 'numeric') { cambios.target = parseFloat(val('f-obj')); cambios.unit = val('f-uni'); cambios.step = parseFloat(val('f-paso')) || null; if (!(cambios.target > 0)) return falta('f-obj', 'Escribe un objetivo mayor que 0'); }
    if (ed.type === 'timer') { cambios.duration = parseInt(val('f-min'), 10); if (!(cambios.duration > 0)) return falta('f-min', 'Escribe los minutos'); }
    const auto = ed.type === 'boolean' && document.getElementById('f-auto')?.checked;
    if (auto || document.getElementById('f-auto')) { cambios.auto = auto ? 'gimnasio' : null; if (auto) cambios.autoDesde = ed.autoDesde ?? hoy(); }
    ed.listo = true;
    const h = ed.id && buscar(ed.id);
    if (h) Object.assign(h, cambios); else habitos().push({ id: uid(), ...cambios, archived: false, createdAt: hoy(), completions: {}, notes: {} });
    cerrarHoja(); guardar(); refrescarDetalle();
    if (auto) traerEntrenos(ajustes.nube);
  },
  archivar: () => { const { id } = ed; ed.listo = true; cerrarHoja(); if (det) cerrarHoja(); archivar(id); },
  eliminar: async () => {
    const { id, name } = ed;
    if (!await preguntar('Eliminar hábito', `Se borrará «${name}» con todo su historial. Si solo quieres dejar de verlo, archívalo.`, { si: 'Eliminar', peligro: true })) return;
    ed.listo = true; cerrarHoja(); if (det) cerrarHoja(); eliminar(id);
  },
});

function descansar(id) {
  const h = buscar(id); if (!h) return;
  if (h.archived) { archivar(id); return; }
  const d = dsel, antes = h.completions[d];
  poner(h, d, antes === 'skip' ? null : 'skip');
  avisar(antes === 'skip' ? 'Descanso quitado' : `${h.name}: descanso, no rompe la racha`, { boton: 'Deshacer', hacer: () => { const x = buscar(id); if (x) poner(x, d, antes ?? null); } });
}
function izquierda(id) { const h = buscar(id); if (h?.archived) eliminar(id); else { pintar(); if (h) { ed = { ...structuredClone(h), busca: '' }; abrirEditor(); } } }
activarGestos(raiz, { alDerecha: descansar, alIzquierda: izquierda, alMover: (id, r, pos) => { mover(almacen.datos, id, r, pos); vibrar(6); guardar(); } });
almacen.alCambiar(({ deLaNube }) => { if (deLaNube) { while (hayHoja()) cerrarHoja(); pintar(); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden && diaPintado !== hoy()) { dsel = hoy(); pintar(); } });

almacen.cargar(); pintar();
ajustes.empezar();
activarSinConexion();
