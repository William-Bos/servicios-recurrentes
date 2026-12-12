// Interfaz: rutas por hash, vistas por perfil y acciones.
'use strict';

let S = cargarDatos();
let U = S.usuarios.find(u => u.id === (localStorage.getItem(CLAVE + '-usuario') || 'u1')) || S.usuarios[0];
const filtros = { ordenes: 'abiertas', facturas: 'pendientes', contratos: 'todos', mesReporte: null, sucursal: '' };

const $ = sel => document.querySelector(sel);
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dinero = new Intl.NumberFormat('es-419', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const $$ = n => dinero.format(Math.round(n));
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const fCorta = s => { const d = aFecha(s); return d.getUTCDate() + ' ' + MESES[d.getUTCMonth()]; };
const fLarga = s => { const d = aFecha(s); return DIAS[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MESES[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); };
const nomMes = m => { const [a, mm] = m.split('-'); return MESES[+mm - 1] + ' ' + a; };

function guardar() { guardarDatos(S); }
function toast(t) {
  const el = $('#toast'); el.textContent = t; el.hidden = false;
  clearTimeout(toast.h); toast.h = setTimeout(() => { el.hidden = true; }, 2600);
}

// ---------- alcance por perfil ----------
function verContrato(c) {
  if (U.rol === 'proveedor') return c.proveedorId === U.proveedorId;
  if (U.rol === 'gerente') return c.sucursalId === U.sucursalId;
  return c.orgId === U.orgId;
}
const misContratos = () => S.contratos.filter(verContrato);
const misOrdenes = () => { const ids = new Set(misContratos().map(c => c.id)); return S.ordenes.filter(o => ids.has(o.contratoId)); };
const misFacturas = () => { const ids = new Set(misContratos().map(c => c.id)); return S.facturas.filter(f => ids.has(f.contratoId)); };
const miOrg = () => org(S, U.orgId);
const misSucursales = () => U.rol === 'gerente' ? [sucursal(S, U.sucursalId)] : (miOrg() ? miOrg().sucursales : []);
const vencida = f => f.estado === 'pendiente' && f.vence < S.hoy;
const porAprobar = () => S.contratos.filter(c => c.orgId === U.orgId && pasoPendiente(S, c) === U.rol);

const MENU = {
  admin: ['panel', 'sucursales', 'proveedores', 'contratos', 'aprobaciones', 'ordenes', 'facturas', 'reportes', 'integraciones', 'configuracion'],
  finanzas: ['panel', 'contratos', 'aprobaciones', 'facturas', 'reportes'],
  gerente: ['panel', 'contratos', 'ordenes'],
  proveedor: ['ordenes', 'contratos', 'facturas'],
};
const PAG = {
  panel: ['Panel', 'M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z'],
  sucursales: ['Sucursales', 'M4 21V8l8-5 8 5v13h-6v-6h-4v6H4z'],
  proveedores: ['Proveedores', 'M16 11a4 4 0 1 0-8 0 4 4 0 0 0 8 0zM4 21c0-4 4-6 8-6s8 2 8 6'],
  contratos: ['Servicios contratados', 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6'],
  aprobaciones: ['Aprobaciones', 'M9 12l2 2 4-4M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18z'],
  ordenes: ['Órdenes de servicio', 'M8 2v4M16 2v4M3 9h18M5 5h14v16H5z'],
  facturas: ['Facturas y pagos', 'M3 7h18v12H3zM3 11h18M7 15h3'],
  reportes: ['Reportes', 'M4 20V10M10 20V4M16 20v-7M22 20H2'],
  integraciones: ['API e integraciones', 'M8 9l-4 3 4 3M16 9l4 3-4 3M14 5l-4 14'],
  configuracion: ['Configuración', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12l2-1-2-4-2 1-2-1-1-2h-4l-1 2-2 1-2-1-2 4 2 1v2l-2 1 2 4 2-1 2 1 1 2h4l1-2 2-1 2 1 2-4-2-1z'],
};
const ico = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;

function ruta() {
  const r = location.hash.slice(2) || MENU[U.rol][0];
  return MENU[U.rol].includes(r) ? r : MENU[U.rol][0];
}

// ---------- marco ----------
function render() {
  const r = ruta(), o = miOrg();
  const marca = U.rol === 'proveedor' ? { nombre: proveedor(S, U.proveedorId).nombre, sub: 'Portal de proveedores', color: '#334155' } : { nombre: o.nombre, sub: o.rubro + ' · ' + o.sucursales.length + ' sucursales', color: o.color };
  const cont = { aprobaciones: porAprobar().length, ordenes: misOrdenes().filter(x => U.rol === 'proveedor' ? x.estado === 'programada' && x.fecha <= S.hoy : x.estado === 'incidencia').length };
  const grupos = {};
  for (const u of S.usuarios) { const g = u.orgId ? org(S, u.orgId).nombre : 'Proveedores'; (grupos[g] = grupos[g] || []).push(u); }
  $('#app').innerHTML = `
  <div class="app">
    <aside class="sb">
      <div class="logo"><i>${ico('M17 7a7 7 0 1 0 1.6 6.5')}</i><b>Ciclo</b><span>servicios recurrentes</span></div>
      <div class="org" style="--oc:${marca.color}"><span class="av">${esc(marca.nombre[0])}</span><div><b>${esc(marca.nombre)}</b><small>${esc(marca.sub)}</small></div></div>
      <nav>${MENU[U.rol].map(p => `<a class="nv ${p === r ? 'on' : ''}" href="#/${p}">${ico(PAG[p][1])}<span>${PAG[p][0]}</span>${cont[p] ? `<em>${cont[p]}</em>` : ''}</a>`).join('')}</nav>
      <div class="quien">
        <label for="selUsuario">Ver como</label>
        <select id="selUsuario">${Object.entries(grupos).map(([g, us]) => `<optgroup label="${esc(g)}">${us.map(u => `<option value="${u.id}" ${u.id === U.id ? 'selected' : ''}>${esc(u.nombre)} · ${ROLES[u.rol]}</option>`).join('')}</optgroup>`).join('')}</select>
        <small>${U.rol === 'gerente' ? 'Solo ve ' + esc(sucursal(S, U.sucursalId).nombre) : U.rol === 'proveedor' ? 'Ve sus órdenes en todas las empresas cliente' : 'Ve toda la organización'}</small>
      </div>
    </aside>
    <main class="main">
      <header class="top">
        <button class="menuBtn" data-a="menu" aria-label="Menú">☰</button>
        <h1>${PAG[r][0]}</h1>
        <div class="sp"></div>
        <span class="hoy" title="Fecha simulada">${fLarga(S.hoy)}</span>
        <button class="btn gh" data-a="avanzar" title="Simula un día: genera órdenes, el proveedor informa y se emiten facturas">Avanzar 1 día ›</button>
        ${['admin', 'gerente'].includes(U.rol) ? '<button class="btn" data-a="nuevoContrato">+ Contratar servicio</button>' : ''}
      </header>
      <section class="cnt">${VISTAS[r]()}</section>
    </main>
  </div>`;
}

// ---------- componentes ----------
const chip = (estado) => {
  const m = { activo: 'ok', pendiente: 'wa', rechazado: 'er', pausado: 'mu', cancelado: 'mu', programada: 'bl', ejecutada: 'wa', conforme: 'ok', incidencia: 'er', pagada: 'ok', vencida: 'er' };
  const t = { ejecutada: 'Ejecutada · espera conformidad', conforme: 'Conforme', pendiente: 'Pendiente' };
  return `<span class="chip ${m[estado] || 'mu'}">${t[estado] || estado[0].toUpperCase() + estado.slice(1)}</span>`;
};
const kpi = (t, v, sub, tono) => `<div class="kpi ${tono || ''}"><span>${t}</span><b>${v}</b><small>${sub || ''}</small></div>`;
const barra = (pct, tono) => `<div class="bar"><i class="${tono}" style="width:${Math.min(100, pct)}%"></i></div>`;
const vacio = t => `<div class="vacio">${t}</div>`;
const tabs = (clave, opciones) => `<div class="tabs">${opciones.map(([v, t, n]) => `<button class="${filtros[clave] === v ? 'on' : ''}" data-a="filtro" data-k="${clave}" data-v="${v}">${t}${n != null ? ` <em>${n}</em>` : ''}</button>`).join('')}</div>`;

function gastoMes(facturas, mes) { return facturas.filter(f => mesDe(f.emision) === mes).reduce((a, f) => a + f.monto, 0); }
function ultimosMeses(n) { const r = []; let m = mesDe(S.hoy) + '-01'; for (let i = 0; i < n; i++) { r.unshift(mesDe(m)); m = sumarMeses(m, -1); } return r; }

function graficoMeses(facturas, comprometido) {
  const meses = ultimosMeses(5), vals = meses.map(m => gastoMes(facturas, m));
  const max = Math.max(...vals, comprometido) * 1.15 || 1, W = 520, H = 190, bw = 58, gap = (W - 40 - bw * 5) / 4;
  const y = v => H - 26 - (v / max) * (H - 46);
  return `<svg class="graf" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gasto por mes">
    <line x1="30" x2="${W}" y1="${y(comprometido)}" y2="${y(comprometido)}" class="ref"/>
    ${vals.map((v, i) => { const x = 30 + i * (bw + gap), act = i === 4; return `
      <rect x="${x}" y="${y(v)}" width="${bw}" height="${H - 26 - y(v)}" rx="4" class="${act ? 'act' : ''}"><title>${nomMes(meses[i])}: ${$$(v)}</title></rect>
      <text x="${x + bw / 2}" y="${y(v) - 6}" text-anchor="middle" class="val">${$$(v)}</text>
      <text x="${x + bw / 2}" y="${H - 8}" text-anchor="middle" class="lbl">${act ? MESES[+meses[i].slice(5) - 1] + ' (en curso)' : nomMes(meses[i])}</text>`; }).join('')}
  </svg>`;
}

function filaSucursal(suc, cs, fs, os, mes) {
  const g = gastoMes(fs.filter(f => f.sucursalId === suc.id), mes), pct = g / suc.presupuesto * 100;
  const inc = os.filter(o => o.estado === 'incidencia' && contrato(S, o.contratoId).sucursalId === suc.id).length;
  const act = cs.filter(c => c.sucursalId === suc.id && c.estado === 'activo').length;
  const tono = pct > 100 ? 'er' : pct > 85 ? 'wa' : 'ok';
  return `<tr><td><b>${esc(suc.nombre)}</b><small>${esc(suc.ciudad)}</small></td><td>${act}</td>
    <td class="num">${$$(g)}</td><td class="num mu">${$$(suc.presupuesto)}</td><td style="width:150px">${barra(pct, tono)}<small>${Math.round(pct)}% del presupuesto</small></td>
    <td>${inc ? `<span class="chip er">${inc} incidencia${inc > 1 ? 's' : ''}</span>` : '<span class="chip ok">Al día</span>'}</td></tr>`;
}

// ---------- vistas ----------
const VISTAS = {};

VISTAS.panel = () => {
  const cs = misContratos(), fs = misFacturas(), os = misOrdenes(), mes = mesDe(S.hoy);
  const activos = cs.filter(c => c.estado === 'activo');
  const comprometido = activos.reduce((a, c) => a + costoMensual(c), 0);
  const delMes = os.filter(o => mesDe(o.fecha) === mes && o.fecha < S.hoy);
  const okMes = delMes.filter(o => o.estado !== 'incidencia' && !o.historial.some(h => h.t.startsWith('Incidencia'))).length;
  const venc = fs.filter(vencida);
  const prox = os.filter(o => o.estado === 'programada' && o.fecha >= S.hoy).concat(
    activos.filter(c => c.proximo && c.proximo <= sumarDias(S.hoy, 7)).map(c => ({ id: '—', contratoId: c.id, fecha: c.proximo, estado: 'programada' }))
  ).sort((a, b) => a.fecha.localeCompare(b.fecha)).slice(0, 7);
  const pend = U.rol === 'gerente' ? cs.filter(c => c.estado === 'pendiente') : porAprobar();
  const log = S.log.filter(l => l.orgId === U.orgId).slice(0, 8);
  return `
  <div class="kpis">
    ${kpi('Gasto del mes', $$(gastoMes(fs, mes)), 'facturado en ' + nomMes(mes))}
    ${kpi('Comprometido mensual', $$(comprometido), activos.length + ' servicios activos')}
    ${kpi('Cumplimiento del mes', delMes.length ? Math.round(okMes / delMes.length * 100) + '%' : '—', okMes + ' de ' + delMes.length + ' órdenes sin incidencia', delMes.length && okMes / delMes.length < 0.9 ? 'wa' : '')}
    ${U.rol === 'gerente' ? kpi('Mis solicitudes', pend.length, 'esperando aprobación', pend.length ? 'wa' : '') : kpi('Por aprobar', pend.length, pend.length ? 'esperan tu decisión' : 'nada pendiente', pend.length ? 'wa' : '')}
    ${kpi('Facturas vencidas', venc.length, venc.length ? $$(venc.reduce((a, f) => a + f.monto, 0)) + ' por pagar' : 'todo al día', venc.length ? 'er' : '')}
  </div>
  <div class="grid2">
    <div class="card"><h3>Gasto mensual <small class="leyenda">- - - comprometido ${$$(comprometido)}/mes</small></h3>${graficoMeses(fs, comprometido)}</div>
    <div class="card"><h3>Próximas ejecuciones <small>7 días</small></h3>
      ${prox.length ? `<ul class="lista">${prox.map(o => { const c = contrato(S, o.contratoId); return `<li><span class="fecha">${fCorta(o.fecha)}</span><div><b>${esc(c.servicio)}</b><small>${esc(sucursal(S, c.sucursalId).nombre)} · ${esc(proveedor(S, c.proveedorId).nombre)}</small></div></li>`; }).join('')}</ul>` : vacio('Sin servicios en los próximos días')}
    </div>
  </div>
  <div class="card"><h3>${U.rol === 'gerente' ? 'Mi sucursal' : 'Estado por sucursal'} <small>${nomMes(mes)}</small></h3>
    <table><thead><tr><th>Sucursal</th><th>Servicios</th><th class="num">Gasto</th><th class="num">Presupuesto</th><th>Consumo</th><th>Servicio</th></tr></thead>
    <tbody>${misSucursales().map(s => filaSucursal(s, cs, fs, os, mes)).join('')}</tbody></table>
  </div>
  <div class="grid2">
    <div class="card"><h3>${U.rol === 'gerente' ? 'Mis solicitudes' : 'Esperan tu aprobación'}</h3>
      ${pend.length ? `<ul class="lista">${pend.map(c => `<li><div><b>${esc(c.servicio)}</b><small>${esc(sucursal(S, c.sucursalId).nombre)} · ${$$(costoMensual(c))}/mes · falta ${ROLES[pasoPendiente(S, c)]}</small></div>${U.rol !== 'gerente' ? `<button class="btn sm" data-a="verContrato" data-id="${c.id}">Revisar</button>` : chip('pendiente')}</li>`).join('')}</ul>` : vacio('Nada pendiente')}
    </div>
    <div class="card"><h3>Actividad reciente</h3>
      ${log.length ? `<ul class="log">${log.map(l => `<li class="${l.tipo}"><span>${fCorta(l.f)}</span>${esc(l.texto)}</li>`).join('')}</ul>` : vacio('Sin actividad')}
    </div>
  </div>`;
};

VISTAS.sucursales = () => {
  const cs = misContratos(), fs = misFacturas(), mes = mesDe(S.hoy);
  return `<p class="intro">Cada sucursal opera de forma independiente (gerente, presupuesto y servicios propios) y la administración ve todo centralizado.</p>
  <div class="cards3">${misSucursales().map(s => {
    const act = cs.filter(c => c.sucursalId === s.id && c.estado === 'activo'), g = gastoMes(fs.filter(f => f.sucursalId === s.id), mes);
    const ger = S.usuarios.find(u => u.sucursalId === s.id), pct = g / s.presupuesto * 100;
    return `<div class="card suc"><h3>${esc(s.nombre)} <small>${esc(s.ciudad)}</small></h3>
      <p class="mu">Gerente: ${ger ? esc(ger.nombre) : 'sin asignar'}</p>
      <div class="dos"><div><small>Gasto ${nomMes(mes)}</small><b>${$$(g)}</b></div><div><small>Presupuesto</small><b>${$$(s.presupuesto)}</b></div></div>
      ${barra(pct, pct > 100 ? 'er' : pct > 85 ? 'wa' : 'ok')}
      <ul class="mini">${act.map(c => `<li>${esc(c.servicio)}<span>${FREC[c.frecuencia].n} · ${$$(c.monto)}</span></li>`).join('')}</ul>
      <button class="btn gh sm" data-a="nuevoContrato" data-suc="${s.id}">+ Contratar para esta sucursal</button></div>`;
  }).join('')}</div>`;
};

function puntaje(s, p, orgId) {
  const os = S.ordenes.filter(o => { const c = contrato(S, o.contratoId); return c.proveedorId === p.id && o.estado !== 'programada'; });
  const malas = os.filter(o => o.historial.some(h => h.t.startsWith('Incidencia'))).length;
  const cumpl = os.length ? 1 - malas / os.length : 1 - p.fallas;
  const cs = S.contratos.filter(c => c.proveedorId === p.id && c.orgId === orgId && c.estado === 'activo');
  return { cumpl, ordenes: os.length, activos: cs.length, mensual: cs.reduce((a, c) => a + costoMensual(c), 0), nota: Math.round((cumpl * 70 + p.calificacion / 5 * 30)) };
}

VISTAS.proveedores = () => {
  const cats = [...new Set(S.proveedores.map(p => p.categoria))];
  return `<p class="intro">Catálogo compartido entre empresas. El puntaje combina cumplimiento real de las órdenes (70%) y calificación (30%); se usa para sugerir proveedor al contratar.</p>
  ${cats.map(cat => `<h4 class="cat">${esc(cat)}</h4><div class="cards3">${S.proveedores.filter(p => p.categoria === cat).map(p => {
    const x = puntaje(S, p, U.orgId);
    return `<div class="card prov"><div class="ph"><span class="av">${esc(p.nombre[0])}</span><div><b>${esc(p.nombre)}</b><small>${esc(p.contacto)}</small></div><span class="nota ${x.nota >= 90 ? 'ok' : x.nota >= 80 ? 'wa' : 'er'}">${x.nota}</span></div>
      <div class="dos"><div><small>Cumplimiento</small><b>${Math.round(x.cumpl * 100)}%</b></div><div><small>Calificación</small><b>★ ${p.calificacion.toFixed(1)}</b></div></div>
      <div class="dos"><div><small>Contratos activos</small><b>${x.activos}</b></div><div><small>Gasto mensual</small><b>${$$(x.mensual)}</b></div></div>
      <button class="btn gh sm" data-a="nuevoContrato" data-prov="${p.id}">Contratar</button></div>`;
  }).join('')}</div>`).join('')}
  <button class="btn gh" data-a="nuevoProveedor">+ Registrar proveedor</button>`;
};

VISTAS.contratos = () => {
  const cs = misContratos();
  const n = e => cs.filter(c => e === 'todos' || c.estado === e).length;
  const lista = cs.filter(c => filtros.contratos === 'todos' || c.estado === filtros.contratos)
    .filter(c => !filtros.sucursal || c.sucursalId === filtros.sucursal)
    .sort((a, b) => (a.estado === 'pendiente' ? -1 : 0) - (b.estado === 'pendiente' ? -1 : 0) || a.id.localeCompare(b.id));
  const multiOrg = U.rol === 'proveedor';
  return `<div class="barraf">${tabs('contratos', [['todos', 'Todos', n('todos')], ['activo', 'Activos', n('activo')], ['pendiente', 'En aprobación', n('pendiente')], ['pausado', 'Pausados', n('pausado')], ['rechazado', 'Rechazados', n('rechazado')]])}
    ${['admin', 'finanzas'].includes(U.rol) ? `<select data-a="filtroSuc"><option value="">Todas las sucursales</option>${misSucursales().map(s => `<option value="${s.id}" ${filtros.sucursal === s.id ? 'selected' : ''}>${esc(s.nombre)}</option>`).join('')}</select>` : ''}</div>
  <div class="card p0"><table class="click"><thead><tr><th>Contrato</th><th>Servicio</th>${multiOrg ? '<th>Cliente</th>' : ''}<th>Sucursal</th><th>Proveedor</th><th>Frecuencia</th><th class="num">Por servicio</th><th class="num">Mensual</th><th>Próxima</th><th>Estado</th></tr></thead>
  <tbody>${lista.map(c => `<tr data-a="verContrato" data-id="${c.id}"><td class="mono">${c.id}</td><td><b>${esc(c.servicio)}</b><small>${esc(c.categoria)}</small></td>${multiOrg ? `<td>${esc(org(S, c.orgId).nombre)}</td>` : ''}
    <td>${esc(sucursal(S, c.sucursalId).nombre)}</td><td>${esc(proveedor(S, c.proveedorId).nombre)}</td><td>${FREC[c.frecuencia].n}</td>
    <td class="num">${$$(c.monto)}</td><td class="num">${$$(costoMensual(c))}</td><td>${c.estado === 'activo' ? fCorta(c.proximo) : '—'}</td><td>${chip(c.estado)}${c.estado === 'pendiente' ? `<small>falta ${ROLES[pasoPendiente(S, c)]}</small>` : ''}</td></tr>`).join('') || `<tr><td colspan="10">${vacio('Sin contratos en este filtro')}</td></tr>`}</tbody></table></div>`;
};

VISTAS.aprobaciones = () => {
  const pend = porAprobar();
  const hechas = S.contratos.filter(c => c.orgId === U.orgId).flatMap(c => c.aprobaciones.filter(a => a.paso === U.rol && a.comentario !== 'Contrato marco anual').map(a => ({ a, c })))
    .sort((x, y) => y.a.f.localeCompare(x.a.f)).slice(0, 12);
  return `<p class="intro">Regla: todo servicio nuevo pasa por Administración. Si el costo mensual supera ${$$(S.config.umbralFinanzas)}, también necesita Finanzas. Al aprobarse el último paso, el contrato se activa y las órdenes se generan solas.</p>
  ${pend.length ? pend.map(c => tarjetaAprobacion(c)).join('') : `<div class="card">${vacio('No hay solicitudes esperando tu decisión. Cambia de perfil en "Ver como" para seguir el flujo.')}</div>`}
  <div class="card"><h3>Historial de decisiones</h3>${hechas.length ? `<table><tbody>${hechas.map(({ a, c }) => `<tr><td>${fCorta(a.f)}</td><td><b>${esc(c.servicio)}</b><small>${esc(sucursal(S, c.sucursalId).nombre)}</small></td><td>${esc(a.usuario)}</td><td>${chip(a.decision === 'aprobado' ? 'activo' : 'rechazado').replace('Activo', 'Aprobado')}</td><td class="mu">${esc(a.comentario)}</td></tr>`).join('')}</tbody></table>` : vacio('Todavía no hay decisiones')}</div>`;
};

function pasosHtml(c) {
  const req = pasosRequeridos(S, c), pp = pasoPendiente(S, c);
  return `<ol class="pasos">${['solicitud'].concat(req).map(p => {
    if (p === 'solicitud') return `<li class="ok"><b>Solicitud</b><small>${esc(c.solicitadoPor)} · ${fCorta(c.creado)}</small></li>`;
    const a = c.aprobaciones.filter(x => x.paso === p).pop();
    const cls = a ? (a.decision === 'aprobado' ? 'ok' : 'er') : p === pp ? 'act' : '';
    return `<li class="${cls}"><b>${ROLES[p]}</b><small>${a ? esc(a.usuario) + ' · ' + fCorta(a.f) : p === pp ? 'esperando' : '—'}</small></li>`;
  }).join('')}<li class="${c.estado === 'activo' || c.estado === 'pausado' ? 'ok' : ''}"><b>Activo</b><small>${c.estado === 'activo' ? 'desde ' + fCorta(c.inicio > c.creado ? c.inicio : c.creado) : '—'}</small></li></ol>`;
}

function tarjetaAprobacion(c) {
  const suc = sucursal(S, c.sucursalId), cm = costoMensual(c);
  const gasto = gastoMes(S.facturas.filter(f => f.sucursalId === suc.id), mesDe(S.hoy));
  const actual = S.contratos.filter(x => x.sucursalId === suc.id && x.estado === 'activo').reduce((a, x) => a + costoMensual(x), 0);
  const p = proveedor(S, c.proveedorId), sc = puntaje(S, p, c.orgId);
  return `<div class="card aprob"><div class="ah"><div><span class="mono">${c.id}</span><h3>${esc(c.servicio)}</h3><p class="mu">${esc(suc.nombre)} · ${esc(p.nombre)} (puntaje ${sc.nota}) · ${FREC[c.frecuencia].n} · desde ${fCorta(c.inicio)}</p></div>
    <div class="monto"><b>${$$(cm)}</b><small>por mes · ${$$(c.monto)} por servicio</small></div></div>
    ${pasosHtml(c)}
    <div class="impacto"><span>Impacto en presupuesto de ${esc(suc.nombre)}:</span> comprometido ${$$(actual)} → <b>${$$(actual + cm)}</b> de ${$$(suc.presupuesto)}/mes ${actual + cm > suc.presupuesto ? '<span class="chip er">supera presupuesto</span>' : '<span class="chip ok">dentro del presupuesto</span>'} <span class="mu">(gasto real del mes ${$$(gasto)})</span></div>
    <div class="acc"><input id="com-${c.id}" placeholder="Comentario (opcional)"><button class="btn rojo" data-a="decidir" data-id="${c.id}" data-d="rechazado">Rechazar</button><button class="btn" data-a="decidir" data-id="${c.id}" data-d="aprobado">Aprobar</button></div></div>`;
}

VISTAS.ordenes = () => {
  const os = misOrdenes(), prov = U.rol === 'proveedor';
  const grupos = {
    abiertas: o => ['programada', 'ejecutada', 'incidencia'].includes(o.estado),
    incidencia: o => o.estado === 'incidencia',
    conforme: o => o.estado === 'conforme',
    todas: () => true,
  };
  if (!grupos[filtros.ordenes]) filtros.ordenes = 'abiertas';
  const lista = os.filter(grupos[filtros.ordenes]).sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 80);
  return `<p class="intro">${prov ? 'Órdenes de todas tus empresas cliente. Informa la ejecución o una incidencia; la empresa da conformidad y se emite la factura.' : `Las órdenes se generan solas según la frecuencia de cada contrato. Si nadie reclama, la conformidad es automática a los ${S.config.conformidadDias} días y se emite la factura.`}</p>
  <div class="barraf">${tabs('ordenes', [['abiertas', 'Abiertas', os.filter(grupos.abiertas).length], ['incidencia', 'Con incidencia', os.filter(grupos.incidencia).length], ['conforme', 'Conformes', os.filter(grupos.conforme).length], ['todas', 'Todas', os.length]])}</div>
  <div class="card p0"><table><thead><tr><th>Orden</th><th>Fecha</th><th>Servicio</th>${prov ? '<th>Cliente</th>' : ''}<th>Sucursal</th>${prov ? '' : '<th>Proveedor</th>'}<th>Estado</th><th>Último movimiento</th><th></th></tr></thead>
  <tbody>${lista.map(o => { const c = contrato(S, o.contratoId), h = o.historial[o.historial.length - 1]; return `<tr><td class="mono">${o.id}</td><td>${fCorta(o.fecha)}</td><td><b>${esc(c.servicio)}</b></td>${prov ? `<td>${esc(org(S, c.orgId).nombre)}</td>` : ''}<td>${esc(sucursal(S, c.sucursalId).nombre)}</td>${prov ? '' : `<td>${esc(proveedor(S, c.proveedorId).nombre)}</td>`}<td>${chip(o.estado)}</td><td class="mu">${esc(h.t)}</td><td class="acc">${accionesOrden(o)}</td></tr>`; }).join('') || `<tr><td colspan="9">${vacio('Sin órdenes en este filtro')}</td></tr>`}</tbody></table></div>`;
};

function accionesOrden(o) {
  if (U.rol === 'proveedor') {
    if (o.estado === 'programada' && o.fecha <= S.hoy) return `<button class="btn sm" data-a="ordenEjecutada" data-id="${o.id}">Informar ejecutado</button>`;
    if (o.estado === 'incidencia') return `<button class="btn sm" data-a="ordenEjecutada" data-id="${o.id}">Marcar resuelta</button>`;
    return '';
  }
  if (o.estado === 'ejecutada') return `<button class="btn sm" data-a="conformidad" data-id="${o.id}">Dar conformidad</button><button class="btn gh sm" data-a="reclamo" data-id="${o.id}">Reclamar</button>`;
  if (o.estado === 'incidencia') return `<button class="btn gh sm" data-a="reprogramar" data-id="${o.id}">Reprogramar</button>`;
  return '';
}

VISTAS.facturas = () => {
  const fs = misFacturas(), prov = U.rol === 'proveedor';
  const g = { pendientes: f => f.estado === 'pendiente', vencidas: vencida, pagadas: f => f.estado === 'pagada' };
  if (!g[filtros.facturas]) filtros.facturas = 'pendientes';
  const lista = fs.filter(g[filtros.facturas]).sort((a, b) => b.emision.localeCompare(a.emision)).slice(0, 80);
  const totalPend = fs.filter(g.pendientes).reduce((a, f) => a + f.monto, 0);
  const puedePagar = !prov && filtros.facturas !== 'pagadas';
  return `<div class="kpis">${kpi(prov ? 'Por cobrar' : 'Por pagar', $$(totalPend), fs.filter(g.pendientes).length + ' facturas')}${kpi('Vencidas', fs.filter(vencida).length, $$(fs.filter(vencida).reduce((a, f) => a + f.monto, 0)), fs.some(vencida) ? 'er' : '')}${kpi(prov ? 'Cobrado este mes' : 'Pagado este mes', $$(fs.filter(f => f.estado === 'pagada' && mesDe(f.pagadaEn) === mesDe(S.hoy)).reduce((a, f) => a + f.monto, 0)), 'vía pasarela corporativa')}</div>
  <div class="barraf">${tabs('facturas', [['pendientes', 'Pendientes', fs.filter(g.pendientes).length], ['vencidas', 'Vencidas', fs.filter(vencida).length], ['pagadas', 'Pagadas', fs.filter(g.pagadas).length]])}
  ${puedePagar ? '<button class="btn" data-a="pagarSel">Pagar seleccionadas</button>' : ''}</div>
  <div class="card p0"><table><thead><tr>${puedePagar ? '<th><input type="checkbox" data-a="selTodas" aria-label="Seleccionar todas"></th>' : ''}<th>Factura</th><th>Emisión</th><th>Vence</th><th>Servicio</th>${prov ? '<th>Cliente</th>' : '<th>Proveedor</th>'}<th>Sucursal</th><th class="num">Monto</th><th>Estado</th></tr></thead>
  <tbody>${lista.map(f => { const c = contrato(S, f.contratoId); return `<tr>${puedePagar ? `<td><input type="checkbox" class="selF" value="${f.id}" aria-label="Seleccionar ${f.id}"></td>` : ''}<td class="mono">${f.id}</td><td>${fCorta(f.emision)}</td><td>${fCorta(f.vence)}</td><td>${esc(c.servicio)}<small>orden ${f.ordenId}</small></td><td>${esc(prov ? org(S, c.orgId).nombre : proveedor(S, c.proveedorId).nombre)}</td><td>${esc(sucursal(S, c.sucursalId).nombre)}</td><td class="num">${$$(f.monto)}</td><td>${chip(vencida(f) ? 'vencida' : f.estado)}${f.pago ? `<small>${esc(f.pago.ref)} · ${fCorta(f.pagadaEn)}</small>` : ''}</td></tr>`; }).join('') || `<tr><td colspan="9">${vacio('Sin facturas en este filtro')}</td></tr>`}</tbody></table></div>`;
};

VISTAS.reportes = () => {
  const fs = misFacturas(), meses = ultimosMeses(5);
  const mes = filtros.mesReporte && meses.includes(filtros.mesReporte) ? filtros.mesReporte : meses[3];
  const fm = fs.filter(f => mesDe(f.emision) === mes), total = fm.reduce((a, f) => a + f.monto, 0);
  const agrupar = (clave, nombre) => {
    const m = {}; for (const f of fm) { const k = clave(f); m[k] = (m[k] || 0) + f.monto; }
    return Object.entries(m).map(([k, v]) => [nombre(k), v]).sort((a, b) => b[1] - a[1]);
  };
  const porCat = agrupar(f => contrato(S, f.contratoId).categoria, k => k);
  const porProv = agrupar(f => f.proveedorId, k => proveedor(S, k).nombre);
  const os = misOrdenes().filter(o => mesDe(o.fecha) === mes && o.estado !== 'programada');
  const bloque = (titulo, filas) => `<div class="card"><h3>${titulo}</h3>${filas.map(([n, v]) => `<div class="hb"><span>${esc(n)}</span>${barra(v / (filas[0][1] || 1) * 100, 'ok')}<b>${$$(v)}</b></div>`).join('') || vacio('Sin datos')}</div>`;
  return `<div class="barraf"><div class="tabs">${meses.map(m => `<button class="${m === mes ? 'on' : ''}" data-a="mesReporte" data-v="${m}">${nomMes(m)}</button>`).join('')}</div><button class="btn gh" data-a="csv" data-v="${mes}">Exportar CSV</button></div>
  <div class="kpis">${kpi('Gasto total', $$(total), fm.length + ' facturas')}${kpi('Órdenes ejecutadas', os.length, os.filter(o => o.historial.some(h => h.t.startsWith('Incidencia'))).length + ' con incidencia')}${kpi('Gasto vs presupuesto', Math.round(total / misSucursales().reduce((a, s) => a + s.presupuesto, 0) * 100) + '%', 'suma de todas las sucursales')}</div>
  <div class="card"><h3>Gasto por sucursal vs presupuesto</h3><table><thead><tr><th>Sucursal</th><th>Servicios</th><th class="num">Gasto</th><th class="num">Presupuesto</th><th>Consumo</th><th>Servicio</th></tr></thead><tbody>${misSucursales().map(s => filaSucursal(s, misContratos(), fs, misOrdenes(), mes)).join('')}</tbody></table></div>
  <div class="grid2">${bloque('Por categoría', porCat)}${bloque('Por proveedor', porProv)}</div>`;
};

VISTAS.integraciones = () => {
  const o = miOrg();
  const ep = [
    ['GET', '/v1/sucursales', 'Sucursales con presupuesto'],
    ['GET', '/v1/contratos?estado=activo', 'Servicios recurrentes activos'],
    ['POST', '/v1/contratos', 'Solicitar un servicio (entra al flujo de aprobación)'],
    ['GET', '/v1/ordenes?desde=' + sumarDias(S.hoy, -7), 'Órdenes de la última semana'],
    ['GET', '/v1/facturas?estado=pendiente', 'Facturas por pagar'],
    ['POST', '/v1/pagos', 'Registrar pago desde la pasarela'],
  ];
  const con = [['erp', 'ERP corporativo', 'Sincroniza proveedores, centros de costo y asientos contables'], ['contabilidad', 'Contabilidad', 'Exporta facturas aprobadas para conciliación'], ['pasarela', 'Pasarela de pago corporativa', 'Pagos por transferencia o tarjeta corporativa'], ['sso', 'Inicio de sesión único (SSO)', 'Usuarios y roles desde el directorio de la empresa']];
  const wh = S.webhooks.filter(w => w.orgId === o.id).slice(0, 10);
  return `<div class="grid2">
    <div class="card"><h3>API REST</h3><p class="mu">Clave de ${esc(o.nombre)} (cada organización tiene la suya; los datos quedan aislados por organización).</p>
      <div class="clave"><code>${S.config.apiKey.slice(0, 12)}••••••••</code><button class="btn gh sm" data-a="regenerar">Regenerar</button></div>
      <ul class="eps">${ep.map(([m, p, d], i) => `<li><span class="mt ${m}">${m}</span><code>${esc(p)}</code><small>${d}</small>${m === 'GET' ? `<button class="btn gh sm" data-a="probar" data-i="${i}">Probar</button>` : ''}</li>`).join('')}</ul>
      <pre id="respuesta" class="resp" hidden></pre></div>
    <div class="card"><h3>Conectores</h3>${con.map(([k, n, d]) => `<label class="con"><div><b>${n}</b><small>${d}</small></div><input type="checkbox" data-a="conector" data-k="${k}" ${S.conectores[k] ? 'checked' : ''}><i></i></label>`).join('')}
      <h3 style="margin-top:18px">Webhooks</h3><input class="full" value="${esc(S.config.webhookUrl)}" data-a="webhookUrl" aria-label="URL de webhooks">
      <ul class="whs">${wh.map(w => `<li><span class="chip ok">${w.estado}</span><code>${w.evento}</code><small>${fCorta(w.f)} · ${esc(Object.values(w.datos)[0])}</small></li>`).join('')}</ul></div>
  </div>`;
};

function respuestaApi(i) {
  const o = miOrg(), cs = S.contratos.filter(c => c.orgId === o.id);
  const ids = new Set(cs.map(c => c.id));
  const r = [
    () => o.sucursales.map(s => ({ id: s.id, nombre: s.nombre, ciudad: s.ciudad, presupuesto_mensual: s.presupuesto })),
    () => cs.filter(c => c.estado === 'activo').slice(0, 4).map(c => ({ id: c.id, servicio: c.servicio, sucursal: c.sucursalId, proveedor: c.proveedorId, frecuencia: c.frecuencia, monto: c.monto, proxima_ejecucion: c.proximo })),
    null,
    () => S.ordenes.filter(x => ids.has(x.contratoId) && x.fecha >= sumarDias(S.hoy, -7)).slice(0, 5).map(x => ({ id: x.id, contrato: x.contratoId, fecha: x.fecha, estado: x.estado })),
    () => S.facturas.filter(f => f.orgId === o.id && f.estado === 'pendiente').slice(0, 5).map(f => ({ id: f.id, monto: f.monto, vence: f.vence, proveedor: f.proveedorId })),
  ][i];
  return 'HTTP/1.1 200 OK\nContent-Type: application/json\n\n' + JSON.stringify({ data: r(), organizacion: o.id }, null, 2);
}

VISTAS.configuracion = () => {
  const o = miOrg();
  const permisos = [['Contratar y aprobar servicios', 1, 0, 0, 0], ['Aprobar sobre el umbral', 0, 1, 0, 0], ['Solicitar servicios para su sucursal', 1, 0, 1, 0], ['Dar conformidad a órdenes', 1, 0, 1, 0], ['Pagar facturas', 1, 1, 0, 0], ['Ver reportes de toda la empresa', 1, 1, 0, 0], ['Informar ejecución', 0, 0, 0, 1], ['API e integraciones', 1, 0, 0, 0]];
  return `<div class="grid2">
  <div class="card"><h3>Reglas de ${esc(o.nombre)}</h3>
    <label class="campo">Umbral para aprobación de Finanzas (costo mensual)<input type="number" min="0" step="50" value="${S.config.umbralFinanzas}" data-a="cfg" data-k="umbralFinanzas"></label>
    <label class="campo">Conformidad automática después de (días)<input type="number" min="1" max="15" value="${S.config.conformidadDias}" data-a="cfg" data-k="conformidadDias"></label>
    <h3 style="margin-top:16px">Presupuesto mensual por sucursal</h3>
    ${o.sucursales.map(s => `<label class="campo fila">${esc(s.nombre)}<input type="number" min="0" step="50" value="${s.presupuesto}" data-a="presupuesto" data-id="${s.id}"></label>`).join('')}
  </div>
  <div class="card"><h3>Perfiles y permisos</h3><table class="perm"><thead><tr><th></th>${Object.values(ROLES).map(r => `<th>${r}</th>`).join('')}</tr></thead>
    <tbody>${permisos.map(([n, ...v]) => `<tr><td>${n}</td>${v.map(x => `<td>${x ? '✓' : ''}</td>`).join('')}</tr>`).join('')}</tbody></table>
    <h3 style="margin-top:18px">Datos de prueba</h3><p class="mu">Todo lo que ves son empresas y datos ficticios guardados en este navegador.</p>
    <button class="btn gh" data-a="reiniciar">Restablecer datos iniciales</button></div>
  </div>`;
};

// ---------- modales ----------
function abrirModal(html) { const m = $('#modal'); m.innerHTML = `<div class="caja">${html}</div>`; m.hidden = false; }
function cerrarModal() { $('#modal').hidden = true; $('#modal').innerHTML = ''; }

function modalContrato(c) {
  const os = S.ordenes.filter(o => o.contratoId === c.id).sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 6);
  const fs = S.facturas.filter(f => f.contratoId === c.id);
  const puede = U.rol === 'admin' && c.orgId === U.orgId;
  abrirModal(`<button class="x" data-a="cerrar" aria-label="Cerrar">×</button>
    <span class="mono">${c.id}</span> ${chip(c.estado)}<h2>${esc(c.servicio)}</h2>
    <p class="mu">${esc(org(S, c.orgId).nombre)} · ${esc(sucursal(S, c.sucursalId).nombre)} · ${esc(proveedor(S, c.proveedorId).nombre)}</p>
    <div class="kpis k4">${kpi('Frecuencia', FREC[c.frecuencia].n)}${kpi('Por servicio', $$(c.monto))}${kpi('Mensual', $$(costoMensual(c)))}${kpi('Facturado', $$(fs.reduce((a, f) => a + f.monto, 0)), fs.length + ' facturas')}</div>
    ${pasosHtml(c)}
    ${c.estado === 'pendiente' && pasoPendiente(S, c) === U.rol && c.orgId === U.orgId ? tarjetaAprobacion(c) : ''}
    <h3>Últimas órdenes</h3>${os.length ? `<table><tbody>${os.map(o => `<tr><td class="mono">${o.id}</td><td>${fCorta(o.fecha)}</td><td>${chip(o.estado)}</td><td class="mu">${esc(o.historial[o.historial.length - 1].t)}</td></tr>`).join('')}</tbody></table>` : vacio('Todavía no hay órdenes')}
    ${puede && ['activo', 'pausado'].includes(c.estado) ? `<div class="acc"><button class="btn gh" data-a="pausar" data-id="${c.id}">${c.estado === 'activo' ? 'Pausar' : 'Reanudar'}</button><button class="btn gh rojo" data-a="cancelar" data-id="${c.id}">Cancelar contrato</button></div>` : ''}`);
}

function sugerirProveedores(cat) {
  return S.proveedores.filter(p => p.categoria === cat).map(p => ({ p, x: puntaje(S, p, U.orgId) })).sort((a, b) => b.x.nota - a.x.nota);
}

function modalNuevo(pre) {
  const cats = [...new Set(S.proveedores.map(p => p.categoria))];
  const cat = pre.prov ? proveedor(S, pre.prov).categoria : cats[0];
  const sucs = misSucursales();
  abrirModal(`<button class="x" data-a="cerrar" aria-label="Cerrar">×</button><h2>Contratar servicio recurrente</h2>
    <form id="fNuevo" class="form">
      <label>Categoría<select name="categoria" data-a="catNuevo">${cats.map(c => `<option ${c === cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
      <label>Servicio<input name="servicio" required value="${esc(pre.servicio || '')}" placeholder="Ej.: Limpieza profunda de local"></label>
      <div class="lbl">Proveedor <small>ordenados por puntaje: el primero es la sugerencia automática</small></div>
      <div id="provs" class="provs">${opcionesProv(cat, pre.prov)}</div>
      <div class="f2"><label>Frecuencia<select name="frecuencia">${Object.entries(FREC).map(([k, f]) => `<option value="${k}" ${k === 'mensual' ? 'selected' : ''}>${f.n}</option>`).join('')}</select></label>
      <label>Monto por servicio (USD)<input name="monto" type="number" min="1" required value="${pre.monto || 200}"></label>
      <label>Inicio<input name="inicio" type="date" required value="${sumarDias(S.hoy, 3)}" min="${S.hoy}"></label></div>
      <div class="lbl">Sucursales ${U.rol === 'admin' ? '<small>puedes replicar el mismo servicio en varias de una vez</small>' : ''}</div>
      <div class="sucs">${sucs.map(s => `<label class="ck"><input type="checkbox" name="suc" value="${s.id}" ${pre.suc === s.id || sucs.length === 1 ? 'checked' : ''} ${U.rol === 'gerente' ? 'disabled' : ''}>${esc(s.nombre)}</label>`).join('')}</div>
      <p id="reglaInfo" class="regla"></p>
      <div class="acc"><button type="button" class="btn gh" data-a="cerrar">Cancelar</button><button class="btn" type="submit">${U.rol === 'admin' ? 'Contratar' : 'Enviar a aprobación'}</button></div>
    </form>`);
  actualizarRegla();
}
function opcionesProv(cat, sel) {
  return sugerirProveedores(cat).map(({ p, x }, i) => `<label class="pv"><input type="radio" name="proveedorId" value="${p.id}" ${(sel ? sel === p.id : i === 0) ? 'checked' : ''}><span><b>${esc(p.nombre)}</b>${i === 0 ? ' <em>sugerido</em>' : ''}<small>puntaje ${x.nota} · cumplimiento ${Math.round(x.cumpl * 100)}% · ★ ${p.calificacion.toFixed(1)}</small></span></label>`).join('');
}
function actualizarRegla() {
  const f = $('#fNuevo'); if (!f) return;
  const m = Number(f.monto.value) * FREC[f.frecuencia.value].mes;
  const n = U.rol === 'gerente' ? 1 : f.querySelectorAll('input[name=suc]:checked').length;
  const pasos = ['Administración'].concat(m > S.config.umbralFinanzas ? ['Finanzas'] : []);
  const yo = U.rol === 'admin' ? ' (tu paso queda aprobado al enviar)' : '';
  $('#reglaInfo').innerHTML = `Costo mensual estimado: <b>${$$(m)}</b> por sucursal${n > 1 ? ` · <b>${$$(m * n)}</b> en total (${n} sucursales)` : ''}. Aprobación: ${pasos.join(' → ')}${yo}.`;
}

function modalPago(ids) {
  const fs = ids.map(id => S.facturas.find(f => f.id === id)), total = fs.reduce((a, f) => a + f.monto, 0);
  abrirModal(`<button class="x" data-a="cerrar" aria-label="Cerrar">×</button><h2>Pagar ${fs.length} factura${fs.length > 1 ? 's' : ''}</h2>
    <p class="mu">Total <b>${$$(total)}</b> a ${new Set(fs.map(f => f.proveedorId)).size} proveedor(es).</p>
    <form id="fPago" class="form"><label class="pv"><input type="radio" name="metodo" value="Transferencia corporativa" checked><span><b>Transferencia corporativa</b><small>cuenta ••• 4821 · débito inmediato</small></span></label>
    <label class="pv"><input type="radio" name="metodo" value="Tarjeta corporativa"><span><b>Tarjeta corporativa</b><small>VISA Business ••• 0093</small></span></label>
    <div class="acc"><button type="button" class="btn gh" data-a="cerrar">Cancelar</button><button class="btn" type="submit" data-ids="${ids.join(',')}">Pagar ${$$(total)}</button></div></form>`);
}

// ---------- acciones ----------
const ACC = {
  menu: () => document.querySelector('.sb').classList.toggle('abierta'),
  avanzar: () => {
    const antes = { o: S.ordenes.length, f: S.facturas.length };
    avanzarDia(S); guardar(); render();
    toast(`${fLarga(S.hoy)}: ${S.ordenes.length - antes.o} órdenes nuevas, ${S.facturas.length - antes.f} facturas emitidas`);
  },
  nuevoContrato: el => modalNuevo({ suc: el.dataset.suc, prov: el.dataset.prov }),
  nuevoProveedor: () => abrirModal(`<button class="x" data-a="cerrar" aria-label="Cerrar">×</button><h2>Registrar proveedor</h2>
    <form id="fProv" class="form"><label>Nombre<input name="nombre" required></label><label>Categoría<input name="categoria" required list="cats"><datalist id="cats">${[...new Set(S.proveedores.map(p => p.categoria))].map(c => `<option>${esc(c)}</option>`).join('')}</datalist></label>
    <label>Correo de contacto<input name="contacto" type="email" required></label><div class="acc"><button class="btn" type="submit">Registrar</button></div></form>`),
  verContrato: el => modalContrato(contrato(S, el.dataset.id)),
  cerrar: () => cerrarModal(),
  decidir: el => {
    const c = contrato(S, el.dataset.id), com = (document.getElementById('com-' + c.id) || {}).value;
    try { decidir(S, c, U, el.dataset.d, com); } catch (e) { return toast(e.message); }
    guardar(); cerrarModal(); render();
    toast(c.estado === 'activo' ? `${c.id} aprobado y activo: la primera orden sale el ${fCorta(c.proximo)}` : c.estado === 'rechazado' ? `${c.id} rechazado` : `Aprobado. Ahora falta ${ROLES[pasoPendiente(S, c)]}`);
  },
  filtro: el => { filtros[el.dataset.k] = el.dataset.v; render(); },
  mesReporte: el => { filtros.mesReporte = el.dataset.v; render(); },
  ordenEjecutada: el => {
    const o = S.ordenes.find(x => x.id === el.dataset.id);
    o.estado = 'ejecutada'; o.ejecutadaEn = S.hoy; o.historial.push({ f: S.hoy, t: `${U.nombre} informó el servicio como ejecutado` });
    const c = contrato(S, o.contratoId); registrar(S, c.orgId, `${proveedor(S, c.proveedorId).nombre} informó ${o.id} como ejecutada`, 'ok');
    guardar(); render(); toast('Informado. La empresa tiene ' + S.config.conformidadDias + ' días para dar conformidad.');
  },
  conformidad: el => {
    const o = S.ordenes.find(x => x.id === el.dataset.id); confirmarOrden(S, o, U.nombre);
    guardar(); render(); toast('Conformidad registrada y factura emitida');
  },
  reclamo: el => {
    const o = S.ordenes.find(x => x.id === el.dataset.id), c = contrato(S, o.contratoId);
    o.estado = 'incidencia'; o.incidenciaEn = S.hoy; o.historial.push({ f: S.hoy, t: `Incidencia: reclamo de ${U.nombre}` });
    registrar(S, c.orgId, `${U.nombre} reclamó ${o.id} (${c.servicio})`, 'error'); webhook(S, c.orgId, 'orden.incidencia', { orden: o.id });
    guardar(); render(); toast('Reclamo enviado al proveedor; no se factura hasta resolverse');
  },
  reprogramar: el => {
    const o = S.ordenes.find(x => x.id === el.dataset.id), c = contrato(S, o.contratoId);
    o.estado = 'programada'; o.fecha = sumarDias(S.hoy, 1); o.historial.push({ f: S.hoy, t: `Reprogramada para ${fCorta(o.fecha)} por ${U.nombre}` });
    registrar(S, c.orgId, `${o.id} reprogramada para ${fCorta(o.fecha)}`, 'info');
    guardar(); render(); toast('Reprogramada para mañana');
  },
  pagarSel: () => {
    const ids = [...document.querySelectorAll('.selF:checked')].map(x => x.value);
    if (!ids.length) return toast('Selecciona al menos una factura');
    modalPago(ids);
  },
  selTodas: el => document.querySelectorAll('.selF').forEach(x => { x.checked = el.checked; }),
  csv: el => {
    const mes = el.dataset.v, filas = [['factura', 'emision', 'sucursal', 'servicio', 'categoria', 'proveedor', 'monto', 'estado']];
    for (const f of misFacturas().filter(x => mesDe(x.emision) === mes)) { const c = contrato(S, f.contratoId); filas.push([f.id, f.emision, sucursal(S, c.sucursalId).nombre, c.servicio, c.categoria, proveedor(S, c.proveedorId).nombre, f.monto, f.estado]); }
    const blob = new Blob(['﻿' + filas.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n')], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `gastos-${mes}.csv`; a.click();
  },
  probar: el => { const p = $('#respuesta'); p.hidden = false; p.textContent = respuestaApi(+el.dataset.i); },
  regenerar: () => { S.config.apiKey = 'ck_live_' + Math.random().toString(16).slice(2, 22); guardar(); render(); toast('Clave regenerada; la anterior deja de funcionar'); },
  pausar: el => {
    const c = contrato(S, el.dataset.id);
    if (c.estado === 'activo') { c.estado = 'pausado'; } else { c.estado = 'activo'; if (c.proximo < S.hoy) c.proximo = S.hoy; }
    registrar(S, c.orgId, `${U.nombre} ${c.estado === 'pausado' ? 'pausó' : 'reanudó'} ${c.id}`, 'info'); guardar(); modalContrato(c); render();
  },
  cancelar: el => {
    const c = contrato(S, el.dataset.id); c.estado = 'cancelado';
    S.ordenes.filter(o => o.contratoId === c.id && o.estado === 'programada').forEach(o => { o.estado = 'cancelada'; o.historial.push({ f: S.hoy, t: 'Cancelada junto con el contrato' }); });
    registrar(S, c.orgId, `${U.nombre} canceló ${c.id}`, 'error'); webhook(S, c.orgId, 'contrato.cancelado', { contrato: c.id });
    guardar(); cerrarModal(); render(); toast(c.id + ' cancelado');
  },
  reiniciar: () => { S = crearDatosIniciales(); guardar(); render(); toast('Datos restablecidos'); },
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]');
  if (e.target.id === 'modal') return cerrarModal();
  if (!el || el.tagName === 'SELECT' || (el.tagName === 'INPUT' && el.type !== 'checkbox')) return;
  if (el.dataset.a === 'conector') return;
  const f = ACC[el.dataset.a]; if (f) { if (el.tagName !== 'INPUT') e.preventDefault(); f(el); }
});
document.addEventListener('change', e => {
  const el = e.target, a = el.dataset.a;
  if (el.id === 'selUsuario') {
    U = S.usuarios.find(u => u.id === el.value); localStorage.setItem(CLAVE + '-usuario', U.id);
    filtros.sucursal = ''; location.hash = '#/' + MENU[U.rol][0]; render(); toast('Ahora ves como ' + U.nombre + ' · ' + ROLES[U.rol]); return;
  }
  if (a === 'filtroSuc') { filtros.sucursal = el.value; render(); }
  if (a === 'catNuevo') { $('#provs').innerHTML = opcionesProv(el.value); }
  if (a === 'conector') { S.conectores[el.dataset.k] = el.checked; guardar(); toast(el.checked ? 'Conector activado' : 'Conector desactivado'); }
  if (a === 'webhookUrl') { S.config.webhookUrl = el.value; guardar(); toast('URL de webhooks guardada'); }
  if (a === 'cfg') { S.config[el.dataset.k] = Math.max(0, Number(el.value)); guardar(); toast('Regla guardada'); }
  if (a === 'presupuesto') { sucursal(S, el.dataset.id).presupuesto = Number(el.value); guardar(); toast('Presupuesto actualizado'); }
});
document.addEventListener('input', e => { if (e.target.closest('#fNuevo')) actualizarRegla(); });
document.addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target;
  if (f.id === 'fNuevo') {
    const sucs = U.rol === 'gerente' ? [U.sucursalId] : [...f.querySelectorAll('input[name=suc]:checked')].map(x => x.value);
    if (!sucs.length) return toast('Elige al menos una sucursal');
    const creados = sucs.map(sid => crearContrato(S, { orgId: U.orgId, sucursalId: sid, proveedorId: f.proveedorId.value, servicio: f.servicio.value.trim(), categoria: f.categoria.value, frecuencia: f.frecuencia.value, monto: f.monto.value, inicio: f.inicio.value }, U));
    guardar(); cerrarModal(); location.hash = '#/contratos'; render();
    const act = creados.filter(c => c.estado === 'activo').length;
    toast(act === creados.length ? `${creados.length} contrato(s) activo(s); las órdenes se generan solas` : `${creados.length} solicitud(es) enviadas; falta ${ROLES[pasoPendiente(S, creados[0])]}`);
  }
  if (f.id === 'fProv') {
    S.proveedores.push({ id: 'p' + (S.proveedores.length + 1) + Date.now() % 1000, nombre: f.nombre.value.trim(), categoria: f.categoria.value.trim(), contacto: f.contacto.value.trim(), calificacion: 4.0, fallas: 0.08 });
    guardar(); cerrarModal(); render(); toast('Proveedor registrado');
  }
  if (f.id === 'fPago') {
    const btn = f.querySelector('[type=submit]'), ids = btn.dataset.ids.split(','), metodo = f.metodo.value;
    btn.disabled = true; btn.textContent = 'Procesando con la pasarela…';
    setTimeout(() => {
      for (const id of ids) {
        const fa = S.facturas.find(x => x.id === id);
        fa.estado = 'pagada'; fa.pagadaEn = S.hoy; fa.pago = { metodo, ref: 'PAY-' + Math.floor(1e5 + Math.random() * 9e5) };
        webhook(S, fa.orgId, 'pago.aprobado', { factura: fa.id, ref: fa.pago.ref, monto: fa.monto });
      }
      registrar(S, U.orgId, `${U.nombre} pagó ${ids.length} factura(s) por ${metodo.toLowerCase()}`, 'ok');
      guardar(); cerrarModal(); render(); toast('Pago aprobado por la pasarela');
    }, 900);
  }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') cerrarModal(); });
window.addEventListener('hashchange', () => { document.querySelector('.sb')?.classList.remove('abierta'); render(); window.scrollTo(0, 0); });

guardar();
render();
