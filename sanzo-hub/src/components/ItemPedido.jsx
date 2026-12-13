// Cómo se ve cada cosa que pidió un cliente, para entenderla de un vistazo:
// la chapita como en la vista de la web (foto con el grabado encima); el resto con su color y talle en etiquetas.
import { IconPhone } from './ui/Icons.jsx'
import ParchePedido from './ParchePedido.jsx'
import { SubirGrabado } from './GrabadoListo.jsx'
import { conLetraLightburn, letraLightburn } from '../lib/letrasLaser.js'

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

// Mismo dibujo que la vista de la web (sanzo-web/components/carrito/OfertaChapita.tsx → VistaChapita):
// la foto de la chapita sin fondo (public/chapitas, copiadas de la web) y el grabado encima, en la letra que eligió.
const RECORTES = {
  Huesito: { src: '/chapitas/huesito.webp', ancho: 750, alto: 566, z: { x: 0.505, y: 0.575, ancho: 0.62, alto: 0.34 } },
  Corazón: { src: '/chapitas/corazon.webp', ancho: 512, alto: 684, z: { x: 0.5, y: 0.56, ancho: 0.62, alto: 0.32 } },
  Circular: { src: '/chapitas/circular.webp', ancho: 481, alto: 716, z: { x: 0.5, y: 0.665, ancho: 0.68, alto: 0.4 } },
  Placa: { src: '/chapitas/placa.webp', ancho: 448, alto: 900, z: { x: 0.5, y: 0.58, ancho: 0.74, alto: 0.62 } },
}

// Letras de la web (sanzo-web/lib/fuentes.ts), por el nombre que aparece en el pedido ("Letra Máquina").
const LETRAS = {
  Moderna: { familia: "'Jost', sans-serif", peso: 400, mayus: true },
  Clásica: { familia: "'Playfair Display', serif", peso: 500 },
  Romana: { familia: "'Cinzel', serif", peso: 500, mayus: true },
  Firme: { familia: "'Bebas Neue', sans-serif", peso: 400, mayus: true },
  Redonda: { familia: "'Fredoka', sans-serif", peso: 500 },
  Máquina: { familia: "'Courier Prime', monospace", peso: 700 },
  Cursiva: { familia: "'Great Vibes', cursive", peso: 400 },
  Divertida: { familia: "'Pacifico', cursive", peso: 400 },
  'A mano': { familia: "'Caveat', cursive", peso: 600 },
}

/** `atras`: la parte de atrás (foto espejada); ahí el teléfono va grande y el texto chico arriba, como en la web. */
export function VistaChapita({ forma, nombre = '', tel = '', letra = 'Moderna', tam = 1, foto = false, alto = 130, maxAncho = 140, atras = false }) {
  const t = RECORTES[forma] || RECORTES.Circular
  const f = LETRAS[letra] || LETRAS.Moderna
  const { ancho: an, alto: al, z } = t
  // Tal cual lo escribió el cliente: mayúsculas y minúsculas como las tipeó.
  const n = nombre
  const hayTexto = !!(n || tel)
  const zAlto = (z.alto * al) / an
  const altoFoto = foto ? zAlto * (hayTexto ? 0.58 : 0.95) : 0
  const anchoFoto = foto ? Math.min(z.ancho * 0.85, altoFoto) : 0
  const altoTexto = foto ? zAlto * 0.4 : zAlto
  const tamNombre = Math.min(
    Math.min(altoTexto * (tel ? 0.42 : 0.55), z.ancho / (Math.max(n.length, 3) * 0.6)) * tam,
    altoTexto * (tel ? 0.6 : 0.9),
    z.ancho / (Math.max(n.length, 2) * 0.56),
  )
  const tamTel = Math.min(
    Math.min(altoTexto * (n ? 0.2 : 0.3), z.ancho / (Math.max(tel.length, 6) * 0.56)) * tam,
    altoTexto * (n ? 0.3 : 0.5),
    z.ancho / (Math.max(tel.length, 6) * 0.52),
  )
  const cqw = (x) => `${x * 100}cqw`
  let tamN = tamNombre
  let tamT = tamTel
  if (atras && !foto) {
    tamT = Math.min(zAlto * (n ? 0.3 : 0.42), z.ancho / (Math.max(tel.length, 6) * 0.5))
    tamN = Math.min(zAlto * (tel ? 0.2 : 0.4), z.ancho / (Math.max(n.length, 4) * 0.55))
  }
  return (
    <div className="vista-chapita" style={{ width: Math.min(maxAncho, (alto * an) / al), aspectRatio: `${an} / ${al}` }}>
      <img src={t.src} alt={`Chapita ${forma}${atras ? ' (atrás)' : ''}`} loading="lazy" style={atras ? { transform: 'scaleX(-1)' } : undefined} />
      <div
        className="vista-chapita-texto"
        style={{ left: `${z.x * 100}%`, top: `${z.y * 100}%`, width: cqw(z.ancho), gap: cqw(zAlto * 0.04) }}
      >
        {foto && (typeof foto === 'string' ? (
          // La imagen que mandó el cliente, en el círculo donde va grabada.
          <img className="vista-chapita-foto vista-chapita-foto-real" src={foto} alt="Imagen del cliente" style={{ width: cqw(anchoFoto) }} />
        ) : (
          <span className="vista-chapita-foto" style={{ width: cqw(anchoFoto), fontSize: cqw(anchoFoto * 0.16) }}>
            Su foto
          </span>
        ))}
        {n && (
          <span style={{ fontSize: cqw(tamN), fontFamily: f.familia, fontWeight: f.peso, letterSpacing: f.mayus ? '0.04em' : undefined }}>{n}</span>
        )}
        {tel && <span style={{ fontSize: cqw(tamT), letterSpacing: '0.04em', fontFamily: "'Jost', sans-serif" }}>{tel}</span>}
      </div>
    </div>
  )
}

/** Separa la opción de la chapita: "Huesito · Loki · Tel. 11… · Letra Máquina · Tamaño 145 %" (en combos, antes va el talle). */
function leerChapita(partes) {
  const r = { forma: '', nombre: '', tel: '', letra: '', tam: 1, foto: false, etiquetas: [], atrasTexto: '', atrasTel: '', atrasFoto: false }
  for (const x of partes) {
    if (FORMAS.includes(x)) r.forma = x
    // Parte de atrás (web, dic 2026): "Atrás: Si me perdí, llamá" / "Atrás: Tel. 11 2345 6789".
    else if (x.startsWith('Atrás: ')) {
      const v = x.slice(7)
      if (v.startsWith('Tel. ')) r.atrasTel = v.slice(5)
      else if (v === 'Con su foto' || v === 'Con tu imagen') {
        r.atrasFoto = true
        r.etiquetas.unshift(v === 'Con su foto' ? '📷 Atrás: nos manda la foto de su perro' : '🖼️ Atrás: nos manda su imagen')
      } else r.atrasTexto = v
    }
    else if (x.startsWith('Tel. ')) r.tel = x.slice(5)
    else if (x.startsWith('Letra ')) {
      r.letra = x.slice(6)
      r.etiquetas.push(`Letra ${letraLightburn(r.letra)}`)
    } else if (/^Tamaño \d+ %$/.test(x)) {
      // El tamaño ya no se cambia: no se muestra (Santino, 2026-12-13); se usa solo para dibujar la vista.
      r.tam = Number(x.match(/\d+/)[0]) / 100
    } else if (/^Con (su foto|tu imagen)$/.test(x)) {
      r.foto = true
      r.etiquetas.unshift(x === 'Con su foto' ? '📷 Nos manda la foto de su perro' : '🖼️ Nos manda su imagen')
    }
    else if (/^(Talle )?(XS|S|M|L|XL|XXL)$/.test(x)) r.etiquetas.unshift(x.startsWith('Talle') ? x : `Talle ${x}`)
    else if (!r.nombre) r.nombre = x
    else r.etiquetas.push(x)
  }
  // La letra de la marca (Moderna) no se escribe en el pedido: si graba nombre o teléfono, es esa.
  if (!r.letra && (r.nombre || r.tel || r.atrasTexto || r.atrasTel)) r.etiquetas.push(`Letra ${letraLightburn('Moderna')}`)
  return r
}

/** Cómo se llama esta pieza del pedido para el cartelito de "subir imagen lista para grabar" de cada una
 * (ej. "Chapita placa · BONARDA"): así no se mezcla cuál archivo va con cuál cuando el pedido trae varias. */
export function piezaDeItem({ nombre, opcion }) {
  const partes = String(opcion || '').split(' · ').map((x) => x.trim()).filter(Boolean)
  const esChapita = /chapita/i.test(nombre) || partes.some((x) => FORMAS.includes(x))
  if (esChapita && partes.some((x) => FORMAS.includes(x))) {
    const c = leerChapita(partes)
    return `Chapita ${c.forma.toLowerCase()}${c.nombre ? ` · ${c.nombre}` : ''}`
  }
  return nombre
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

/** Una cosa del pedido: { cant, nombre, opcion, personalizacion }. `pieza`/`grabados`/`onCambioGrabados` son
 * para el cartel de "subir imagen lista para grabar" de Ventas: si vienen, queda debajo de esta chapita en vez
 * de mezclado con el de las demás piezas del pedido. */
export default function ItemPedido({
  cant,
  nombre,
  opcion,
  personalizacion,
  vista,
  ubicacion,
  imagenes = [],
  pieza,
  grabados,
  quien,
  pedido,
  onCambioGrabados,
}) {
  const partes = String(opcion || '').split(' · ').map((x) => x.trim()).filter(Boolean)
  const esChapita = /chapita/i.test(nombre) || partes.some((x) => FORMAS.includes(x))
  const veces = Number(cant) > 1 ? <span className="item-cant">{cant}×</span> : null

  if (esChapita && partes.some((x) => FORMAS.includes(x))) {
    const c = leerChapita(partes)
    const esSolo = /chapita/i.test(nombre)
    // Igual que en Pedidos web: la imagen que subió para grabar (en combos, la de la chapita si viene por pieza).
    const imgs = c.foto || c.atrasFoto ? imagenes.filter((m) => m && m.url) : []
    // Adelante y atrás pueden traer cada una su imagen ("Chapita adelante" / "Chapita atrás").
    const imgAtras = c.atrasFoto ? imgs.find((m) => /atr[aá]s/i.test(m.pieza || ''))?.url || '' : ''
    const delante = imgs.filter((m) => !/atr[aá]s/i.test(m.pieza || ''))
    const imgChapita = c.foto ? (delante.find((m) => /chapita/i.test(m.pieza || '')) || delante[0])?.url || '' : ''
    const etiquetas = c.etiquetas.filter((t) => !((imgChapita && /^(📷|🖼️) Nos manda/.test(t)) || (imgAtras && /^(📷|🖼️) Atrás:/.test(t))))
    return (
      <div className="item-pedido item-chapita">
        {c.atrasTexto || c.atrasTel || c.atrasFoto ? (
          // Grabada de los dos lados: adelante y atrás, una al lado de la otra.
          <div className="chapita-caras">
            <figure>
              <VistaChapita forma={c.forma} nombre={c.nombre} tel={c.tel} letra={c.letra} tam={c.tam} foto={imgChapita || c.foto} alto={110} maxAncho={110} />
              <figcaption>Adelante</figcaption>
            </figure>
            <figure>
              <VistaChapita atras forma={c.forma} nombre={c.atrasTexto} tel={c.atrasTel} letra={c.letra} foto={imgAtras || c.atrasFoto} alto={110} maxAncho={110} />
              <figcaption>Atrás</figcaption>
            </figure>
          </div>
        ) : (
          <VistaChapita forma={c.forma} nombre={c.nombre} tel={c.tel} letra={c.letra} tam={c.tam} foto={imgChapita || c.foto} />
        )}
        <div style={{ minWidth: 0 }}>
          {c.atrasTexto || c.atrasTel || c.atrasFoto ? (
            // De los dos lados: qué va ADELANTE y qué va ATRÁS, bien separado (Santino, 2026-12-13).
            <>
              <div className="item-titulo">
                {veces}
                <span className="item-tipo">{esSolo ? '' : `${nombre} · `}chapita {c.forma.toLowerCase()}</span>
              </div>
              <div className="item-cara">
                <span className="item-cara-titulo">Adelante</span>
                <div>
                  {c.nombre ? <span className="item-grabado">{c.nombre}</span> : !c.tel && !c.foto && <span className="muted">Nada</span>}
                  {c.foto && !c.nombre && <span className="item-grabado">Foto</span>}
                  {c.tel && (
                    <div className="item-tel">
                      <IconPhone /> {c.tel}
                    </div>
                  )}
                </div>
              </div>
              <div className="item-cara atras">
                <span className="item-cara-titulo">Atrás</span>
                <div>
                  {c.atrasTexto && <div>{c.atrasTexto}</div>}
                  {c.atrasFoto && !c.atrasTexto && <div>Foto</div>}
                  {c.atrasTel && (
                    <div className="item-tel">
                      <IconPhone /> {c.atrasTel}
                    </div>
                  )}
                </div>
              </div>
            </>
          ) : (
            <>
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
            </>
          )}
          {(etiquetas.length > 0 || personalizacion) && (
            <div className="item-etiquetas">
              {etiquetas.map((t) => (
                <Etiqueta key={t} texto={t} />
              ))}
              {personalizacion && <Etiqueta texto={`Parche: ${conLetraLightburn(personalizacion)}`} />}
            </div>
          )}
          {imgs.map((m, j) => (
            <a key={j} href={m.url} target="_blank" rel="noreferrer" className="small item-imagen-cliente">
              <img src={m.url} alt="Imagen para grabar" />
              <span>Ver / descargar imagen para grabar{m.pieza ? ` (${m.pieza})` : ''}</span>
            </a>
          ))}
          {onCambioGrabados && (imgs.length > 0 || (grabados || []).length > 0) && (
            <SubirGrabado
              items={grabados}
              pieza={pieza}
              quien={quien}
              pedido={pedido}
              onAgregar={(nuevos) => onCambioGrabados([...(grabados || []), ...nuevos])}
              onQuitar={(g) => onCambioGrabados((grabados || []).filter((x) => x.url !== g.url))}
            />
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="item-pedido">
      <div style={{ minWidth: 0, flex: 1 }}>
        <div className="item-titulo">
          {veces}
          <span className="strong">{nombre}</span>
        </div>
        {partes.length > 0 && (
          <div className="item-etiquetas">
            {partes.map((t) => (
              <Etiqueta key={t} texto={conLetraLightburn(t)} />
            ))}
          </div>
        )}
        {personalizacion && <ParchePedido texto={personalizacion} vista={vista} ubicacion={ubicacion} />}
      </div>
    </div>
  )
}
