import { useEffect, useState } from 'react'
import { fmt, fdate } from './lib/derive'
import Icono from './Icono'
import ImportButton from './ImportButton'
import ExportButton from './ExportButton'
import ImportIngresosButton from './ImportIngresosButton'
import { listarImportaciones } from './lib/importaciones'
import StockButton from './StockButton'
import DemandaPTButton from './DemandaPTButton'
import { obtenerDemandaPT } from './lib/demandaPT'
import { obtenerStockPT } from './lib/stockImporter'
import { fetchAll } from './lib/importer'

const fechaHora = s => new Date(s).toLocaleString('es-PE', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
const TIPO = { programacion: 'Programación OC y OI', ingresos: 'Ingresos reales' }

function TarjetaArchivo({ u, titulo, desc, boton, esEditor }) {
  return (
    <div className="arch-card">
      <div className="arch-ico"><Icono nombre="excel" tam={26} /></div>
      <div className="arch-info">
        <h3>{titulo}</h3>
        {desc && <div className="arch-desc">{desc}</div>}
        <div className="arch-arch">{u ? u.archivo : <span className="dim">Todavía no se ha subido</span>}</div>
        {u && <span className="arch-ok"><Icono nombre="check" tam={13} grosor={2.4} /> Actualizado</span>}
        {u && <div className="arch-fecha">Última actualización: {fechaHora(u.creado_en)}{u.filas != null ? ` · ${u.filas} filas` : ''}</div>}
        {esEditor && <div className="arch-btn">{boton}</div>}
      </div>
    </div>
  )
}

// Pestana "Archivos": los dos archivos que alimentan el seguimiento (Excel
// de OC programadas e ingresos reales a almacen), cuando se subio cada uno
// y el historial de importaciones. Los botones de importar viven aqui (antes
// estaban en la barra de Seguimiento OC).
export default function Archivos({ esEditor, espacio = 'ME', onImportado }) {
  const [hist, setHist] = useState(null)
  const [err, setErr] = useState(null)

  const cargar = () => listarImportaciones(20).then(setHist).catch(e => setErr(e.message))
  useEffect(() => { cargar() }, [])

  const ultimo = tipo => hist?.find(h => h.tipo === tipo)

  // Espacio Producto terminado: stock PT (P01+P02+P19) e ingresos PT, que
  // llegan desde los correos de Delphos (numero de ingreso 26P...).
  const [infoPT, setInfoPT] = useState(null)
  const cargarPT = async () => {
    const st = await obtenerStockPT().catch(() => null)
    const dem = await obtenerDemandaPT().catch(() => [])
    const ing = await fetchAll('ingresos_sistema', 'numero_analisis,fecha_ingreso', q => q.like('numero_analisis', '26P%')).catch(() => [])
    setInfoPT({
      stock: st,
      demanda: dem.length ? { n: dem.length, archivo: dem[0].archivo, fecha: dem.reduce((m, p) => (p.actualizado_en > m ? p.actualizado_en : m), '').slice(0, 10) } : null,
      ingresos: ing.length,
      ultimoIngreso: ing.reduce((m, r) => (r.fecha_ingreso && r.fecha_ingreso > m ? r.fecha_ingreso : m), ''),
    })
  }
  useEffect(() => { if (espacio === 'PT') cargarPT() }, [espacio])
  const despuesDeImportar = () => { cargar(); onImportado?.() }

  return (
    <div className="arch">
      <div className="arch-h">
        <Icono nombre="carpeta" tam={22} />
        <div>
          <h2>Centro de archivos</h2>
          <div className="sub">Gestión de archivos de programación e ingresos</div>
        </div>
      </div>
      {err && <div className="empty">No se pudo cargar el historial: {err}</div>}

      {/* Programacion de OC y OI: el mismo Excel trae material de empaque y
          producto terminado (la app los separa), asi que subirlo y
          descargarlo va en una seccion comun a los dos espacios. */}
      <h3 className="arch-sec">Programación de OC y OI · material de empaque y producto terminado</h3>
      <div className="arch-grid" style={{ marginBottom: 22 }}>
        <TarjetaArchivo u={ultimo('programacion')} esEditor={esEditor} titulo="Subir programación"
          desc="Tu Excel de OC y OI programadas, de material de empaque y de producto terminado. La app separa cada una en su espacio."
          boton={<ImportButton onDone={despuesDeImportar} />} />
        <div className="arch-card">
          <div className="arch-ico"><Icono nombre="excel" tam={26} /></div>
          <div className="arch-info">
            <h3>Descargar programación completa</h3>
            <div className="arch-desc">Todas las OC y OI, de material de empaque y de producto terminado, con el seguimiento al día y en el mismo formato de tu Excel.</div>
            <div className="arch-btn"><ExportButton /></div>
          </div>
        </div>
      </div>

      <h3 className="arch-sec">{espacio === 'PT' ? 'Solo de producto terminado' : 'Solo de material de empaque'}</h3>
      {espacio === 'PT' ? (
        <>
          <div className="arch-grid">
            <div className="arch-card">
              <div className="arch-ico"><Icono nombre="capas" tam={26} /></div>
              <div className="arch-info">
                <h3>Stock de producto terminado</h3>
                <div className="arch-arch">Reporte de stock del sistema · se toma P01 + P02 + P19</div>
                {infoPT?.stock ? <div className="arch-fecha">Reporte del {fdate(infoPT.stock.fecha)} · {infoPT.stock.mapa.size} productos</div> : <div className="dim">Todavía no se ha subido</div>}
                {esEditor && <div className="arch-btn"><StockButton onDone={() => { cargarPT(); onImportado?.() }} /></div>}
              </div>
            </div>
            <div className="arch-card">
              <div className="arch-ico"><Icono nombre="grafico" tam={26} /></div>
              <div className="arch-info">
                <h3>Plan de ventas (demanda)</h3>
                <div className="arch-arch">Tu Excel de cobertura · se lee la hoja DATOS (plan de ventas, lote y lead time)</div>
                {infoPT?.demanda ? <div className="arch-fecha">{infoPT.demanda.archivo} · {infoPT.demanda.n} productos · cargado el {fdate(infoPT.demanda.fecha)}</div> : <div className="dim">Todavía no se ha subido</div>}
                {esEditor && <div className="arch-btn"><DemandaPTButton onDone={() => cargarPT()} /></div>}
              </div>
            </div>
          </div>
          <div className="pct" style={{ margin: '8px 2px 18px', whiteSpace: 'normal' }}>
            Los ingresos de producto terminado no se suben: ABA los lee de los correos de Delphos a las 7 a. m. y a la 1:30 p. m.
          </div>
        </>
      ) : (
        <>
          <div className="arch-grid">
            <TarjetaArchivo u={ultimo('ingresos')} esEditor={esEditor} titulo="Ingresos reales a almacén"
              desc="Archivo de ingresos de material de empaque. ABA también los lee de los correos de Delphos a las 7 a. m. y a la 1:30 p. m.; súbelo para cuadrar."
              boton={<ImportIngresosButton onDone={despuesDeImportar} />} />
          </div>
          <div className="pct" style={{ margin: '8px 2px 18px', whiteSpace: 'normal' }}>
            La explosión de materiales y el stock del sistema se cargan desde la pestaña Explosión de materiales.
          </div>
        </>
      )}

      <div className="arch-hist">
        <h3><Icono nombre="historial" tam={18} /> Historial de importaciones</h3>
        {!hist ? <div className="dim">Cargando...</div> : hist.length === 0 ? <div className="dim">Sin importaciones todavía.</div> : (
          <div style={{ overflowX: 'auto' }}>
            <table className="expl-mini">
              <thead><tr><th>Archivo</th><th>Tipo</th><th>Fecha y hora</th><th className="num">Filas</th><th>Estado</th></tr></thead>
              <tbody>
                {hist.map((h, i) => (
                  <tr key={i} style={{ cursor: 'default' }}>
                    <td>{h.archivo}</td>
                    <td>{TIPO[h.tipo] || h.tipo}</td>
                    <td className="mono">{fechaHora(h.creado_en)}</td>
                    <td className="num">{h.filas ?? '-'}</td>
                    <td><span className="arch-ok"><Icono nombre="check" tam={13} grosor={2.4} /> Exitoso</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
