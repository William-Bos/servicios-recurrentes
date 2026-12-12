// Datos y reglas de negocio de la demo (todo ficticio, guardado en localStorage).
'use strict';

const CLAVE = 'ciclo-demo-v1';

const FREC = {
  semanal: { n: 'Semanal', dias: 7, mes: 4.33 },
  quincenal: { n: 'Quincenal', dias: 14, mes: 2.17 },
  mensual: { n: 'Mensual', meses: 1, mes: 1 },
  bimestral: { n: 'Bimestral', meses: 2, mes: 0.5 },
  trimestral: { n: 'Trimestral', meses: 3, mes: 1 / 3 },
};

const ROLES = {
  admin: 'Administración corporativa',
  finanzas: 'Finanzas',
  gerente: 'Gerente de sucursal',
  proveedor: 'Proveedor',
};

// ---------- fechas (ISO yyyy-mm-dd, sin zona horaria) ----------
function aFecha(s) { return new Date(s + 'T00:00:00Z'); }
function aIso(d) { return d.toISOString().slice(0, 10); }
function sumarDias(s, n) { const d = aFecha(s); d.setUTCDate(d.getUTCDate() + n); return aIso(d); }
function sumarMeses(s, n) {
  const d = aFecha(s), dia = d.getUTCDate();
  d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n);
  const ultimo = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(dia, ultimo));
  return aIso(d);
}
function siguienteFecha(fecha, frec) {
  const f = FREC[frec];
  return f.dias ? sumarDias(fecha, f.dias) : sumarMeses(fecha, f.meses);
}
function diasEntre(a, b) { return Math.round((aFecha(b) - aFecha(a)) / 864e5); }
function mesDe(s) { return s.slice(0, 7); }

function costoMensual(c) { return c.monto * FREC[c.frecuencia].mes; }

function azar(semilla) { // mulberry32: el histórico inicial es siempre el mismo
  return function () {
    semilla |= 0; semilla = (semilla + 0x6d2b79f5) | 0;
    let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function nuevoId(s, prefijo, ancho) {
  s.seq[prefijo] = (s.seq[prefijo] || 0) + 1;
  return prefijo + '-' + String(s.seq[prefijo]).padStart(ancho || 4, '0');
}

function registrar(s, orgId, texto, tipo) {
  s.log.unshift({ f: s.hoy, orgId, texto, tipo: tipo || 'info' });
  if (s.log.length > 250) s.log.length = 250;
}

function webhook(s, orgId, evento, datos) {
  s.webhooks.unshift({ id: nuevoId(s, 'EVT', 6), f: s.hoy, orgId, evento, datos, estado: 200 });
  if (s.webhooks.length > 120) s.webhooks.length = 120;
}

// ---------- reglas de aprobación ----------
// Todo contrato pasa por Administración; si el costo mensual supera el umbral, también por Finanzas.
function pasosRequeridos(s, c) {
  const pasos = ['admin'];
  if (costoMensual(c) > s.config.umbralFinanzas) pasos.push('finanzas');
  return pasos;
}
function pasoPendiente(s, c) {
  if (c.estado !== 'pendiente') return null;
  return pasosRequeridos(s, c).find(p => !c.aprobaciones.some(a => a.paso === p && a.decision === 'aprobado')) || null;
}
function activarContrato(s, c) {
  c.estado = 'activo';
  c.proximo = c.inicio > s.hoy ? c.inicio : s.hoy;
  const suc = sucursal(s, c.sucursalId), prov = proveedor(s, c.proveedorId);
  registrar(s, c.orgId, `Contrato ${c.id} activo: ${c.servicio} en ${suc.nombre} con ${prov.nombre}`, 'ok');
  webhook(s, c.orgId, 'contrato.activado', { contrato: c.id, sucursal: suc.nombre, proveedor: prov.nombre, frecuencia: c.frecuencia, monto: c.monto });
}
function decidir(s, c, usuario, decision, comentario) {
  const paso = pasoPendiente(s, c);
  if (!paso || paso !== usuario.rol) throw new Error('Este paso no le corresponde a tu perfil');
  c.aprobaciones.push({ paso, usuario: usuario.nombre, decision, comentario: comentario || '', f: s.hoy });
  if (decision === 'rechazado') {
    c.estado = 'rechazado';
    registrar(s, c.orgId, `${usuario.nombre} rechazó ${c.id} (${c.servicio})`, 'error');
    webhook(s, c.orgId, 'contrato.rechazado', { contrato: c.id, motivo: comentario });
  } else if (!pasoPendiente(s, c)) {
    activarContrato(s, c);
  } else {
    registrar(s, c.orgId, `${usuario.nombre} aprobó ${c.id}; falta ${ROLES[pasoPendiente(s, c)]}`, 'info');
  }
}
function crearContrato(s, datos, usuario) {
  const c = {
    id: nuevoId(s, 'CT', 3), orgId: datos.orgId, sucursalId: datos.sucursalId, proveedorId: datos.proveedorId,
    servicio: datos.servicio, categoria: datos.categoria, frecuencia: datos.frecuencia, monto: Number(datos.monto),
    inicio: datos.inicio, estado: 'pendiente', aprobaciones: [], solicitadoPor: usuario.nombre, creado: s.hoy, proximo: null,
  };
  s.contratos.push(c);
  registrar(s, c.orgId, `${usuario.nombre} solicitó ${c.id}: ${c.servicio} (${sucursal(s, c.sucursalId).nombre})`, 'info');
  if (usuario.rol === 'admin' || usuario.rol === 'finanzas') {
    // quien solicita ya aprueba su propio paso; el resto sigue la regla
    if (pasoPendiente(s, c) === usuario.rol) c.aprobaciones.push({ paso: usuario.rol, usuario: usuario.nombre, decision: 'aprobado', comentario: 'Solicitado por la misma persona', f: s.hoy });
    if (!pasoPendiente(s, c)) activarContrato(s, c);
  }
  return c;
}

// ---------- ciclo diario (lo que el sistema hace solo) ----------
function generarOrdenes(s) {
  for (const c of s.contratos) {
    if (c.estado !== 'activo') continue;
    while (c.proximo && c.proximo <= s.hoy) {
      const o = { id: nuevoId(s, 'OS', 5), contratoId: c.id, fecha: c.proximo, estado: 'programada', historial: [{ f: s.hoy, t: 'Orden generada automáticamente' }] };
      s.ordenes.push(o);
      webhook(s, c.orgId, 'orden.creada', { orden: o.id, contrato: c.id, fecha: o.fecha });
      c.proximo = siguienteFecha(c.proximo, c.frecuencia);
    }
  }
}
function emitirFactura(s, o, c) {
  const f = { id: nuevoId(s, 'FAC', 6), ordenId: o.id, contratoId: c.id, orgId: c.orgId, sucursalId: c.sucursalId, proveedorId: c.proveedorId, monto: c.monto, emision: s.hoy, vence: sumarDias(s.hoy, 30), estado: 'pendiente' };
  s.facturas.push(f);
  webhook(s, c.orgId, 'factura.emitida', { factura: f.id, orden: o.id, monto: f.monto, vence: f.vence });
}
function confirmarOrden(s, o, quien) {
  const c = contrato(s, o.contratoId);
  o.estado = 'conforme';
  o.historial.push({ f: s.hoy, t: quien ? `Conformidad dada por ${quien}` : `Conformidad automática (${s.config.conformidadDias} días sin reclamos)` });
  emitirFactura(s, o, c);
}
function avanzarDia(s, rnd) {
  rnd = rnd || Math.random;
  s.hoy = sumarDias(s.hoy, 1);
  generarOrdenes(s);
  for (const o of s.ordenes) {
    const c = contrato(s, o.contratoId);
    if (o.estado === 'programada' && o.fecha < s.hoy) {
      // el proveedor informa la ejecución el día siguiente (simulado)
      const prov = proveedor(s, c.proveedorId);
      if (rnd() < prov.fallas) {
        o.estado = 'incidencia'; o.incidenciaEn = s.hoy;
        o.historial.push({ f: s.hoy, t: 'Incidencia: ' + ['el técnico no asistió', 'servicio incompleto', 'faltó material'][Math.floor(rnd() * 3)] });
        registrar(s, c.orgId, `Incidencia en ${o.id}: ${c.servicio} (${sucursal(s, c.sucursalId).nombre})`, 'error');
        webhook(s, c.orgId, 'orden.incidencia', { orden: o.id });
      } else {
        o.estado = 'ejecutada'; o.ejecutadaEn = s.hoy;
        o.historial.push({ f: s.hoy, t: `${prov.nombre} informó el servicio como ejecutado` });
      }
    } else if (o.estado === 'incidencia' && diasEntre(o.incidenciaEn, s.hoy) >= 4) {
      o.estado = 'ejecutada'; o.ejecutadaEn = s.hoy;
      o.historial.push({ f: s.hoy, t: 'Proveedor volvió y resolvió la incidencia' });
    } else if (o.estado === 'ejecutada' && diasEntre(o.ejecutadaEn, s.hoy) >= s.config.conformidadDias) {
      confirmarOrden(s, o, null);
    }
  }
}

// ---------- búsquedas ----------
function org(s, id) { return s.orgs.find(o => o.id === id); }
function sucursal(s, id) { for (const o of s.orgs) { const x = o.sucursales.find(y => y.id === id); if (x) return x; } return null; }
function proveedor(s, id) { return s.proveedores.find(p => p.id === id); }
function contrato(s, id) { return s.contratos.find(c => c.id === id); }

// ---------- datos iniciales ----------
function crearDatosIniciales() {
  const rnd = azar(2026);
  const s = {
    version: 1, hoy: '2026-07-31', seq: {},
    config: { umbralFinanzas: 900, conformidadDias: 3, apiKey: 'ck_live_8f3a29c1e7b44d0d9a51', webhookUrl: 'https://erp.cliente.example/webhooks/ciclo' },
    conectores: { erp: true, contabilidad: true, pasarela: true, sso: false },
    orgs: [
      { id: 'o1', nombre: 'Farmacias Del Sol', rubro: 'Farmacias', color: '#0f766e', sucursales: [
        { id: 's1', nombre: 'Casa Matriz', ciudad: 'Santiago Centro', presupuesto: 3000, factor: 1.5 },
        { id: 's2', nombre: 'Sucursal Norte', ciudad: 'Independencia', presupuesto: 2300, factor: 1.0 },
        { id: 's3', nombre: 'Mall Plaza Oeste', ciudad: 'Cerrillos', presupuesto: 2600, factor: 1.2 },
        { id: 's4', nombre: 'Aeropuerto', ciudad: 'Pudahuel', presupuesto: 2500, factor: 1.1 },
        { id: 's5', nombre: 'Sucursal Sur', ciudad: 'La Florida', presupuesto: 1900, factor: 0.9 },
      ] },
      { id: 'o2', nombre: 'Café Montaña', rubro: 'Cafeterías', color: '#9a3412', sucursales: [
        { id: 's6', nombre: 'Palermo', ciudad: 'Buenos Aires', presupuesto: 950, factor: 1.0 },
        { id: 's7', nombre: 'Recoleta', ciudad: 'Buenos Aires', presupuesto: 1050, factor: 0.9 },
        { id: 's8', nombre: 'Nueva Córdoba', ciudad: 'Córdoba', presupuesto: 900, factor: 0.8 },
        { id: 's9', nombre: 'Centro Rosario', ciudad: 'Rosario', presupuesto: 850, factor: 0.85 },
      ] },
    ],
    usuarios: [
      { id: 'u1', nombre: 'Lucía Fernández', rol: 'admin', orgId: 'o1' },
      { id: 'u2', nombre: 'Martín Rojas', rol: 'finanzas', orgId: 'o1' },
      { id: 'u3', nombre: 'Carla Méndez', rol: 'gerente', orgId: 'o1', sucursalId: 's2' },
      { id: 'u4', nombre: 'Diego Paredes', rol: 'admin', orgId: 'o2' },
      { id: 'u5', nombre: 'Sofía Acosta', rol: 'gerente', orgId: 'o2', sucursalId: 's6' },
      { id: 'u6', nombre: 'Andrés Vidal (Limpiezas Brillo)', rol: 'proveedor', proveedorId: 'p1' },
    ],
    proveedores: [
      { id: 'p1', nombre: 'Limpiezas Brillo', categoria: 'Limpieza', calificacion: 4.7, fallas: 0.04, contacto: 'operaciones@brillo.example' },
      { id: 'p2', nombre: 'FríoTec Climatización', categoria: 'Climatización', calificacion: 4.5, fallas: 0.07, contacto: 'servicio@friotec.example' },
      { id: 'p3', nombre: 'Plagas Cero', categoria: 'Control de plagas', calificacion: 4.8, fallas: 0.02, contacto: 'agenda@plagascero.example' },
      { id: 'p4', nombre: 'SegurAlarm', categoria: 'Seguridad', calificacion: 4.3, fallas: 0.05, contacto: 'central@seguralarm.example' },
      { id: 'p5', nombre: 'Aseo Total', categoria: 'Limpieza', calificacion: 4.1, fallas: 0.11, contacto: 'ventas@aseototal.example' },
      { id: 'p6', nombre: 'ExtinPro', categoria: 'Extintores', calificacion: 4.6, fallas: 0.03, contacto: 'tecnico@extinpro.example' },
      { id: 'p7', nombre: 'ResiduosEco', categoria: 'Residuos', calificacion: 4.4, fallas: 0.06, contacto: 'retiros@residuoseco.example' },
      { id: 'p8', nombre: 'TecnoRed Soporte', categoria: 'Soporte IT', calificacion: 4.2, fallas: 0.08, contacto: 'mesa@tecnored.example' },
      { id: 'p9', nombre: 'Clima Austral', categoria: 'Climatización', calificacion: 3.9, fallas: 0.14, contacto: 'contacto@climaaustral.example' },
    ],
    contratos: [], ordenes: [], facturas: [], log: [], webhooks: [], pagos: [],
  };

  const planes = {
    o1: [
      ['Limpieza profunda de local', 'Limpieza', 'p1', 'semanal', 140],
      ['Mantenimiento de aire acondicionado', 'Climatización', 'p2', 'mensual', 380],
      ['Fumigación y control de plagas', 'Control de plagas', 'p3', 'mensual', 160],
      ['Monitoreo de alarmas 24/7', 'Seguridad', 'p4', 'mensual', 240],
      ['Recarga e inspección de extintores', 'Extintores', 'p6', 'trimestral', 300],
      ['Retiro de residuos especiales', 'Residuos', 'p7', 'quincenal', 90],
    ],
    o2: [
      ['Limpieza de salón y cocina', 'Limpieza', 'p5', 'semanal', 95],
      ['Mantenimiento de equipos de frío', 'Climatización', 'p9', 'mensual', 210],
      ['Control de plagas', 'Control de plagas', 'p3', 'mensual', 120],
      ['Soporte de caja y red', 'Soporte IT', 'p8', 'mensual', 150],
      ['Recarga de extintores', 'Extintores', 'p6', 'trimestral', 140],
    ],
  };
  const admins = { o1: 'Lucía Fernández', o2: 'Diego Paredes' };
  for (const o of s.orgs) {
    for (const suc of o.sucursales) {
      for (const [servicio, categoria, prov, frec, base] of planes[o.id]) {
        if (o.id === 'o2' && categoria === 'Soporte IT' && suc.id === 's9') continue;
        const inicio = sumarDias('2026-08-01', Math.floor(rnd() * 21));
        const monto = Math.round(base * suc.factor / 5) * 5;
        s.contratos.push({
          id: nuevoId(s, 'CT', 3), orgId: o.id, sucursalId: suc.id, proveedorId: prov, servicio, categoria, frecuencia: frec, monto,
          inicio, estado: 'activo', proximo: inicio, solicitadoPor: admins[o.id], creado: '2026-07-28',
          aprobaciones: [{ paso: 'admin', usuario: admins[o.id], decision: 'aprobado', comentario: 'Contrato marco anual', f: '2026-07-28' }]
            .concat(monto * FREC[frec].mes > 900 ? [{ paso: 'finanzas', usuario: 'Martín Rojas', decision: 'aprobado', comentario: '', f: '2026-07-29' }] : []),
        });
      }
    }
  }

  // Cuatro meses y medio de operación simulada: genera órdenes, incidencias y facturas reales.
  while (s.hoy < '2026-12-14') avanzarDia(s, rnd);

  // Pagos históricos: casi todo lo emitido hace más de 3 semanas ya fue pagado.
  let ref = 4100;
  for (const f of s.facturas) {
    if (diasEntre(f.emision, s.hoy) > 22 && rnd() < 0.96) {
      f.estado = 'pagada'; f.pagadaEn = sumarDias(f.emision, 15 + Math.floor(rnd() * 8));
      f.pago = { metodo: rnd() < 0.7 ? 'Transferencia corporativa' : 'Tarjeta corporativa', ref: 'PAY-' + (ref++) };
    }
  }

  // Solicitudes en curso para mostrar el flujo de aprobación.
  const pend = [
    { orgId: 'o1', sucursalId: 's2', proveedorId: 'p1', servicio: 'Limpieza de vidrios en altura', categoria: 'Limpieza', frecuencia: 'mensual', monto: 320, inicio: '2026-12-21', solicitadoPor: 'Carla Méndez', ap: [] },
    { orgId: 'o1', sucursalId: 's4', proveedorId: 'p8', servicio: 'Soporte IT preventivo (cajas y POS)', categoria: 'Soporte IT', frecuencia: 'semanal', monto: 260, inicio: '2026-12-28', solicitadoPor: 'Lucía Fernández',
      ap: [{ paso: 'admin', usuario: 'Lucía Fernández', decision: 'aprobado', comentario: 'Solicitado por la misma persona', f: '2026-12-11' }] },
    { orgId: 'o1', sucursalId: 's3', proveedorId: 'p2', servicio: 'Limpieza de ductos de ventilación', categoria: 'Climatización', frecuencia: 'trimestral', monto: 540, inicio: '2027-01-05', solicitadoPor: 'Lucía Fernández',
      ap: [] },
    { orgId: 'o2', sucursalId: 's6', proveedorId: 'p8', servicio: 'Mantenimiento de máquina de espresso', categoria: 'Soporte IT', frecuencia: 'mensual', monto: 180, inicio: '2026-12-20', solicitadoPor: 'Sofía Acosta', ap: [] },
  ];
  for (const p of pend) {
    s.contratos.push({ id: nuevoId(s, 'CT', 3), orgId: p.orgId, sucursalId: p.sucursalId, proveedorId: p.proveedorId, servicio: p.servicio, categoria: p.categoria,
      frecuencia: p.frecuencia, monto: p.monto, inicio: p.inicio, estado: 'pendiente', aprobaciones: p.ap, solicitadoPor: p.solicitadoPor, creado: '2026-12-11', proximo: null });
  }
  registrar(s, 'o1', 'Carla Méndez solicitó limpieza de vidrios en altura para Sucursal Norte', 'info');
  return s;
}

function cargarDatos() {
  try {
    const s = JSON.parse(localStorage.getItem(CLAVE));
    if (s && s.version === 1) return s;
  } catch (e) { /* datos corruptos: se recrean */ }
  return crearDatosIniciales();
}
function guardarDatos(s) {
  try { localStorage.setItem(CLAVE, JSON.stringify(s)); } catch (e) { /* sin espacio: la demo sigue en memoria */ }
}
