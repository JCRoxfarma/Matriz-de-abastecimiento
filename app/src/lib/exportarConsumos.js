import ExcelJS from 'exceljs'

// Descarga "Comparar consumos" de la Explosion de materiales (dic-2026):
// hoja Resumen (lo mismo que la tabla, con los filtros aplicados) y hoja
// Detalle por mes (explosion anterior vs nueva, mes a mes).
const AZUL = 'FF1E3A8A'
const CAT_LABEL = { nuevo: 'Nuevo', aumento: 'Aumentó', disminucion: 'Disminuyó', sin_cambio: 'Sin cambio', desaparecido: 'Ya no aparece' }
const mesTxt = s => {
  const t = new Date(s + 'T00:00:00').toLocaleDateString('es-PE', { month: 'short', year: 'numeric' }).replace('.', '')
  return t.charAt(0).toUpperCase() + t.slice(1)
}
const fechaHoy = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function encabezado(ws, columnas, titulo, subtitulo) {
  ws.addRow([titulo])
  ws.mergeCells(1, 1, 1, columnas.length)
  const t = ws.getCell(1, 1)
  t.font = { bold: true, size: 14, color: { argb: 'FFFFFFFF' } }
  t.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: AZUL } }
  ws.addRow([subtitulo])
  ws.mergeCells(2, 1, 2, columnas.length)
  ws.getCell(2, 1).font = { size: 10, color: { argb: 'FF64748B' } }
  const h = ws.addRow(columnas.map(c => c.t))
  h.eachCell(c => {
    c.font = { bold: true, color: { argb: AZUL } }
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8EEF9' } }
  })
  columnas.forEach((c, i) => { ws.getColumn(i + 1).width = c.w })
  ws.views = [{ state: 'frozen', ySplit: 3 }]
  ws.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3, column: columnas.length } }
}

export async function exportarConsumos(filas, { horizonte, archivoActual, archivoAnterior }) {
  const wb = new ExcelJS.Workbook()
  const rango = m => m.length ? (m.length === 1 ? mesTxt(m[0]) : `${mesTxt(m[0])} a ${mesTxt(m[m.length - 1])}`) : ''
  const sub = `Explosión nueva: ${archivoActual || ''}  |  Comparada contra: ${archivoAnterior || ''}  |  Meses comparados: ${rango(horizonte.comunes)}`
  const hayNuevos = horizonte.nuevos.length > 0

  const ws = wb.addWorksheet('Resumen')
  const cols = [
    { t: 'Código', w: 13 }, { t: 'Descripción', w: 48 }, { t: 'Grupo', w: 8 }, { t: 'Cliente', w: 30 },
    { t: 'Consumo anterior', w: 17 }, { t: 'Consumo nuevo', w: 16 }, { t: 'Variación', w: 13 },
    { t: 'Variación %', w: 12 }, { t: 'Cambio', w: 15 },
  ]
  if (hayNuevos) cols.push({ t: `Meses nuevos (${rango(horizonte.nuevos)})`, w: 22 })
  cols.push({ t: 'Observación', w: 90 })
  encabezado(ws, cols, 'Comparación de consumos: explosión anterior vs nueva', sub)
  for (const f of filas) {
    const fila = [
      f.codigo, f.descripcion || '', f.grupo ?? '', f.cliente || '',
      f.consumoAnteriorTotal, f.consumoActualTotal, f.variacionAbs,
      f.variacionPct == null ? null : f.variacionPct / 100, CAT_LABEL[f.categoria] || '',
    ]
    if (hayNuevos) fila.push(f.consumoMesesNuevos || 0)
    fila.push(f.observacion || '')
    const r = ws.addRow(fila)
    r.getCell(fila.length).alignment = { wrapText: true, vertical: 'top' }
  }
  ;[5, 6, 7].concat(hayNuevos ? [10] : []).forEach(i => { ws.getColumn(i).numFmt = '#,##0' })
  ws.getColumn(8).numFmt = '0.0%'

  const wd = wb.addWorksheet('Detalle por mes')
  encabezado(wd, [
    { t: 'Código', w: 13 }, { t: 'Descripción', w: 48 }, { t: 'Mes', w: 12 },
    { t: 'Explosión anterior', w: 18 }, { t: 'Nueva explosión', w: 17 }, { t: 'Variación', w: 13 }, { t: 'Nota', w: 16 },
  ], 'Detalle mes a mes', sub)
  for (const f of filas) {
    for (const m of f.meses || []) {
      const nota = m.comparable ? '' : horizonte.nuevos.includes(m.mes) ? 'Mes nuevo' : 'Mes que salió'
      wd.addRow([f.codigo, f.descripcion || '', mesTxt(m.mes), m.anterior, m.actual, m.comparable ? m.variacion : null, nota])
    }
  }
  ;[4, 5, 6].forEach(i => { wd.getColumn(i).numFmt = '#,##0' })

  const buf = await wb.xlsx.writeBuffer()
  const url = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `Comparar consumos ${fechaHoy()}.xlsx`
  a.click()
  URL.revokeObjectURL(url)
}
