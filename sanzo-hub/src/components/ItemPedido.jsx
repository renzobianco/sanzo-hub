// Cómo se ve cada cosa que pidió un cliente, para entenderla de un vistazo:
// la chapita con su forma dibujada y el nombre grande; el resto con su color y talle en etiquetas.
import { IconPhone } from './ui/Icons.jsx'

const FORMAS = ['Circular', 'Huesito', 'Corazón', 'Placa']

// Muestras de color de la web (sanzo-web/data/products.ts) y de los parches.
const COLORES = {
  beige: '#C9AE8B',
  océano: '#A8C3DB',
  oceano: '#A8C3DB',
  granate: '#7B2331',
  jade: '#8FBDB2',
  negro: '#2a2726',
  natural: '#ece4d6',
}

/** Silueta de la chapita: circular, huesito, corazón o placa. */
export function FormaChapita({ forma, size = 40 }) {
  const p = { fill: '#e7e1d8', stroke: '#9b8f82', strokeWidth: 1.6 }
  let shape
  if (forma === 'Huesito')
    shape = <path {...p} d="M9 13a5 5 0 1 1 6-6h10a5 5 0 1 1 6 6 5 5 0 1 1-6 6H15a5 5 0 1 1-6-6Z" transform="translate(0 7)" />
  else if (forma === 'Corazón') shape = <path {...p} d="M20 34S5 25 5 14.5A7.5 7.5 0 0 1 20 11a7.5 7.5 0 0 1 15 3.5C35 25 20 34 20 34Z" />
  else if (forma === 'Placa') shape = <rect {...p} x="9" y="5" width="22" height="30" rx="5" />
  else shape = <circle {...p} cx="20" cy="20" r="14" />
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className="forma-chapita">
      {shape}
      {forma !== 'Huesito' && <circle cx="20" cy={forma === 'Placa' ? 9 : forma === 'Corazón' ? 14 : 9} r="1.6" fill="#fff" stroke="#9b8f82" strokeWidth="1" />}
    </svg>
  )
}

/** Separa la opción de la chapita: "Huesito · Loki · Tel. 11… · Letra Máquina · Tamaño 145 %" (en combos, antes va el talle). */
function leerChapita(partes) {
  const r = { forma: '', nombre: '', tel: '', etiquetas: [] }
  for (const x of partes) {
    if (FORMAS.includes(x)) r.forma = x
    else if (x.startsWith('Tel. ')) r.tel = x.slice(5)
    else if (/^(Letra|Tamaño) /.test(x)) r.etiquetas.push(x)
    else if (/^Con (su foto|tu imagen)$/.test(x)) r.etiquetas.unshift(x === 'Con su foto' ? '📷 Con la foto de su perro' : '🖼️ Con su imagen')
    else if (/^(Talle )?(XS|S|M|L|XL|XXL)$/.test(x)) r.etiquetas.unshift(x.startsWith('Talle') ? x : `Talle ${x}`)
    else if (!r.nombre) r.nombre = x
    else r.etiquetas.push(x)
  }
  return r
}

function Etiqueta({ texto }) {
  const color = COLORES[String(texto).replace(/^Color /i, '').trim().toLowerCase()]
  return (
    <span className="etiqueta">
      {color && <span className="etiqueta-color" style={{ background: color }} />}
      {texto.replace(/^Color /i, '')}
    </span>
  )
}

/** Una cosa del pedido: { cant, nombre, opcion, personalizacion }. */
export default function ItemPedido({ cant, nombre, opcion, personalizacion }) {
  const partes = String(opcion || '').split(' · ').map((x) => x.trim()).filter(Boolean)
  const esChapita = /chapita/i.test(nombre) || partes.some((x) => FORMAS.includes(x))
  const veces = Number(cant) > 1 ? <span className="item-cant">{cant}×</span> : null

  if (esChapita && partes.some((x) => FORMAS.includes(x))) {
    const c = leerChapita(partes)
    const esSolo = /chapita/i.test(nombre)
    return (
      <div className="item-pedido">
        <FormaChapita forma={c.forma} />
        <div style={{ minWidth: 0 }}>
          <div className="item-titulo">
            {veces}
            {c.nombre ? <span className="item-grabado">{c.nombre}</span> : <span className="muted">Sin nombre</span>}
            <span className="item-tipo">
              {esSolo ? '' : `${nombre} · `}chapita {c.forma.toLowerCase()}
            </span>
          </div>
          {c.tel && (
            <div className="item-tel">
              <IconPhone /> {c.tel}
            </div>
          )}
          {(c.etiquetas.length > 0 || personalizacion) && (
            <div className="item-etiquetas">
              {c.etiquetas.map((t) => (
                <Etiqueta key={t} texto={t} />
              ))}
              {personalizacion && <Etiqueta texto={`Parche: ${personalizacion}`} />}
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="item-pedido">
      <div style={{ minWidth: 0 }}>
        <div className="item-titulo">
          {veces}
          <span className="strong">{nombre}</span>
        </div>
        {(partes.length > 0 || personalizacion) && (
          <div className="item-etiquetas">
            {partes.map((t) => (
              <Etiqueta key={t} texto={t} />
            ))}
            {personalizacion && <Etiqueta texto={`Personalizado: ${personalizacion}`} />}
          </div>
        )}
      </div>
    </div>
  )
}
