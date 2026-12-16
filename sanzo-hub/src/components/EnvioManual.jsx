import { useState } from 'react'
import { Field } from './ui/Primitives.jsx'
import { PROVINCIAS } from '../lib/correo.js'
import { linkWhatsapp } from '../lib/whatsapp.js'
import { MENSAJE_PEDIR_DATOS, esPorCorreo, faltanDatos } from '../lib/envioManual.js'
import { tarifa } from '../lib/rehacer.js'
import { fmtARS } from '../utils/format.js'

const OPCIONES = [
  ['', 'Sin definir'],
  ['domicilio', '🏠 Envío a domicilio'],
  ['sucursal', '📮 Sucursal del Correo'],
  ['retiro', '🤝 Retira en persona'],
]

/** Parte del formulario de venta: cómo lo recibe y, si va por Correo, los datos para el envío. */
export default function EnvioManual({ datos, nombre, celular, envio, onChange, onEnvio }) {
  const [copiado, setCopiado] = useState(false)
  const set = (k) => (e) => onChange({ ...datos, [k]: e.target.value })
  const faltan = faltanDatos({ ...datos, nombre, celular })
  const sugerido = esPorCorreo(datos) && datos.provincia ? tarifa(datos) : 0
  const wa = linkWhatsapp(celular, MENSAJE_PEDIR_DATOS)

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(MENSAJE_PEDIR_DATOS)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    } catch {
      window.prompt('Copialo de acá:', MENSAJE_PEDIR_DATOS)
    }
  }

  const texto = (k, label, extra = {}) => (
    <Field label={label}>
      <input className="input" value={datos[k] || ''} onChange={set(k)} {...extra} />
    </Field>
  )

  return (
    <>
      <Field label="¿Cómo lo recibe?" full>
        <select className="select" value={datos.entrega} onChange={set('entrega')}>
          {OPCIONES.map(([v, t]) => (
            <option key={v} value={v}>
              {t}
            </option>
          ))}
        </select>
      </Field>
      {esPorCorreo(datos) && (
        <>
          <div className="full row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-soft btn-sm" onClick={copiar}>
              {copiado ? 'Copiado ✓' : '📋 Copiar mensaje para pedir los datos'}
            </button>
            {wa && (
              <a className="btn btn-ghost btn-sm" href={wa} target="_blank" rel="noreferrer">
                Abrir WhatsApp con el mensaje
              </a>
            )}
          </div>
          {texto('dni', 'DNI', { inputMode: 'numeric' })}
          {texto('email', 'Email', { type: 'email' })}
          {texto('calle', 'Calle')}
          {texto('altura', 'Número', { inputMode: 'numeric' })}
          {texto('pisoDepto', 'Piso y depto (opcional)')}
          {texto('codigoPostal', 'Código postal')}
          {texto('localidad', 'Localidad')}
          <Field label="Provincia">
            <select className="select" value={datos.provincia} onChange={set('provincia')}>
              <option value="">Elegí</option>
              {PROVINCIAS.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </Field>
          {datos.entrega === 'sucursal' && (
            <>
              {texto('sucursalNombre', 'Sucursal', { placeholder: 'Nombre de la sucursal' })}
              {texto('sucursalDireccion', 'Dirección de la sucursal (opcional)')}
            </>
          )}
          <div className="full small">
            {faltan.length ? <span className="muted">Falta para poder cargar el envío: {faltan.join(', ')}. Podés guardar igual y completarlo después.</span> : <span className="pos">✓ Datos completos: aparece en Ventas para cargarlo en Fácil Uno.</span>}
            {sugerido > 0 && Number(envio) !== sugerido && (
              <button type="button" className="btn btn-ghost btn-sm" style={{ marginLeft: 8 }} onClick={() => onEnvio(sugerido)}>
                Cobrar envío {fmtARS(sugerido)}
              </button>
            )}
          </div>
        </>
      )}
    </>
  )
}
