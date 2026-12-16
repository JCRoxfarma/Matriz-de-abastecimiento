// Compara dos snapshots de la explosion de materiales (filas de
// explosion_materiales) y arma UNA tabla con todos los materiales (union
// de codigos de ambos snapshots), cada uno con su variacion de consumo en
// firme y el detalle mes a mes -- para que Johany vea de un vistazo que
// cambio, no solo lo que subio o bajo.

function contarClientes(cliente) {
  if (!cliente) return 0
  return new Set(cliente.split(',').map(s => s.trim()).filter(Boolean)).size
}

function agruparPorCodigo(filas) {
  const m = new Map()
  for (const f of filas) {
    if (!m.has(f.codigo)) {
      m.set(f.codigo, {
        codigo: f.codigo, descripcion: f.descripcion, cliente: f.cliente, grupo: f.grupo,
        version1: f.version1, version2: f.version2, version3: f.version3, stock: f.stock,
        mesFabricacionProximo: f.mes_fabricacion_proximo, fechaRequeridaIngreso: f.fecha_requerida_ingreso,
        meses: new Map(),
      })
    }
    m.get(f.codigo).meses.set(f.mes, f.consumo_firme || 0)
  }
  return m
}

const sumaMeses = (mat, meses) => meses.reduce((a, mes) => a + (mat.meses.get(mes) || 0), 0)

// Cada explosion cubre su propio rango de meses: la nueva puede empezar un
// mes despues (el mes que ya paso sale) y llegar mucho mas lejos (ej. de
// marzo a diciembre del año siguiente). Si se compararan los totales de
// todos los meses, casi todo saldria como "Aumentó" solo por tener mas
// meses, o como "Disminuyó" por el mes que salio. Por eso la variacion se
// calcula solo con los meses que estan en las dos explosiones, y el
// consumo de los meses que recien aparecen se muestra aparte.
export function horizonteComparacion(filasAnterior, filasActual) {
  const mesesAnterior = new Set(filasAnterior.map(f => f.mes))
  const mesesActual = new Set(filasActual.map(f => f.mes))
  return {
    comunes: [...mesesActual].filter(m => mesesAnterior.has(m)).sort(),
    nuevos: [...mesesActual].filter(m => !mesesAnterior.has(m)).sort(),
    salieron: [...mesesAnterior].filter(m => !mesesActual.has(m)).sort(),
  }
}

export function compararExplosiones(filasAnterior, filasActual) {
  const anterior = agruparPorCodigo(filasAnterior)
  const actual = agruparPorCodigo(filasActual)
  const { comunes, nuevos, salieron } = horizonteComparacion(filasAnterior, filasActual)
  const setComunes = new Set(comunes)
  const todosLosCodigos = new Set([...anterior.keys(), ...actual.keys()])

  const filas = []
  for (const codigo of todosLosCodigos) {
    const matActual = actual.get(codigo)
    const matAnterior = anterior.get(codigo)
    const base = matActual || matAnterior

    const todosLosMeses = new Set([
      ...(matAnterior ? matAnterior.meses.keys() : []),
      ...(matActual ? matActual.meses.keys() : []),
    ])
    const meses = [...todosLosMeses].sort().map(mes => {
      const anteriorCant = matAnterior?.meses.get(mes) || 0
      const actualCant = matActual?.meses.get(mes) || 0
      return { mes, anterior: anteriorCant, actual: actualCant, variacion: actualCant - anteriorCant, comparable: setComunes.has(mes) }
    })

    const consumoAnteriorTotal = matAnterior ? sumaMeses(matAnterior, comunes) : 0
    const consumoActualTotal = matActual ? sumaMeses(matActual, comunes) : 0
    const consumoMesesNuevos = matActual ? sumaMeses(matActual, nuevos) : 0
    const variacionAbs = consumoActualTotal - consumoAnteriorTotal
    const variacionPct = consumoAnteriorTotal ? Math.round((variacionAbs / consumoAnteriorTotal) * 1000) / 10 : null

    let categoria
    if (!matAnterior) categoria = 'nuevo'
    else if (!matActual) categoria = 'desaparecido'
    else if (variacionAbs > 0) categoria = 'aumento'
    else if (variacionAbs < 0) categoria = 'disminucion'
    else categoria = 'sin_cambio'

    const consumoAnteriorSalieron = matAnterior ? sumaMeses(matAnterior, salieron) : 0
    const observacion = explicarCambio({ categoria, meses, comunes, salieron, consumoAnteriorTotal, consumoActualTotal, consumoAnteriorSalieron })

    filas.push({
      codigo,
      observacion,
      descripcion: base.descripcion,
      grupo: base.grupo,
      cliente: base.cliente,
      revisarVersion: contarClientes(base.cliente) > 1,
      version1: base.version1,
      version2: base.version2,
      version3: base.version3,
      stock: matActual ? matActual.stock : matAnterior.stock,
      mesFabricacionProximo: matActual ? matActual.mesFabricacionProximo : matAnterior.mesFabricacionProximo,
      fechaRequeridaIngreso: matActual ? matActual.fechaRequeridaIngreso : matAnterior.fechaRequeridaIngreso,
      consumoAnteriorTotal,
      consumoActualTotal,
      consumoMesesNuevos,
      variacionAbs,
      variacionPct,
      categoria,
      meses,
    })
  }

  const prioridad = { nuevo: 0, aumento: 1, disminucion: 2, sin_cambio: 3, desaparecido: 4 }
  filas.sort((a, b) => {
    const p = prioridad[a.categoria] - prioridad[b.categoria]
    if (p !== 0) return p
    return Math.abs(b.variacionAbs) - Math.abs(a.variacionAbs)
  })

  return filas
}

// Observacion en palabras simples (dic-2026, pedido de Johany): de donde
// sale la variacion. Junta los cambios mes a mes y reconoce dos casos que
// no son un cambio real de consumo: un lote que se corrio a un mes vecino
// (sube en uno y baja lo mismo en el otro) y un lote que estaba en un mes
// que ya salio de la comparacion y paso a un mes que si se compara.
const n0 = n => Math.round(n).toLocaleString('en-US')
const mesObs = s => new Date(s + 'T00:00:00').toLocaleDateString('es-PE', { month: 'short', year: '2-digit' }).replace('.', '')
const rangoObs = m => m.length === 1 ? mesObs(m[0]) : `${mesObs(m[0])} a ${mesObs(m[m.length - 1])}`
const distanciaMeses = (a, b) => {
  const [ya, ma] = a.split('-').map(Number)
  const [yb, mb] = b.split('-').map(Number)
  return Math.abs((yb - ya) * 12 + (mb - ma))
}

export function explicarCambio({ categoria, meses, comunes, salieron, consumoAnteriorTotal, consumoActualTotal, consumoAnteriorSalieron }) {
  if (categoria === 'nuevo') return 'No estaba en la explosión anterior.'
  if (categoria === 'desaparecido') return 'Ya no aparece en la explosión nueva.'
  if (categoria === 'sin_cambio' || !comunes.length) return ''

  const cambios = meses.filter(m => m.comparable && m.variacion !== 0).map(m => ({ ...m, usado: false }))
  const partes = []
  // Lote corrido a un mes vecino (hasta 2 meses): sube y baja lo mismo.
  for (const a of cambios) {
    if (a.usado) continue
    const b = cambios.find(c => !c.usado && c !== a && c.variacion === -a.variacion && distanciaMeses(a.mes, c.mes) <= 2)
    if (!b) continue
    a.usado = b.usado = true
    const [de, a2] = a.variacion < 0 ? [a, b] : [b, a]
    partes.push(`lote de ${n0(Math.abs(a.variacion))} se corrió de ${mesObs(de.mes)} a ${mesObs(a2.mes)} (no cambia el total)`)
  }
  // Lote que estaba en un mes que ya salio y paso al primer mes comparado.
  let corridoDesdeSalida = false
  if (consumoAnteriorSalieron > 0) {
    const primero = cambios.find(c => !c.usado && c.variacion > 0 && c.variacion <= consumoAnteriorSalieron)
    if (primero) {
      primero.usado = true
      corridoDesdeSalida = true
      partes.push(`${n0(primero.variacion)} que estaba en ${rangoObs(salieron)} (mes que ya salió de la comparación) pasó a ${mesObs(primero.mes)}`)
    }
  }
  for (const c of cambios) {
    if (c.usado) continue
    partes.push(`${c.variacion > 0 ? 'sube' : 'baja'} ${n0(Math.abs(c.variacion))} en ${mesObs(c.mes)}`)
  }

  const base = `Suma ${rangoObs(comunes)}: antes ${n0(consumoAnteriorTotal)}, ahora ${n0(consumoActualTotal)}.`
  const igualContandoSalida = corridoDesdeSalida && consumoAnteriorTotal + consumoAnteriorSalieron === consumoActualTotal
  const aviso = igualContandoSalida ? ' No es aumento real: el consumo total es el mismo, solo se movió de mes.' : ''
  const detalle = partes.length ? ' ' + partes.join('; ').replace(/^./, x => x.toUpperCase()) + '.' : ''
  return base + detalle + aviso
}
