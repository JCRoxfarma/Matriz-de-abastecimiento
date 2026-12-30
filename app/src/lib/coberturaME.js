// Cobertura de material de empaque y alertas (30/12/2026, pedido de Johany:
// "que nos alerte, no que solo este ahi para mirar").
//
// Por cada material simula el stock mes a mes, contando cada OC/OI recien
// desde la fecha en que llega, y responde: cuantos meses cubre, en que mes
// se queda corto y que hacer con cada orden pendiente (adelantar, reclamar,
// postergar, reducir o mantener). Todo es funcion pura: se puede probar sin
// base de datos.

const DIA = 86400000
const DIAS_MES = 30.4
export const DIAS_STOCK_VIEJO = 7

const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const aFecha = s => new Date(s + 'T00:00:00')
export const diasEntre = (a, b) => Math.round((aFecha(b) - aFecha(a)) / DIA)
export const hoyIso = () => iso(new Date())

// Regla de Johany: el material de un mes de fabricacion debe estar en
// almacen como maximo el dia 10 del mes anterior.
export function fechaRequeridaParaMes(mes) {
  const [y, mo] = mes.split('-').map(Number)
  return iso(new Date(y, mo - 2, 10))
}

// Meses que cubre una cantidad, empezando por el mes siguiente. El mes en
// que se acaba cuenta en proporcion. null si no hay consumo por delante.
export function mesesQueCubre(futuros, cantidad) {
  if (!futuros.some(m => m.actual > 0)) return null
  let queda = cantidad
  let meses = 0
  for (const m of futuros) {
    const c = m.actual || 0
    if (c > queda) return Math.round((meses + queda / c) * 10) / 10
    queda -= c
    meses++
  }
  return meses
}

function mesEnQueSeAcaba(futuros, disponible) {
  let acumulado = 0
  for (const m of futuros) {
    acumulado += m.actual || 0
    if (acumulado > disponible) return m.mes
  }
  return null
}

// Que stock usar: el mas reciente entre el stock del sistema y el que trae
// la explosion. Antes mandaba siempre el del sistema, aunque fuera de meses
// atras. Con la misma fecha gana el del sistema.
export function fuenteDeStock(fechaSistema, fechaCorte) {
  if (!fechaSistema) return { fuente: 'explosion', fecha: fechaCorte || null }
  if (!fechaCorte || fechaSistema >= fechaCorte) return { fuente: 'sistema', fecha: fechaSistema }
  return { fuente: 'explosion', fecha: fechaCorte }
}

export function analizarCobertura({ futuros, stock, entregas, mesesObjetivo, hoy = hoyIso() }) {
  const coberturaStock = mesesQueCubre(futuros, stock)
  const pendiente = entregas.reduce((a, e) => a + e.saldo, 0)
  const coberturaTotal = mesesQueCubre(futuros, stock + pendiente)
  const consumoTotal = futuros.reduce((a, m) => a + (m.actual || 0), 0)

  // Las sin fecha van al final. Una entrega vencida se supone que llega
  // hoy: es lo mas favorable, y aun asi puede no alcanzar.
  const orden = [...entregas]
    .map(e => ({ ...e, vencida: !!e.fecha && e.fecha < hoy, llega: !e.fecha ? null : e.fecha < hoy ? hoy : e.fecha }))
    .sort((a, b) => (a.llega || '9999').localeCompare(b.llega || '9999'))

  // Primer mes que se queda corto contando cada orden solo si llega antes
  // de que empiece ese mes.
  let mesCorto = null
  let faltaEnMes = 0
  let loCubreOrdenDelMes = false
  let acumulado = 0
  for (const m of futuros) {
    acumulado += m.actual || 0
    const disponible = stock + orden.reduce((a, e) => a + (e.llega && e.llega < m.mes ? e.saldo : 0), 0)
    if (acumulado > disponible) {
      mesCorto = m.mes
      faltaEnMes = acumulado - disponible
      // Lo salva una orden que llega con el mes ya empezado?
      const enElMes = orden.reduce((a, e) => a + (e.llega && e.llega >= m.mes && e.llega.slice(0, 7) === m.mes.slice(0, 7) ? e.saldo : 0), 0)
      loCubreOrdenDelMes = enElMes >= faltaEnMes
      break
    }
  }

  // Que hacer con cada orden, de la que llega primero a la ultima. "previo"
  // es lo disponible sin contar esa orden.
  let previo = stock
  const ajustes = orden.map(e => {
    const mesNecesario = mesEnQueSeAcaba(futuros, previo)
    const necesaria = mesNecesario ? fechaRequeridaParaMes(mesNecesario) : null
    const sobra = Math.max(0, Math.min(e.saldo, previo + e.saldo - consumoTotal))
    previo += e.saldo
    const base = { ...e, mesNecesario, necesaria, sobra }
    if (!mesNecesario) return { ...base, accion: 'reducir', cantidad: e.saldo, motivo: 'El stock y las órdenes anteriores ya cubren todo el consumo de la explosión.' }
    if (!e.fecha) return { ...base, accion: 'pedir_fecha', motivo: 'La orden no tiene fecha de llegada.' }
    if (e.vencida) {
      return necesaria <= hoy || diasEntre(hoy, necesaria) <= 30
        ? { ...base, accion: 'reclamar', motivo: `Debió llegar hace ${diasEntre(e.fecha, hoy)} días y se necesita para fabricar.` }
        : { ...base, accion: 'mantener', motivo: 'Está vencida, pero el stock todavía cubre.' }
    }
    if (e.fecha > necesaria) {
      return { ...base, accion: 'adelantar', nuevaFecha: necesaria < hoy ? null : necesaria, paraProduccion: e.fecha >= mesNecesario,
        motivo: e.fecha >= mesNecesario ? 'Llega cuando ya empezó el mes en que se necesita.' : 'Llega después del día 10 del mes anterior a fabricar.' }
    }
    if (sobra > e.saldo * 0.1) return { ...base, accion: 'reducir', cantidad: sobra, motivo: 'Una parte supera todo el consumo de la explosión.' }
    if (mesesObjetivo && diasEntre(e.fecha, mesNecesario) > mesesObjetivo * DIAS_MES) {
      return { ...base, accion: 'postergar', nuevaFecha: necesaria, motivo: `Al llegar, lo que ya hay cubre más de ${mesesObjetivo} meses.` }
    }
    return { ...base, accion: 'mantener', motivo: 'Llega a tiempo.' }
  })

  return { coberturaStock, coberturaTotal, mesCorto, faltaEnMes, loCubreOrdenDelMes, ajustes }
}

export const ACCION_LABEL = { reclamar: 'Reclamar', adelantar: 'Adelantar', pedir_fecha: 'Pedir fecha', postergar: 'Postergar', reducir: 'Reducir', mantener: 'Mantener' }
export const ACCION_TAG = { reclamar: 't-red', adelantar: 't-red', pedir_fecha: 't-amb', postergar: 't-blu', reducir: 't-blu', mantener: 't-gry' }
const ORDEN_ACCION = { reclamar: 0, adelantar: 1, pedir_fecha: 2, reducir: 3, postergar: 4, mantener: 5 }

// Nivel de alerta del material:
//  critico  el proximo mes de fabricacion no se cubre ni con lo que hay ni
//           con las ordenes que llegan ese mes
//  justo    ese mes se cubre solo si llega una orden con el mes ya empezado
//  bajo     se queda corto dentro de su cobertura objetivo
//  exceso   tiene ordenes que conviene postergar o reducir
export function nivelDeAlerta(f) {
  if (f.mesCorto) {
    const pos = f.mesesFuturos.indexOf(f.mesCorto)
    if (pos === 0) return f.loCubreOrdenDelMes ? 'justo' : 'critico'
    if (pos < Math.ceil(f.mesesCobertura || 2)) return 'bajo'
  }
  if (f.ajustes.some(a => a.accion === 'postergar' || a.accion === 'reducir')) return 'exceso'
  return null
}

// Resumen para el aviso que sale al abrir la app y para la pestana Alertas.
export function resumirAlertas(filas, { fechaStock, hoy = hoyIso() } = {}) {
  const por = nivel => filas.filter(f => f.nivelAlerta === nivel)
    .sort((a, b) => (a.mesCorto || '9999').localeCompare(b.mesCorto || '9999') || (a.coberturaStock ?? 99) - (b.coberturaStock ?? 99))
  const ordenes = filas.flatMap(f => f.ajustes.filter(a => a.accion !== 'mantener')
    .map(a => ({ ...a, codigo: f.codigo, descripcion: f.descripcion, nivelAlerta: f.nivelAlerta, coberturaStock: f.coberturaStock })))
    .sort((a, b) => ORDEN_ACCION[a.accion] - ORDEN_ACCION[b.accion] || (a.necesaria || '9999').localeCompare(b.necesaria || '9999'))
  const diasStock = fechaStock ? diasEntre(fechaStock, hoy) : null
  return {
    criticos: por('critico'),
    justos: por('justo'),
    bajos: por('bajo'),
    exceso: por('exceso'),
    ordenes,
    fechaStock,
    diasStock,
    stockViejo: diasStock == null || diasStock > DIAS_STOCK_VIEJO,
  }
}

// Que alertas criticas son nuevas desde el ultimo dia que se abrio la app en
// este navegador. La primera vez no marca nada como nuevo.
const CLAVE = 'alertasCobertura'
export function criticosNuevos(criticos, hoy = hoyIso()) {
  const codigos = criticos.map(f => f.codigo)
  try {
    const g = JSON.parse(localStorage.getItem(CLAVE) || 'null')
    const previos = !g ? null : g.dia === hoy ? g.previos : g.codigos
    localStorage.setItem(CLAVE, JSON.stringify({ dia: hoy, codigos, previos }))
    return previos ? codigos.filter(c => !previos.includes(c)) : []
  } catch {
    return []
  }
}
