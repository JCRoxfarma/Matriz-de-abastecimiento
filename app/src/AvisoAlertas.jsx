import { useMemo } from 'react'
import { fmt, fdate } from './lib/derive'
import { criticosNuevos } from './lib/coberturaME'
import Icono from './Icono'

const n = (cant, uno, varios) => `${fmt(cant)} ${cant === 1 ? uno : varios}`

// Aviso que sale arriba en todas las pestañas de material de empaque.
export default function AvisoAlertas({ alertas, onVer }) {
  const { criticos, justos, ordenes, stockViejo, fechaStock, diasStock } = alertas
  const nuevos = useMemo(() => criticosNuevos(criticos).length, [criticos])
  if (!criticos.length && !justos.length && !ordenes.length && !stockViejo) return null
  return (
    <div className={`aviso-cob ${criticos.length ? '' : 'suave'}`} role="alert">
      <Icono nombre="alerta" tam={20} />
      <div className="aviso-cob-t">
        <b>
          {criticos.length
            ? `${n(criticos.length, 'material no cubre', 'materiales no cubren')} el próximo mes de fabricación`
            : 'Todos los materiales cubren el próximo mes de fabricación'}
          {nuevos > 0 && <span className="tag t-red">{n(nuevos, 'nuevo', 'nuevos')} desde tu última visita</span>}
        </b>
        <span>
          {[
            justos.length > 0 && `${n(justos.length, 'depende', 'dependen')} de una orden que llega ese mismo mes`,
            ordenes.length > 0 && `${n(ordenes.length, 'orden por reajustar', 'órdenes por reajustar')}`,
          ].filter(Boolean).join(' · ')}
        </span>
        {stockViejo && (
          <span className="aviso-cob-st">
            {fechaStock ? `El stock es del ${fdate(fechaStock)} (hace ${diasStock} días).` : 'No se sabe de qué fecha es el stock.'} Actualízalo para que las alertas sean exactas.
          </span>
        )}
      </div>
      <button className="btn act" onClick={onVer}>Ver alertas</button>
    </div>
  )
}
