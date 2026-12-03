import { useEffect, useMemo, useRef, useState } from 'react'
import { fmt, fdate, nombreMes } from './lib/derive'
import { exportarCuadroAlmacen, claveMes, cuadroAlmacenFilas } from './lib/exportarAlmacen'

export default function ComunicarAlmacen({ rows, onClose }) {
  const [sel, setSel] = useState([])
  const [generando, setGenerando] = useState(false)
  const [abierto, setAbierto] = useState(false)
  const caja = useRef(null)

  useEffect(() => {
    if (!abierto) return
    const fuera = e => { if (caja.current && !caja.current.contains(e.target)) setAbierto(false) }
    document.addEventListener('mousedown', fuera)
    return () => document.removeEventListener('mousedown', fuera)
  }, [abierto])

  // Todo lo que llega en el mes (dic-2026, pedido de Johany): lo que ya
  // ingreso y lo pendiente, con su estado. Las anuladas no van.
  const entregasTodas = useMemo(() => cuadroAlmacenFilas(rows), [rows])

  const meses = useMemo(() => {
    const hoy = claveMes(0)
    // Meses con algo pendiente, mas el mes actual y los siguientes.
    const claves = [...new Set(entregasTodas
      .filter(r => r.pendiente || r.fechaEfectiva.slice(0, 7) >= hoy)
      .map(r => r.fechaEfectiva.slice(0, 7)))].sort()
    return claves.map(k => {
      const del = entregasTodas.filter(r => r.fechaEfectiva.startsWith(k))
      return {
        valor: k,
        etiqueta: nombreMes(k),
        cantidad: del.length,
        pend: del.filter(r => r.pendiente).length,
        pasado: k < hoy,
        actual: k === hoy,
      }
    })
  }, [entregasTodas])

  const visibles = useMemo(() => {
    const ks = sel.length ? sel : meses.map(m => m.valor)
    return entregasTodas.filter(r => ks.includes(r.fechaEfectiva.slice(0, 7)))
  }, [entregasTodas, sel, meses])
  const nPend = visibles.filter(r => r.pendiente).length

  const alternar = valor => setSel(s => s.includes(valor) ? s.filter(v => v !== valor) : [...s, valor].sort())
  const todos = sel.length === meses.length && meses.length > 0

  async function generarCuadro() {
    setGenerando(true)
    try {
      await exportarCuadroAlmacen(rows, sel)
    } catch (err) {
      alert('No se pudo generar el cuadro: ' + err.message)
    } finally {
      setGenerando(false)
    }
  }

  return (
    <div className="mdl-ov" onClick={onClose}>
      <div className="mdl" onClick={e => e.stopPropagation()}>
        <div className="mdl-h">
          <h2>Comunicar a almacén</h2>
          <button className="btn" onClick={onClose}>Cerrar</button>
        </div>
        <div className="mdl-b">
          <div className="hint" style={{ marginBottom: 14 }}>
            Todo lo que llega en el mes, con su estado: INGRESADO o PENDIENTE. Elige uno o varios meses y genera el Cuadro Almacén para enviarlo (una hoja por mes).
          </div>

          <div className="mdl-ctrl">
            <div className="mes-dd" ref={caja}>
              <button className="mes-dd-btn" onClick={() => setAbierto(a => !a)}>
                <span>{sel.length === 0 ? 'Todos los meses'
                  : sel.length === 1 ? nombreMes(sel[0])
                  : `${sel.length} meses seleccionados`}</span>
                <span className="mes-dd-car">▾</span>
              </button>
              {abierto && (
                <div className="mes-dd-menu">
                  <label className="mes-dd-op mes-dd-todos">
                    <input type="checkbox" checked={todos}
                      onChange={() => setSel(todos ? [] : meses.map(m => m.valor))} />
                    <span>Seleccionar todos</span>
                  </label>
                  {meses.map(m => (
                    <label key={m.valor} className="mes-dd-op">
                      <input type="checkbox" checked={sel.includes(m.valor)} onChange={() => alternar(m.valor)} />
                      <span className={m.pasado ? 'mes-pasado' : ''}>{m.etiqueta}{m.actual ? ' (actual)' : ''}</span>
                      <span className="mes-dd-n" title={`${m.pend} pendientes de ${m.cantidad}`}>{m.pend}/{m.cantidad}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
            <button className="btn act" onClick={generarCuadro} disabled={sel.length === 0 || generando} title={sel.length === 0 ? 'Marca al menos un mes' : ''}>
              {generando ? 'Generando...' : 'Generar Cuadro Almacén'}
            </button>
            <span className="count">
              {visibles.length} entregas: {visibles.length - nPend} ingresadas, {nPend} pendientes{sel.length === 0 ? ' (todos los meses)' : ` en ${sel.length} ${sel.length === 1 ? 'mes' : 'meses'}`}
            </span>
          </div>

          {visibles.length === 0 ? (
            <div className="mdl-empty">No hay entregas en estos meses.</div>
          ) : (
            <div className="mdl-tbl">
              <table>
                <thead>
                  <tr>
                    <th>SKU</th><th>Material</th><th>Proveedor</th>
                    <th>Programado</th><th>Ingresado</th><th>Saldo</th><th>F. ingreso</th><th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {visibles.map(r => (
                    <tr key={r.id_entrega}>
                      <td>{r.sku}</td>
                      <td>{r.descripcion}</td>
                      <td>{r.proveedor}</td>
                      <td style={{ textAlign: 'right' }}>{fmt(r.progEfectivo || r.cant_programada)}</td>
                      <td style={{ textAlign: 'right' }}>{fmt(r.cant_ingresada || 0)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 500 }}>{fmt(r.saldo_pendiente)}</td>
                      <td>{fdate(r.fechaEfectiva)}{r.fecha_confirmada ? ' ✓' : ''}</td>
                      <td>{r.pendiente
                        ? <span className="tag t-amb">PENDIENTE</span>
                        : <span className="tag t-grn">INGRESADO</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

        </div>
      </div>
    </div>
  )
}
