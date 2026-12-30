// Carga todo lo que necesita la explosion (comparacion, OC, ingresos, stock
// y lead time). La usan la pantalla Explosion y el aviso de alertas que
// sale al abrir la app, para que los dos calculen siempre lo mismo.
import { obtenerSnapshotsActuales, obtenerMaterialesDeSnapshot, obtenerOcPorSku, obtenerIngresosPosterioresA } from './explosionImporter'
import { compararExplosiones, horizonteComparacion } from './explosionDiff'
import { calcularCompraSugerida } from './explosionCompra'
import { obtenerStockDiario } from './stockImporter'
import { obtenerLeadTimes } from './leadTime'
import { fuenteDeStock, resumirAlertas } from './coberturaME'

export async function cargarDatosExplosion() {
  const [snaps, stockInfo, leadTimes] = await Promise.all([
    obtenerSnapshotsActuales(),
    obtenerStockDiario(),
    obtenerLeadTimes().catch(() => null),
  ])
  const { actual, anterior } = snaps
  if (!actual || !anterior) return { snaps, stockInfo, leadTimes, horizonte: null, datos: null }
  const [matActual, matAnterior] = await Promise.all([
    obtenerMaterialesDeSnapshot(actual.id),
    obtenerMaterialesDeSnapshot(anterior.id),
  ])
  const comparadas = compararExplosiones(matAnterior, matActual)
  const codigos = comparadas.map(f => f.codigo)
  const desde = [actual.fecha_corte, stockInfo?.fecha].filter(Boolean).sort()[0] || null
  const [ocPorSku, ingresosPorSku] = await Promise.all([
    obtenerOcPorSku(codigos),
    obtenerIngresosPosterioresA(codigos, desde),
  ])
  return {
    snaps, stockInfo, leadTimes,
    horizonte: horizonteComparacion(matAnterior, matActual),
    datos: { comparadas, ocPorSku, ingresosPorSku, fechaCorte: actual.fecha_corte, stock: stockInfo },
  }
}

export function calcularFilas(datos, leadTimes) {
  return calcularCompraSugerida(datos.comparadas, datos.ocPorSku, datos.ingresosPorSku, datos.fechaCorte, datos.stock, leadTimes)
}

export function calcularAlertas(datos, filas) {
  return resumirAlertas(filas, { fechaStock: fuenteDeStock(datos.stock?.fecha, datos.fechaCorte).fecha })
}
