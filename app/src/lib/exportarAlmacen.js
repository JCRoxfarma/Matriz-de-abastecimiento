import ExcelJS from 'exceljs'

function descargarBlob(blob, nombre) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  a.click()
  URL.revokeObjectURL(url)
}

const fdate = s => {
  if (!s) return ''
  const [y, m, d] = s.split('-')
  return `${d}/${m}/${y.slice(2)}`
}

export function claveMes(offset = 0) {
  const d = new Date()
  d.setDate(1)
  d.setMonth(d.getMonth() + offset)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export function nombreMes(clave) {
  const [y, m] = clave.split('-')
  const nombre = new Date(Number(y), Number(m) - 1, 1).toLocaleDateString('es-PE', { month: 'long' })
  return `${nombre.charAt(0).toUpperCase()}${nombre.slice(1)} ${y}`
}

// Filas del Cuadro Almacen: todas las entregas con fecha (las ya ingresadas
// y las pendientes), menos las anuladas. Recibe las filas ya calculadas de la
// app (enrich), asi respeta el espacio, rechazos, desmedro y tolerancia OI.
export function cuadroAlmacenFilas(rows) {
  return rows
    .filter(r => (r.fecha_confirmada || r.fecha_programada_ingreso) && r.estado_gestion !== 'Orden Anulada')
    .map(r => ({
      ...r,
      fechaEfectiva: r.fecha_confirmada || r.fecha_programada_ingreso,
      pendiente: !!r.abierto,
      estadoAlmacen: r.abierto ? 'PENDIENTE' : 'INGRESADO',
      // Una sola cantidad: lo que ingreso si ya ingreso, si no lo programado.
      cantidad: r.abierto ? r.progEfectivo : (r.cant_ingresada || 0),
    }))
    .sort((a, b) => a.fechaEfectiva.localeCompare(b.fechaEfectiva) || (a.proveedor || '').localeCompare(b.proveedor || ''))
}

export async function exportarCuadroAlmacen(rows, mesesSel) {
  const meses = [...new Set(Array.isArray(mesesSel) ? mesesSel : [mesesSel])].filter(Boolean).sort()
  if (meses.length === 0) throw new Error('Elige al menos un mes')
  const todos = cuadroAlmacenFilas(rows).filter(r => meses.includes(r.fechaEfectiva.slice(0, 7)))

  const wb = new ExcelJS.Workbook()
  for (const mesClave of meses) {
    const entregas = todos.filter(r => r.fechaEfectiva.slice(0, 7) === mesClave)
    const ws = wb.addWorksheet(nombreMes(mesClave).slice(0, 31))

    ws.mergeCells('A1:I1')
    ws.getCell('A1').value = 'CUADRO DE INGRESOS DE MATERIAL DE EMPAQUE Y ENVASE'
    ws.getCell('A1').font = { bold: true, size: 13 }

    ws.getCell('A3').value = 'Fecha de actualizacion'
    ws.getCell('A3').font = { bold: true }
    ws.getCell('C3').value = new Date()
    ws.getCell('C3').numFmt = 'dd/mm/yyyy'
    ws.getCell('A4').value = 'Responsable'
    ws.getCell('A4').font = { bold: true }
    ws.getCell('C4').value = 'Johany Cueto Malpartida'

    const filaHeader = 6
    const columnas = ['CODIGO', 'PRODUCTO', 'CANTIDAD', 'UM', 'FECHA PROGRAMADA INGRESO', 'PROVEEDOR', 'ESTADO', 'OBSERVACIONES', 'ORDEN']
    const headerRow = ws.getRow(filaHeader)
    columnas.forEach((c, i) => {
      const cell = headerRow.getCell(i + 1)
      cell.value = c
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } }
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F4E78' } }
    })

    entregas.forEach((r, i) => {
      const row = ws.getRow(filaHeader + 1 + i)
      row.values = [
        r.sku,
        r.descripcion,
        r.cantidad,
        'UNIDAD',
        r.fechaEfectiva ? new Date(r.fechaEfectiva + 'T00:00:00') : null,
        r.proveedor,
        r.estadoAlmacen,
        !r.pendiente ? (r.fecha_real_ingreso ? `Ingresó el ${fdate(r.fecha_real_ingreso)}` : null)
          : r.rechazoPend ? 'Reposición por rechazo de calidad'
          : (r.cant_ingresada || 0) > 0 ? `Ingreso parcial: ${(r.cant_ingresada || 0).toLocaleString('en-US')}${r.fecha_real_ingreso ? ' el ' + fdate(r.fecha_real_ingreso) : ''}`
          : r.fecha_confirmada ? 'Fecha confirmada por proveedor' : null,
        // Incluye las importaciones (OI), no solo las OC locales.
        `${r.origen === 'Importado' ? 'OI' : 'OC'} ${r.oc}`,
      ]
      const est = row.getCell(7)
      est.font = { bold: true, color: { argb: r.pendiente ? 'FF9C5700' : 'FF1E6B3A' } }
      est.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: r.pendiente ? 'FFFFF2CC' : 'FFE2F0D9' } }
    })

    ws.columns = [
      { width: 16 }, { width: 42 }, { width: 14 },
      { width: 10 }, { width: 22 }, { width: 26 }, { width: 14 }, { width: 34 }, { width: 16 },
    ]
    ws.getColumn(3).numFmt = '#,##0'
    ws.getColumn(5).numFmt = 'dd/mm/yyyy'
    ws.views = [{ state: 'frozen', ySplit: filaHeader }]
  }

  const buf = await wb.xlsx.writeBuffer()
  const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  const sufijo = meses.length === 1 ? meses[0] : `${meses[0]}-a-${meses[meses.length - 1]}`
  descargarBlob(blob, `cuadro-ingresos-${sufijo}.xlsx`)
}
