import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { fmt, fdate } from './lib/derive'
import { cargarDatosExplosion, calcularFilas, calcularAlertas } from './lib/explosionDatos'
import AlertasCobertura from './AlertasCobertura'
import ExplosionButton from './ExplosionButton'
import StockButton from './StockButton'
import LeadTimeConfig from './LeadTimeConfig'
import { obtenerLeadTimes, TIPO_LABEL } from './lib/leadTime'
import Icono from './Icono'
import { exportarConsumos } from './lib/exportarConsumos'

const fechaHora = s => s ? new Date(s).toLocaleString('es-PE', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''
const mesLabel = s => s ? new Date(s + 'T00:00:00').toLocaleDateString('es-PE', { month: 'long', year: 'numeric' }) : ''

const CAT_TAG = { nuevo: 't-grn', aumento: 't-red', disminucion: 't-blu', sin_cambio: 't-gry', desaparecido: 't-gry' }
const CAT_LABEL = { nuevo: 'Nuevo', aumento: 'Aumentó', disminucion: 'Disminuyó', sin_cambio: 'Sin cambio', desaparecido: 'Ya no aparece' }

const ESTADO_TAG = { quiebre: 't-quiebre', no_llega: 't-red', oc_tarde: 't-red', pedir_ya: 't-red', pedir_pronto: 't-amb', sin_lead_time: 't-gry', con_tiempo: 't-grn', cubierto: 't-grn' }
const ESTADO_LABEL = { quiebre: 'Ruptura de stock', no_llega: 'No llega a tiempo', oc_tarde: 'OC llega tarde', pedir_ya: 'Pedir ya', pedir_pronto: 'Pedir pronto', sin_lead_time: 'Sin lead time', con_tiempo: 'Con tiempo', cubierto: 'Cubierto' }
const ESTADO_AYUDA = {
  quiebre: 'El stock + OC no alcanza y la fecha requerida ya pasó.',
  no_llega: 'Aún no se acaba, pero aunque se pida hoy no llega para la fecha requerida.',
  oc_tarde: 'La OC pendiente está programada después de que se acaba el stock.',
  pedir_ya: 'La fecha límite para emitir la OC vence en 7 días o menos.',
  pedir_pronto: 'La fecha límite para emitir la OC vence en los próximos 30 días.',
  sin_lead_time: 'Falta configurar el lead time de este tipo de material.',
  con_tiempo: 'Hay que comprar, pero la fecha límite está a más de 30 días.',
  cubierto: 'El stock + OC cubre la cobertura de su grupo.',
}

// Orden de urgencia para "Sugerencias de compra": primero lo que ya esta
// en ruptura o no llega, al final lo que ya esta cubierto.
const ESTADO_URGENCIA = { quiebre: 0, no_llega: 1, oc_tarde: 2, pedir_ya: 3, pedir_pronto: 4, sin_lead_time: 5, con_tiempo: 6, cubierto: 7 }
const ordenUrgencia = (a, b) => {
  const p = ESTADO_URGENCIA[a.estadoAbastecimiento] - ESTADO_URGENCIA[b.estadoAbastecimiento]
  if (p !== 0) return p
  const l = (a.fechaLimitePedido || '9999').localeCompare(b.fechaLimitePedido || '9999')
  if (l !== 0) return l
  return (a.fechaRequeridaIngreso || '9999').localeCompare(b.fechaRequeridaIngreso || '9999')
}

// Estados que exigen accion ya (tarjeta "Compras urgentes" y la opcion
// "Urgentes" del filtro de estado).
const URGENTES = ['quiebre', 'no_llega', 'oc_tarde', 'pedir_ya']

const PESTANAS = [
  { id: 'alertas', label: 'Alertas' },
  { id: 'resumen', label: 'Resumen' },
  { id: 'consumos', label: 'Comparar consumos' },
  { id: 'compras', label: 'Sugerencias de compra' },
  { id: 'leadtime', label: 'Lead time' },
]

const signo = n => n > 0 ? '+' : ''
const mesCorto = s => new Date(s + 'T00:00:00').toLocaleDateString('es-PE', { month: 'short', year: '2-digit' }).replace('.', '')
const rangoMeses = meses => meses.length === 0 ? '' : meses.length === 1 ? mesCorto(meses[0]) : `${mesCorto(meses[0])} – ${mesCorto(meses[meses.length - 1])}`

export default function Explosion({ esEditor, onAlertas }) {
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState(null)
  const [snaps, setSnaps] = useState({ actual: null, anterior: null })
  const [datos, setDatos] = useState(null)
  const [leadTimes, setLeadTimes] = useState(null)
  const [expandido, setExpandido] = useState(null)
  const [stockInfo, setStockInfo] = useState(null)
  const [pestana, setPestana] = useState('alertas')
  const [horizonte, setHorizonte] = useState({ comunes: [], nuevos: [], salieron: [] })

  const [qInput, setQInput] = useState('')
  const [q, setQ] = useState('')
  const [fGrupo, setFGrupo] = useState('')
  const [fCliente, setFCliente] = useState('')
  const [fMesFab, setFMesFab] = useState('')
  const [fEstado, setFEstado] = useState('')
  const [fCambio, setFCambio] = useState('')
  const [soloCambios, setSoloCambios] = useState(true)
  const [soloFaltante, setSoloFaltante] = useState(true)
  const [soloTardios, setSoloTardios] = useState(false)
  const scrollRef = useRef(null)
  const moverScroll = dir => scrollRef.current?.scrollBy({ left: dir * 360, behavior: 'smooth' })

  async function cargar() {
    setLoading(true)
    setErr(null)
    try {
      const r = await cargarDatosExplosion()
      setLeadTimes(r.leadTimes)
      setSnaps(r.snaps)
      setStockInfo(r.stockInfo)
      if (r.horizonte) setHorizonte(r.horizonte)
      setDatos(r.datos)
    } catch (e) {
      setErr(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { cargar() }, [])

  async function recargarLeadTimes() {
    setLeadTimes(await obtenerLeadTimes().catch(() => null))
  }

  // Se recalcula aparte de la carga para que, al cambiar un lead time, la
  // tabla se actualice al instante sin volver a leer toda la explosion.
  const filas = useMemo(() => datos
    ? calcularFilas(datos, leadTimes)
    : null, [datos, leadTimes])
  const alertas = useMemo(() => filas ? calcularAlertas(datos, filas) : null, [datos, filas])

  // El aviso de arriba (App) muestra lo mismo que esta pantalla.
  useEffect(() => { if (alertas) onAlertas?.(alertas) }, [alertas])

  // Igual que en Seguimiento OC: espera un momento sin escribir antes de
  // aplicar la busqueda, para que el cuadro de texto responda al instante.
  useEffect(() => {
    const t = setTimeout(() => setQ(qInput), 250)
    return () => clearTimeout(t)
  }, [qInput])

  const clientes = useMemo(() => filas ? [...new Set(filas.map(f => f.cliente).filter(Boolean))].sort() : [], [filas])
  const mesesFab = useMemo(() => filas ? [...new Set(filas.map(f => f.mesFabricacionProximo).filter(Boolean))].sort() : [], [filas])

  // Filtros comunes a las dos tablas (busqueda, grupo, cliente).
  const base = useMemo(() => {
    if (!filas) return []
    const qq = q.trim().toLowerCase()
    return filas.filter(f => {
      if (qq) {
        const busca = `${f.codigo} ${f.descripcion || ''} ${f.cliente || ''}`.toLowerCase()
        if (!busca.includes(qq)) return false
      }
      if (fGrupo && String(f.grupo) !== fGrupo) return false
      if (fCliente && f.cliente !== fCliente) return false
      return true
    })
  }, [filas, q, fGrupo, fCliente])

  const filasConsumos = useMemo(() => base.filter(f => {
    if (fCambio && f.categoria !== fCambio) return false
    if (soloCambios && f.categoria === 'sin_cambio') return false
    return true
  }), [base, fCambio, soloCambios])

  const filasCompras = useMemo(() => base.filter(f => {
    if (fMesFab && f.mesFabricacionProximo !== fMesFab) return false
    if (fEstado === 'urgente' ? !URGENTES.includes(f.estadoAbastecimiento) : fEstado && f.estadoAbastecimiento !== fEstado) return false
    if (soloFaltante && f.estadoAbastecimiento === 'cubierto') return false
    if (soloTardios && !f.pedidoTardio) return false
    return true
  }).sort(ordenUrgencia), [base, fMesFab, fEstado, soloFaltante, soloTardios])

  const kpis = useMemo(() => {
    if (!filas) return null
    const contarCat = cat => filas.filter(f => f.categoria === cat).length
    return {
      nuevo: contarCat('nuevo'),
      aumento: contarCat('aumento'),
      disminucion: contarCat('disminucion'),
      desaparecido: contarCat('desaparecido'),
      requierenCompra: filas.filter(f => f.compraSugerida > 0).length,
      quiebre: filas.filter(f => f.estadoAbastecimiento === 'quiebre').length,
      noLlega: filas.filter(f => f.estadoAbastecimiento === 'no_llega').length,
      ocTarde: filas.filter(f => f.estadoAbastecimiento === 'oc_tarde').length,
      pedirYa: filas.filter(f => f.estadoAbastecimiento === 'pedir_ya').length,
      pedirPronto: filas.filter(f => f.estadoAbastecimiento === 'pedir_pronto').length,
      sinLeadTime: filas.filter(f => f.estadoAbastecimiento === 'sin_lead_time').length,
      tardios: filas.filter(f => f.pedidoTardio).length,
    }
  }, [filas])

  // Listas cortas para el Resumen: lo mas importante de un vistazo.
  const resumen = useMemo(() => {
    if (!filas) return null
    const porVariacion = filas.filter(f => f.categoria === 'aumento' || f.categoria === 'nuevo')
      .sort((a, b) => b.variacionAbs - a.variacionAbs).slice(0, 8)
    const bajas = filas.filter(f => f.categoria === 'disminucion' || f.categoria === 'desaparecido')
      .sort((a, b) => a.variacionAbs - b.variacionAbs).slice(0, 8)
    const urgentes = filas.filter(f => URGENTES.includes(f.estadoAbastecimiento))
      .sort(ordenUrgencia).slice(0, 12)
    return { porVariacion, bajas, urgentes }
  }, [filas])

  function limpiar() {
    setQInput(''); setQ('')
    setFGrupo(''); setFCliente(''); setFMesFab(''); setFEstado(''); setFCambio('')
    setSoloCambios(false); setSoloFaltante(false); setSoloTardios(false)
  }

  // Desde el Resumen: abre la pestana indicada con un filtro ya puesto.
  function irA(destino, filtros = {}) {
    limpiar()
    if (destino === 'consumos') setSoloCambios(true)
    if (destino === 'compras') setSoloFaltante(!filtros.estado && !filtros.tardios)
    if (filtros.cambio) setFCambio(filtros.cambio)
    if (filtros.estado) setFEstado(filtros.estado)
    if (filtros.tardios) setSoloTardios(true)
    if (filtros.codigo) { setQInput(filtros.codigo); setQ(filtros.codigo) }
    setExpandido(filtros.codigo || null)
    setPestana(destino)
  }

  const filtrosComunes = (
    <>
      <input type="text" placeholder="Buscar por código, descripción o cliente" value={qInput} onChange={e => setQInput(e.target.value)} />
      <select value={fGrupo} onChange={e => setFGrupo(e.target.value)}>
        <option value="">Todos los grupos</option>
        {[1, 2, 3, 4].map(g => <option key={g} value={g}>Grupo {g}</option>)}
      </select>
      <select value={fCliente} onChange={e => setFCliente(e.target.value)}>
        <option value="">Todos los clientes</option>
        {clientes.map(c => <option key={c} value={c}>{c}</option>)}
      </select>
    </>
  )

  const detalleMeses = f => (
    <table className="expl-detalle">
      <thead>
        <tr><th>Mes</th><th className="num">Explosión anterior</th><th className="num">Nueva explosión</th><th className="num">Variación</th></tr>
      </thead>
      <tbody>
        {f.meses.map(m => (
          <tr key={m.mes}>
            <td>{fdate(m.mes)}</td>
            <td className="num">{m.comparable || m.anterior ? fmt(m.anterior) : <span className="dim">no estaba</span>}</td>
            <td className="num">{m.comparable || m.actual ? fmt(m.actual) : <span className="dim">ya no está</span>}</td>
            <td className="num">{m.comparable ? <>{signo(m.variacion)}{fmt(m.variacion)}</> : <span className="dim">{horizonte.nuevos.includes(m.mes) ? 'mes nuevo' : 'mes que salió'}</span>}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )

  return (
    <div>
      <section className="oc-card expl-head">
        <div className="oc-card-h">
          <h2><Icono nombre="capas" tam={22} /> Explosión de materiales</h2>
          <div className="oc-acc">
            <ExplosionButton rol="anterior" label="Corregir explosión anterior" className="btn-subtle" onDone={cargar} />
            <StockButton onDone={cargar} />
            <ExplosionButton rol="actual" label="Cargar explosión nueva" className="btn act" onDone={cargar} />
          </div>
        </div>
        {(snaps.actual || stockInfo) && (
          <div className="expl-fuentes">
            {snaps.actual && <div><span>Explosión actual</span><b>{snaps.actual.archivo}</b><em>{fechaHora(snaps.actual.creado_en)}</em></div>}
            {snaps.anterior && <div><span>Comparada contra</span><b>{snaps.anterior.archivo}</b><em>{fechaHora(snaps.anterior.creado_en)}</em></div>}
            {alertas?.fechaStock && (
              <div title="Se usa el stock más reciente entre el del sistema y el de la explosión, más lo que ingresó después.">
                <span>Stock usado</span>
                <b className={alertas.stockViejo ? 'viejo' : 'ok'}>{fdate(alertas.fechaStock)}</b>
                <em>{stockInfo?.fecha === alertas.fechaStock ? 'del sistema' : 'de la explosión'}, más ingresos posteriores</em>
              </div>
            )}
          </div>
        )}
      </section>

      {err && <div className="empty">No se pudo cargar la comparación: {err}</div>}
      {loading && <div className="empty">Cargando...</div>}

      {!loading && !err && !snaps.actual && (
        <div className="empty">Todavía no hay ninguna explosión cargada. Usa "Cargar explosión nueva" para subir la primera.</div>
      )}
      {!loading && !err && snaps.actual && !snaps.anterior && (
        <div className="empty">Ya tienes un snapshot cargado ({snaps.actual.archivo}). La próxima vez que uses "Cargar explosión nueva" vas a ver aquí qué cambió entre las dos.</div>
      )}

      {!loading && !err && filas && (
        <>
          <div className="expl-tabs">
            {PESTANAS.map(p => (
              <button key={p.id} className={`expl-tab ${pestana === p.id ? 'act' : ''}`} onClick={() => { setExpandido(null); setPestana(p.id) }}>
                {p.label}
                {p.id === 'alertas' && alertas.criticos.length > 0 && <span className="expl-tab-n">{alertas.criticos.length}</span>}
                {p.id === 'compras' && kpis.requierenCompra > 0 && <span className="expl-tab-n">{kpis.requierenCompra}</span>}
              </button>
            ))}
          </div>

          {pestana === 'alertas' && <AlertasCobertura alertas={alertas} onVer={codigo => irA('compras', { codigo })} />}

          {pestana === 'resumen' && (
            <>
              <div className="kpis2">
                <div className="kpi2 azul" title="Clic para ver las sugerencias de compra" onClick={() => irA('compras')}>
                  <Icono nombre="carrito" tam={24} />
                  <div className="lb">Requieren compra</div>
                  <div className="vl">{fmt(kpis.requierenCompra)}</div>
                  <div className="ft">
                    <button onClick={e => { e.stopPropagation(); irA('compras', { estado: 'pedir_ya' }) }}>{kpis.pedirYa} esta semana</button>
                    {' · '}<button onClick={e => { e.stopPropagation(); irA('compras', { estado: 'pedir_pronto' }) }}>{kpis.pedirPronto} en 30 días</button>
                  </div>
                </div>
                <div className="kpi2 rojo" title="Clic para ver todas las urgentes" onClick={() => irA('compras', { estado: 'urgente' })}>
                  <Icono nombre="alerta" tam={24} />
                  <div className="lb">Compras urgentes</div>
                  <div className="vl">{fmt(kpis.quiebre + kpis.noLlega + kpis.ocTarde + kpis.pedirYa)}</div>
                  <div className="ft">
                    <button onClick={e => { e.stopPropagation(); irA('compras', { estado: 'quiebre' }) }}>{kpis.quiebre} ruptura</button>
                    {' · '}<button onClick={e => { e.stopPropagation(); irA('compras', { estado: 'no_llega' }) }}>{kpis.noLlega} no llegan</button>
                    {' · '}<button onClick={e => { e.stopPropagation(); irA('compras', { estado: 'oc_tarde' }) }}>{kpis.ocTarde} OC tarde</button>
                  </div>
                </div>
                <div className="kpi2 ambar" title="Clic para ver los pedidos tardíos" onClick={() => irA('compras', { tardios: true })}>
                  <Icono nombre="reloj" tam={24} />
                  <div className="lb">Pedidos tardíos</div>
                  <div className="vl">{fmt(kpis.tardios)}</div>
                  <div className="ft">planeamiento pidió dentro del lead time</div>
                </div>
                <div className="kpi2 azul" title="Clic para comparar consumos" onClick={() => irA('consumos')}>
                  <Icono nombre="grafico" tam={24} />
                  <div className="lb">Cambios de consumo</div>
                  <div className="vl">{fmt(kpis.nuevo + kpis.aumento + kpis.disminucion + kpis.desaparecido)}</div>
                  <div className="ft">
                    <button onClick={e => { e.stopPropagation(); irA('consumos', { cambio: 'nuevo' }) }}>{kpis.nuevo} nuevos</button>
                    {' · '}<button onClick={e => { e.stopPropagation(); irA('consumos', { cambio: 'aumento' }) }}>{kpis.aumento} suben</button>
                    {' · '}<button onClick={e => { e.stopPropagation(); irA('consumos', { cambio: 'disminucion' }) }}>{kpis.disminucion} bajan</button>
                    {kpis.desaparecido > 0 && <>{' · '}<button onClick={e => { e.stopPropagation(); irA('consumos', { cambio: 'desaparecido' }) }}>{kpis.desaparecido} salen</button></>}
                  </div>
                </div>
              </div>

              {(!leadTimes || kpis.sinLeadTime > 0) && (
                <div className="lt-aviso" onClick={() => setPestana('leadtime')}>
                  {!leadTimes
                    ? 'Todavía no está configurado el lead time: falta crear sus tablas en Supabase. Ver la pestaña "Lead time".'
                    : `${kpis.sinLeadTime} materiales que requieren compra no tienen lead time. Complétalo en la pestaña "Lead time" para saber cuándo pedirlos.`}
                </div>
              )}

              <div className="expl-res" style={{ marginBottom: 12 }}>
                <div className="expl-card expl-card-full">
                  <h3>Compras urgentes</h3>
                  {resumen.urgentes.length === 0
                    ? <div className="dim">No hay materiales en ruptura, que no lleguen a tiempo, con OC tardía ni para pedir esta semana.</div>
                    : (
                      <table className="expl-mini">
                        <thead>
                          <tr><th>Código</th><th>Descripción</th><th className="num">Compra sugerida</th><th>Pedir antes de</th><th>Fecha requerida</th><th>Estado</th></tr>
                        </thead>
                        <tbody>
                          {resumen.urgentes.map(f => (
                            <tr key={f.codigo} onClick={() => irA('compras', { codigo: f.codigo })}>
                              <td className="mono">{f.codigo}</td>
                              <td><div className="dsc">{f.descripcion || ''}</div></td>
                              <td className="num">{f.compraSugerida > 0 ? fmt(f.compraSugerida) : <span className="dim">0</span>}</td>
                              <td className="mono">{f.fechaLimitePedido ? fdate(f.fechaLimitePedido) : <span className="dim">-</span>}</td>
                              <td className="mono">{f.fechaRequeridaIngreso ? fdate(f.fechaRequeridaIngreso) : <span className="dim">-</span>}</td>
                              <td><span className={`tag ${ESTADO_TAG[f.estadoAbastecimiento]}`} title={ESTADO_AYUDA[f.estadoAbastecimiento]}>{ESTADO_LABEL[f.estadoAbastecimiento]}</span></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                </div>
              </div>

              <div className="expl-res">
                <div className="expl-card">
                  <h3>Mayores aumentos de consumo</h3>
                  {resumen.porVariacion.length === 0
                    ? <div className="dim">Ningún material subió de consumo.</div>
                    : (
                      <table className="expl-mini">
                        <tbody>
                          {resumen.porVariacion.map(f => (
                            <tr key={f.codigo} onClick={() => irA('consumos', { codigo: f.codigo })}>
                              <td className="mono">{f.codigo}</td>
                              <td><div className="dsc">{f.descripcion || ''}</div></td>
                              <td className="num" style={{ color: 'var(--red)' }}>
                                {f.categoria === 'nuevo' ? <span className="tag t-grn">Nuevo</span> : <>+{fmt(f.variacionAbs)}</>}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                </div>

                <div className="expl-card">
                  <h3>Mayores disminuciones de consumo</h3>
                  {resumen.bajas.length === 0
                    ? <div className="dim">Ningún material bajó de consumo.</div>
                    : (
                      <table className="expl-mini">
                        <tbody>
                          {resumen.bajas.map(f => (
                            <tr key={f.codigo} onClick={() => irA('consumos', { codigo: f.codigo })}>
                              <td className="mono">{f.codigo}</td>
                              <td><div className="dsc">{f.descripcion || ''}</div></td>
                              <td className="num" style={{ color: 'var(--blu)' }}>
                                {f.categoria === 'desaparecido' ? <span className="tag t-gry">Ya no aparece</span> : fmt(f.variacionAbs)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                </div>
              </div>
              <div className="pct" style={{ margin: '10px 2px' }}>Haz clic en cualquier tarjeta o material para ver el detalle.</div>
            </>
          )}

          {pestana === 'consumos' && (
            <>
              <div className="oc-card expl-filtros">
                <div className="oc-filtros">
                  {filtrosComunes}
                  <select value={fCambio} onChange={e => setFCambio(e.target.value)}>
                    <option value="">Todos los cambios</option>
                    {Object.keys(CAT_LABEL).map(c => <option key={c} value={c}>{CAT_LABEL[c]}</option>)}
                  </select>
                </div>
                <div className="oc-conteo">
                  <span className="expl-conteo">
                    {fmt(filasConsumos.length)} materiales
                    <button className={`btn ${soloCambios ? 'act' : ''}`} onClick={() => setSoloCambios(v => !v)}>Solo con cambios</button>
                    <button className="btn" disabled={!filasConsumos.length}
                      onClick={() => exportarConsumos(filasConsumos, { horizonte, archivoActual: snaps.actual?.archivo, archivoAnterior: snaps.anterior?.archivo }).catch(e => alert('No se pudo descargar: ' + e.message))}>
                      <Icono nombre="excel" tam={16} /> Descargar Excel
                    </button>
                  </span>
                  <button className="btn-link" onClick={limpiar}>Limpiar filtros</button>
                </div>
              </div>

              <div className="pct" style={{ margin: '0 2px 10px' }}>
                Se compara el consumo en firme de <b style={{ fontWeight: 500 }}>{rangoMeses(horizonte.comunes)}</b>, los meses que están en las dos explosiones.
                {horizonte.nuevos.length > 0 && <> Los meses nuevos ({rangoMeses(horizonte.nuevos)}) se muestran aparte.</>}
                {horizonte.salieron.length > 0 && <> Ya no se cuentan los meses que salieron ({rangoMeses(horizonte.salieron)}).</>}
              </div>

              <div className="tw">
                <div className="scroll">
                  <table className="expl-tbl">
                    <thead>
                      <tr>
                        <th className="stk stk-a"></th>
                        <th className="stk stk-b">Código</th>
                        <th className="stk stk-c">Descripción</th>
                        <th>Grupo</th>
                        <th>Cliente</th>
                        <th className="num">Consumo anterior</th>
                        <th className="num">Consumo nuevo</th>
                        <th className="num">Variación</th>
                        <th className="num">Variación %</th>
                        <th>Cambio</th>
                        {horizonte.nuevos.length > 0 && <th className="num">Meses nuevos ({rangoMeses(horizonte.nuevos)})</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {filasConsumos.map(f => (
                        <Fragment key={f.codigo}>
                          <tr onClick={() => setExpandido(e => e === f.codigo ? null : f.codigo)}>
                            <td className="dim stk stk-a">{expandido === f.codigo ? '▾' : '▸'}</td>
                            <td className="mono stk stk-b">{f.codigo}</td>
                            <td className="stk stk-c"><div className="dsc">{f.descripcion || ''}</div></td>
                            <td>{f.grupo ?? ''}</td>
                            <td>
                              {f.revisarVersion
                                ? <span className="tag t-amb">Revisar versión</span>
                                : <div className="cli">{f.cliente || ''}</div>}
                            </td>
                            <td className="num">{fmt(f.consumoAnteriorTotal)}</td>
                            <td className="num">{fmt(f.consumoActualTotal)}</td>
                            <td className="num">{signo(f.variacionAbs)}{fmt(f.variacionAbs)}</td>
                            <td className="num">{f.variacionPct == null ? '' : `${signo(f.variacionPct)}${f.variacionPct}%`}</td>
                            <td>
                              <span className={`tag ${CAT_TAG[f.categoria]}`}>{CAT_LABEL[f.categoria]}</span>
                              {f.observacion?.includes('No es aumento real') && <span className="tag t-amb" style={{ marginLeft: 6 }} title={f.observacion}>Solo se movió de mes</span>}
                            </td>
                            {horizonte.nuevos.length > 0 && <td className="num">{f.consumoMesesNuevos > 0 ? fmt(f.consumoMesesNuevos) : <span className="dim">0</span>}</td>}
                          </tr>
                          {expandido === f.codigo && (
                            <tr>
                              <td></td>
                              <td colSpan={horizonte.nuevos.length > 0 ? 10 : 9}>
                                {f.observacion && <div className="pct" style={{ margin: '0 0 8px' }}>Observación: {f.observacion}</div>}
                                {detalleMeses(f)}
                                {f.revisarVersion && <div className="pct" style={{ marginTop: 8 }}>Clientes: {f.cliente}</div>}
                                {(f.version1 || f.version2 || f.version3) && (
                                  <div className="pct" style={{ marginTop: 8 }}>
                                    Versiones: {[f.version1, f.version2, f.version3].filter(Boolean).join(', ')}
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      ))}
                    </tbody>
                  </table>
                  {filasConsumos.length === 0 && <div className="empty">No hay materiales con estos filtros.</div>}
                </div>
              </div>
            </>
          )}

          {pestana === 'compras' && (
            <>
              <div className="oc-card expl-filtros">
                <div className="oc-filtros">
                {filtrosComunes}
                <select value={fMesFab} onChange={e => setFMesFab(e.target.value)}>
                  <option value="">Todos los meses de fabricación</option>
                  {mesesFab.map(m => <option key={m} value={m}>{mesLabel(m)}</option>)}
                </select>
                <select value={fEstado} onChange={e => setFEstado(e.target.value)}>
                  <option value="">Todos los estados</option>
                  <option value="urgente">Urgentes</option>
                  {Object.keys(ESTADO_LABEL).map(e => <option key={e} value={e}>{ESTADO_LABEL[e]}</option>)}
                </select>
                </div>
                <div className="oc-conteo">
                  <span className="expl-conteo">
                    {fmt(filasCompras.length)} materiales
                    <button className={`btn ${soloFaltante ? 'act' : ''}`} onClick={() => setSoloFaltante(v => !v)}>Ocultar cubiertos</button>
                    <button className={`btn ${soloTardios ? 'act' : ''}`} onClick={() => setSoloTardios(v => !v)}>Solo pedidos tardíos</button>
                  </span>
                  <button className="btn-link" onClick={limpiar}>Limpiar filtros</button>
                </div>
              </div>

              <div className="tw">
                <div className="expl-scrollbar">
                  <span className="dim" style={{ fontSize: '11.5px' }}>Mover la tabla:</span>
                  <button className="btn" onClick={() => moverScroll(-1)}>◂ Izquierda</button>
                  <button className="btn" onClick={() => moverScroll(1)}>Derecha ▸</button>
                </div>
                <div className="scroll" ref={scrollRef}>
                  <table className="expl-tbl">
                    <thead>
                      <tr>
                        <th className="stk stk-a"></th>
                        <th className="stk stk-b">Código</th>
                        <th className="stk stk-c">Descripción</th>
                        <th>Tipo · origen</th>
                        <th className="num">Stock</th>
                        <th className="num">OC pendiente</th>
                        <th className="num">Cobertura</th>
                        <th>Alcanza hasta</th>
                        <th className="num">Faltante</th>
                        <th className="num">Compra sugerida</th>
                        <th>Fecha requerida</th>
                        <th className="num">Lead time</th>
                        <th>Pedir antes de</th>
                        <th>Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filasCompras.map(f => (
                        <Fragment key={f.codigo}>
                          <tr onClick={() => setExpandido(e => e === f.codigo ? null : f.codigo)}>
                            <td className="dim stk stk-a">{expandido === f.codigo ? '▾' : '▸'}</td>
                            <td className="mono stk stk-b">{f.codigo}</td>
                            <td className="stk stk-c"><div className="dsc">{f.descripcion || ''}</div></td>
                            <td className="nw">
                              {TIPO_LABEL[f.tipo]}
                              <div className="pct" style={{ margin: '2px 0 0' }}>
                                <span className={`tag ${f.origen === 'Importado' ? 't-blu' : 't-gry'}`}>{f.origen}</span>
                              </div>
                            </td>
                            <td className="num">
                              {fmt(f.stockEfectivo)}
                              {f.ingresosPosterioresAlCorte > 0 && (
                                <div className="pct" style={{ margin: '2px 0 0' }}>incluye {fmt(f.ingresosPosterioresAlCorte)} ingresados después</div>
                              )}
                            </td>
                            <td className="num">
                              {fmt(f.ocPendiente)}
                              {f.ocEntregas.length === 1 && <div className="pct" style={{ margin: '2px 0 0' }}>OC {f.ocEntregas[0].oc}</div>}
                              {f.ocEntregas.length > 1 && <div className="pct" style={{ margin: '2px 0 0' }}>{f.ocEntregas.length} OC, ver detalle</div>}
                            </td>
                            <td className="num nw">
                              {f.coberturaTotal == null ? <span className="dim">sin consumo</span> : <>{f.coberturaTotal} m</>}
                              {f.coberturaTotal != null && f.ocPendiente > 0 && <div className="pct" style={{ margin: '2px 0 0' }}>{f.coberturaStock} m solo stock</div>}
                            </td>
                            <td className="nw">
                              {f.alcanzaHasta ? mesLabel(f.alcanzaHasta) : <span className="dim">-</span>}
                              {f.alcanzaTodoElHorizonte && f.alcanzaHasta && <div className="pct" style={{ margin: '2px 0 0' }}>todo el horizonte</div>}
                            </td>
                            <td className="num">{f.faltanteReal > 0 ? <b style={{ fontWeight: 500 }}>{fmt(f.faltanteReal)}</b> : <span className="dim">0</span>}</td>
                            <td className="num">
                              {f.compraSugerida > 0 ? <b style={{ fontWeight: 500 }}>{fmt(f.compraSugerida)}</b> : <span className="dim">0</span>}
                              {f.loteMinimoAplicado && <div className="pct" style={{ margin: '2px 0 0' }}>lote mínimo</div>}
                            </td>
                            <td className="mono">{f.fechaRequeridaIngreso ? fdate(f.fechaRequeridaIngreso) : <span className="dim">-</span>}</td>
                            <td className="num">{f.leadTime != null ? `${f.leadTime} d` : <span className="dim">-</span>}</td>
                            <td className="mono">
                              {f.fechaLimitePedido ? fdate(f.fechaLimitePedido) : <span className="dim">-</span>}
                              {f.fechaLimitePedido && f.faltanteReal > 0 && (
                                <div className="pct" style={{ margin: '2px 0 0' }}>
                                  {f.diasParaPedir < 0 ? `venció hace ${-f.diasParaPedir} d` : f.diasParaPedir === 0 ? 'hoy' : `en ${f.diasParaPedir} d`}
                                </div>
                              )}
                            </td>
                            <td>
                              <span className={`tag ${ESTADO_TAG[f.estadoAbastecimiento]}`} title={ESTADO_AYUDA[f.estadoAbastecimiento]}>{ESTADO_LABEL[f.estadoAbastecimiento]}</span>
                            </td>
                          </tr>
                          {expandido === f.codigo && (
                            <tr>
                              <td></td>
                              <td colSpan={14}>
                                <div className="pct" style={{ margin: '6px 0 4px', whiteSpace: 'normal' }}>{ESTADO_AYUDA[f.estadoAbastecimiento]}</div>
                                <div className="pct" style={{ margin: '0 0 8px', whiteSpace: 'normal' }}>
                                  Grupo: {f.grupo ?? '-'} (cubre {f.mesesCobertura ?? 'todo el horizonte'}{f.mesesCobertura ? ' meses' : ''} desde el mes siguiente)
                                  {' · '}Necesidad: {fmt(f.necesidadCobertura)}
                                  {' · '}Lead time: {f.leadTime != null ? `${f.leadTime} días (${f.leadTimeFuente === 'manual' ? 'propio del código' : `${TIPO_LABEL[f.tipo]}, ${f.origen}`})` : 'sin dato'}
                                  {' · '}Origen: {f.origen} ({f.origenFuente === 'manual' ? 'puesto a mano' : f.origenFuente === 'oc' ? 'según última compra' : 'sin compras, se asume'})
                                </div>
                                <div className="pct" style={{ margin: '0 0 8px', whiteSpace: 'normal' }}>
                                  Cliente: {f.cliente || '-'}
                                  {' · '}Mes de fabricación: {f.mesFabricacionProximo ? mesLabel(f.mesFabricacionProximo) : '-'}
                                  {' · '}Merma: {f.mermaPct}%
                                  {' · '}Anticipación de planeamiento: {f.diasAnticipacion != null ? `${f.diasAnticipacion} días` : '-'}{f.pedidoTardio ? ' (lo pidió tarde)' : ''}
                                </div>
                                {detalleMeses(f)}
                                {f.stockDiarioEntry && (
                                  <div className="pct" style={{ marginTop: 8 }}>
                                    Stock del sistema: E02 aprobados {fmt(f.stockDiarioEntry.e02)} · E01 cuarentena {fmt(f.stockDiarioEntry.e01)} · E24 externo {fmt(f.stockDiarioEntry.e24)}
                                  </div>
                                )}
                                {f.ocEntregas.length > 0 && (
                                  <div className="pct" style={{ marginTop: 8 }}>
                                    OC pendientes{f.ocLlegaTarde ? ' (llega después de que se acaba el stock)' : ''}: {f.ocEntregas.map(e =>
                                      `OC ${e.oc} — ${fmt(e.saldo)}${e.fecha ? ' — ' + fdate(e.fecha) : ''}`
                                    ).join(' · ')}
                                  </div>
                                )}
                                {(f.version1 || f.version2 || f.version3) && (
                                  <div className="pct" style={{ marginTop: 8 }}>
                                    Versiones: {[f.version1, f.version2, f.version3].filter(Boolean).join(', ')}
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      ))}
                    </tbody>
                  </table>
                  {filasCompras.length === 0 && <div className="empty">No hay materiales con estos filtros.</div>}
                </div>
              </div>
            </>
          )}

          {pestana === 'leadtime' && (
            <LeadTimeConfig filas={filas} leadTimes={leadTimes} esEditor={esEditor} onCambio={recargarLeadTimes} />
          )}
        </>
      )}
    </div>
  )
}
