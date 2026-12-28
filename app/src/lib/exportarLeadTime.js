import ExcelJS from 'exceljs'
import { TIPOS, TIPO_LABEL } from './leadTime'

// Descarga de lead times (dic-2026): hoja "Por material" (lo que se ve en
// Explosion -> Lead time -> Cada material, con los filtros aplicados) y hoja
// "Por tipo" (los dias por defecto de cada tipo, local e importado).
const AZUL = 'FF1E3A8A'

function hoja(wb, nombre, titulo, columnas) {
  const ws = wb.addWorksheet(nombre)
  ws.addRow([titulo])
  ws.mergeCells(1, 1, 1, columnas.length)
  const t = ws.getCell(1, 1)
  t.font = { bold: true, size: 14, color: { argb: 'FFFFFFFF' } }
  t.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: AZUL } }
  const h = ws.addRow(columnas.map(c => c.t))
  h.eachCell(c => {
    c.font = { bold: true, color: { argb: AZUL } }
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8EEF9' } }
  })
  columnas.forEach((c, i) => { ws.getColumn(i + 1).width = c.w })
  ws.views = [{ state: 'frozen', ySplit: 2 }]
  ws.autoFilter = { from: { row: 2, column: 1 }, to: { row: 2, column: columnas.length } }
  return ws
}

export async function exportarLeadTime(filas, leadTimes) {
  const wb = new ExcelJS.Workbook()
  const ws = hoja(wb, 'Por material', 'Lead time por material', [
    { t: 'Código', w: 13 }, { t: 'Descripción', w: 50 }, { t: 'Tipo', w: 20 },
    { t: 'Origen usado', w: 14 }, { t: 'De dónde sale el origen', w: 28 },
    { t: 'Lead time del tipo (días)', w: 22 }, { t: 'Lead time propio (días)', w: 22 },
    { t: 'Lead time usado (días)', w: 21 }, { t: 'Fuente', w: 16 },
  ])
  for (const f of filas) {
    const exc = leadTimes.materiales.get(f.codigo)
    const ltTipo = leadTimes.tipos.get(f.tipo) || {}
    const origen = exc?.origen || f.origen || 'Local'
    const deTipo = origen === 'Importado' ? ltTipo.importado : ltTipo.local
    const fuenteOrigen = exc?.origen ? 'Puesto a mano' : f.origenCompra ? `Última compra (${f.origenCompra})` : 'Sin compras (se asume Local)'
    ws.addRow([
      f.codigo, f.descripcion || '', TIPO_LABEL[f.tipo] || '', origen, fuenteOrigen,
      deTipo ?? null, exc?.dias ?? null, f.leadTime ?? null,
      f.leadTimeFuente === 'manual' ? 'Propio' : f.leadTime != null ? 'Según su tipo' : 'Sin dato',
    ])
  }

  const wt = hoja(wb, 'Por tipo', 'Lead time por tipo de material', [
    { t: 'Tipo', w: 24 }, { t: 'Local (días)', w: 14 }, { t: 'Importado (días)', w: 16 },
  ])
  for (const t of TIPOS) {
    const v = leadTimes.tipos.get(t.id) || {}
    wt.addRow([t.label, v.local ?? null, v.importado ?? null])
  }

  const d = new Date()
  const hoy = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const buf = await wb.xlsx.writeBuffer()
  const url = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `Lead time ${hoy}.xlsx`
  a.click()
  URL.revokeObjectURL(url)
}
