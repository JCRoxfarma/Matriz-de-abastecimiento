import { useState } from 'react'
import { fmt, fdate } from './lib/derive'
import { ACCION_LABEL, ACCION_TAG } from './lib/coberturaME'
import Icono from './Icono'

const mes = s => new Date(s + 'T00:00:00').toLocaleDateString('es-PE', { month: 'long', year: 'numeric' })
const LIMITE = 10

// Lo que hay que hacer con un material, en frases cortas.
function pasos(f) {
  const out = f.ajustes.filter(a => ['reclamar', 'adelantar', 'pedir_fecha'].includes(a.accion)).slice(0, 2)
    .map(a => `${ACCION_LABEL[a.accion]} ${a.origen === 'Importado' ? 'OI' : 'OC'} ${a.oc} (${fmt(a.saldo)}${a.fecha ? `, ${a.vencida ? 'vencida desde' : 'llega'} ${fdate(a.fecha)}` : ''})`)
  if (f.compraSugerida > 0) {
    const plazo = f.diasParaPedir == null ? '' : f.diasParaPedir <= 0 ? ' hoy, el plazo ya venció' : ` antes del ${fdate(f.fechaLimitePedido)}`
    out.push(`Comprar ${fmt(f.compraSugerida)}${plazo}`)
  }
  return out.length ? out : ['Hacer seguimiento a sus órdenes']
}

function Cobertura({ f }) {
  const objetivo = f.mesesCobertura || 2
  const pct = v => `${Math.min(100, ((v || 0) / objetivo) * 100)}%`
  return (
    <div className="cob" title={`Solo stock: ${f.coberturaStock} meses. Con órdenes pendientes: ${f.coberturaTotal} meses. Objetivo del grupo: ${objetivo} meses.`}>
      <div className="cob-b"><i className="oc" style={{ width: pct(f.coberturaTotal) }} /><i className="st" style={{ width: pct(f.coberturaStock) }} /></div>
      <span>{f.coberturaStock} m{f.ocPendiente > 0 && ` · con órdenes ${f.coberturaTotal} m`}</span>
    </div>
  )
}

function Bloque({ titulo, ayuda, tono, total, children }) {
  const [todo, setTodo] = useState(false)
  return (
    <section className={`expl-card alr ${tono}`}>
      <h3>{titulo} <span className="alr-n">{fmt(total)}</span></h3>
      <div className="pct alr-ay">{ayuda}</div>
      {total === 0 ? <div className="dim">Nada por ahora.</div> : children(todo ? Infinity : LIMITE)}
      {total > LIMITE && <button className="btn-link" onClick={() => setTodo(v => !v)}>{todo ? 'Ver menos' : `Ver los ${fmt(total)}`}</button>}
    </section>
  )
}

const TablaMateriales = ({ filas, onVer }) => (
  <table className="expl-mini alr-t">
    <thead><tr><th>Código</th><th>Material</th><th>Cobertura</th><th>Se queda corto en</th><th className="num">Le falta</th><th>Qué hacer</th></tr></thead>
    <tbody>
      {filas.map(f => (
        <tr key={f.codigo} onClick={() => onVer(f.codigo)}>
          <td className="mono">{f.codigo}</td>
          <td><div className="dsc">{f.descripcion || ''}</div></td>
          <td><Cobertura f={f} /></td>
          <td className="nw">{mes(f.mesCorto)}</td>
          <td className="num">{fmt(f.faltaEnMes)}</td>
          <td className="alr-h">{pasos(f).map(p => <div key={p}>{p}</div>)}</td>
        </tr>
      ))}
    </tbody>
  </table>
)

export default function AlertasCobertura({ alertas, onVer }) {
  const { criticos, justos, bajos, ordenes, stockViejo, fechaStock, diasStock } = alertas
  return (
    <div className="alr-l">
      {stockViejo && (
        <div className="lt-aviso alr-st">
          <Icono nombre="reloj" tam={16} /> {fechaStock ? `El stock es del ${fdate(fechaStock)}, hace ${diasStock} días.` : 'No se sabe de qué fecha es el stock.'} Ya se suman los ingresos posteriores, pero no lo consumido desde entonces. Usa Actualizar stock para que las alertas sean exactas.
        </div>
      )}
      <Bloque tono="rojo" titulo="No cubren el próximo mes" total={criticos.length}
        ayuda="Ni el stock ni las órdenes que llegan ese mes alcanzan para fabricar.">
        {lim => <TablaMateriales filas={criticos.slice(0, lim)} onVer={onVer} />}
      </Bloque>
      <Bloque tono="ambar" titulo="Dependen de una orden que llega ese mismo mes" total={justos.length}
        ayuda="El próximo mes se cubre solo si el proveedor cumple su fecha. Confirma o adelanta.">
        {lim => <TablaMateriales filas={justos.slice(0, lim)} onVer={onVer} />}
      </Bloque>
      <Bloque tono="ambar" titulo="Cobertura baja" total={bajos.length}
        ayuda="Cubren el próximo mes, pero se quedan cortos antes de su cobertura objetivo (2.5 meses en grupos 1 y 2, 2 meses en grupos 3 y 4).">
        {lim => <TablaMateriales filas={bajos.slice(0, lim)} onVer={onVer} />}
      </Bloque>
      <Bloque tono="azul" titulo="Órdenes por reajustar" total={ordenes.length}
        ayuda="Cada orden pendiente comparada con la fecha en que de verdad se necesita. Es una sugerencia: la fecha se cambia en Seguimiento OC u OI.">
        {lim => (
          <table className="expl-mini alr-t">
            <thead><tr><th>Acción</th><th>Orden</th><th>Material</th><th>Proveedor</th><th className="num">Cantidad</th><th>Llega</th><th>Se necesita</th><th>Motivo</th></tr></thead>
            <tbody>
              {ordenes.slice(0, lim).map(o => (
                <tr key={o.id} onClick={() => onVer(o.codigo)}>
                  <td><span className={`tag ${ACCION_TAG[o.accion]}`}>{ACCION_LABEL[o.accion]}</span></td>
                  <td className="mono nw">{o.origen === 'Importado' ? 'OI' : 'OC'} {o.oc}</td>
                  <td><div className="mono">{o.codigo}</div><div className="dsc">{o.descripcion || ''}</div></td>
                  <td><div className="prov">{o.proveedor || ''}</div></td>
                  <td className="num">{fmt(o.accion === 'reducir' ? o.cantidad : o.saldo)}</td>
                  <td className="mono nw">{o.fecha ? fdate(o.fecha) : 'sin fecha'}</td>
                  <td className="mono nw">{o.necesaria ? fdate(o.necesaria) : <span className="dim">no se necesita</span>}</td>
                  <td className="alr-h">{o.motivo}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Bloque>
    </div>
  )
}
