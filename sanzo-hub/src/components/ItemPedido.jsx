// Cómo se ve cada cosa que pidió un cliente, para entenderla de un vistazo:
// la chapita como en la vista de la web (foto con el grabado encima); el resto con su color y talle en etiquetas.
import { IconPhone } from './ui/Icons.jsx'
import ParchePedido from './ParchePedido.jsx'
import { SubirGrabado } from './GrabadoListo.jsx'
import { conLetraLightburn, esTelefono, leerLetra, letraLightburn } from '../lib/letrasLaser.js'
import QrChapita, { linkGrabarQr } from './QrChapita.jsx'
import { COMBOS } from '../data/combos.js'

export const FORMAS = ['Circular', 'Circular XXL', 'Huesito', 'Corazón', 'Placa']

// Cómo se llama cada pieza que acompaña a la chapita en un combo ("+ Collar talle M").
const NOMBRE_PIEZA = { collar: 'Collar', arnes: 'Arnés', correa: 'Correa', mono: 'Moño', bandana: 'Bandana', portabolsa: 'Porta bolsitas', gorra: 'Gorra', piluso: 'Piluso' }

/** Solo la pieza del combo que lleva talle (arnés o collar), con su talle: "Combo Paseo" + "Talle M" → ['Collar talle M'].
 * No se lista todo lo que trae el combo, solo los talles (Santino, 2026-12-14). */
function piezasCombo(nombre, talle) {
  if (!talle) return []
  const n = String(nombre || '').toLowerCase()
  const combo = COMBOS.find((c) => n.startsWith(c.nombre.toLowerCase().replace(/ \(.*\)$/, '')))
  if (!combo) return []
  const id = combo.incluye.find((x) => x === 'arnes') || combo.incluye.find((x) => x === 'collar')
  return id ? [`${NOMBRE_PIEZA[id]} ${talle.replace(/^Talle/, 'talle')}`] : []
}

/** "+ Collar talle M", una pieza por renglón. */
function MasPiezas({ piezas, mas = true }) {
  return (
    <div className="item-combo-mas">
      {piezas.map((t, i) => (
        <span key={i}>{mas ? '+ ' : ''}{t}</span>
      ))}
    </div>
  )
}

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
RECORTES['Circular XXL'] = RECORTES.Circular // la misma chapita, más grande

// Letras de la web (sanzo-web/lib/fuentes.ts), por el nombre que aparece en el pedido ("Letra Máquina").
export const LETRAS = {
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
export function VistaChapita({ forma, nombre = '', tel = '', letra = 'Moderna', tam = 1, foto = false, alto = 130, maxAncho = 140, atras = false, qr = '' }) {
  const t = RECORTES[forma] || RECORTES.Circular
  const f = LETRAS[letra] || LETRAS.Moderna
  const { ancho: an, alto: al, z } = t
  // Tal cual lo escribió el cliente: mayúsculas y minúsculas como las tipeó.
  const n = nombre
  // El teléfono va en Jost; si el segundo texto es otra cosa (otro nombre), en la letra elegida.
  const estilo = (jost) => (jost ? { fontFamily: "'Jost', sans-serif", letterSpacing: '0.04em' } : { fontFamily: f.familia, fontWeight: f.peso, letterSpacing: f.mayus ? '0.04em' : undefined })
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
        {qr && <img className="vista-chapita-foto vista-chapita-foto-real vista-chapita-qr" src={linkGrabarQr(qr, forma)} alt="QR" style={{ width: cqw(Math.min(z.ancho, zAlto) * 0.8) }} />}
        {foto && (typeof foto === 'string' ? (
          // La imagen que mandó el cliente, en el círculo donde va grabada.
          <img className="vista-chapita-foto vista-chapita-foto-real" src={foto} alt="Imagen del cliente" style={{ width: cqw(anchoFoto) }} />
        ) : (
          <span className="vista-chapita-foto" style={{ width: cqw(anchoFoto), fontSize: cqw(anchoFoto * 0.16) }}>
            Su foto
          </span>
        ))}
        {n && (
          <span style={{ fontSize: cqw(tamN), ...estilo(esTelefono(n)) }}>{n}</span>
        )}
        {tel && <span style={{ fontSize: cqw(tamT), ...estilo(/^[\d +-]+$/.test(tel)) }}>{tel}</span>}
      </div>
    </div>
  )
}

/** Separa la opción de la chapita: "Huesito · Loki · Tel. 11… · Letra Máquina · Tamaño 145 %" (en combos, antes va el talle). */
export function leerChapita(partes) {
  const r = { forma: '', nombre: '', tel: '', letra: '', letraAtras: '', tam: 1, foto: false, etiquetas: [], atrasTexto: '', atrasTel: '', atrasFoto: false, atrasQr: '' }
  for (const x of partes) {
    if (FORMAS.includes(x)) {
      r.forma = x
      // En el dibujo es igual a la circular: hay que avisar que va la grande.
      if (x === 'Circular XXL') r.etiquetas.unshift(x)
    }
    // Parte de atrás (web, dic 2026): "Atrás: Si me perdí, llamá" / "Atrás: Tel. 11 2345 6789".
    else if (x.startsWith('Atrás: ')) {
      const v = x.slice(7)
      if (/^QR [A-Z2-9]{7}$/.test(v)) r.atrasQr = v.slice(3)
      else if (v.startsWith('Tel. ')) r.atrasTel = v.slice(5)
      else if (v === 'Con su foto' || v === 'Con tu imagen') {
        r.atrasFoto = true
        r.etiquetas.unshift(v === 'Con su foto' ? '📷 Atrás: nos manda la foto de su perro' : '🖼️ Atrás: nos manda su imagen')
      } else r.atrasTexto = r.atrasTexto ? `${r.atrasTexto} / ${v}` : v
    }
    else if (x.startsWith('Tel. ')) r.tel = x.slice(5)
    else if (x.startsWith('Letra ')) {
      const l = leerLetra(x)
      r.letra = l.letra
      r.letraAtras = l.atras
      r.etiquetas.push(`Letra ${letraLightburn(l.letra)}${l.atras === l.letra ? '' : ` · Atrás ${letraLightburn(l.atras)}`}${l.telJost ? ' · Teléfono Jost' : ''}`)
    } else if (/^Tamaño \d+ %$/.test(x)) {
      // El tamaño ya no se cambia: no se muestra (Santino, 2026-12-13); se usa solo para dibujar la vista.
      r.tam = Number(x.match(/\d+/)[0]) / 100
    } else if (/^Con (su foto|tu imagen)$/.test(x)) {
      r.foto = true
      r.etiquetas.unshift(x === 'Con su foto' ? '📷 Nos manda la foto de su perro' : '🖼️ Nos manda su imagen')
    }
    else if (/^(Talle )?(XS|S|M|L|XL|XXL)$/.test(x)) r.etiquetas.unshift(x.startsWith('Talle') ? x : `Talle ${x}`)
    // Dos textos libres, por posición (cambio de la web, 2026-12-13): el segundo ya no viene marcado "Tel. ",
    // puede ser un nombre o un teléfono. El primero sin marcar es el nombre; el segundo, lo que iba de "tel".
    else if (!r.nombre) r.nombre = x
    else if (!r.tel) r.tel = x
    else r.etiquetas.push(x)
  }
  // La letra de la marca (Moderna) no se escribe en el pedido: si graba nombre o teléfono, es esa.
  if (!r.letra && (r.nombre || r.tel || r.atrasTexto || r.atrasTel)) r.etiquetas.push(`Letra ${letraLightburn('Moderna')}`)
  return r
}

/** Forma de la chapita de esta pieza ("Corazón", "Huesito"…) o '' si no es una chapita. */
export function formaDeItem({ opcion }) {
  return String(opcion || '').split(' · ').map((x) => x.trim()).find((x) => FORMAS.includes(x)) || ''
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

/** Una cara de la chapita: el dibujo (children) y al costado, grande, lo que hay que grabar. */
function Cara({ titulo, atras = false, texto, tel, foto, children }) {
  return (
    <div className={`item-cara ${atras ? 'atras' : ''}`} title={titulo}>
      <div className="item-cara-vista">{children}</div>
      <div className="item-cara-datos">
        {texto && <span className="item-grabado">{texto}</span>}
        {foto && <span className="item-cara-foto">+ imagen del cliente</span>}
        {tel && (
          <div className="item-tel">
            <IconPhone /> {tel}
          </div>
        )}
        {!texto && !tel && !foto && <span className="muted">Sin nada</span>}
      </div>
    </div>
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
  extra,
}) {
  const partes = String(opcion || '').split(' · ').map((x) => x.trim()).filter(Boolean)
  const esChapita = /chapita/i.test(nombre) || partes.some((x) => FORMAS.includes(x))
  const veces = Number(cant) > 1 ? <span className="item-cant">{cant}×</span> : null

  if (esChapita && partes.some((x) => FORMAS.includes(x))) {
    const c = leerChapita(partes)
    const esSolo = /chapita/i.test(nombre)
    const dosLados = !!(c.atrasTexto || c.atrasTel || c.atrasFoto || c.atrasQr)
    // Igual que en Pedidos web: la imagen que subió para grabar (en combos, la de la chapita si viene por pieza).
    const imgs = c.foto || c.atrasFoto ? imagenes.filter((m) => m && m.url) : []
    // Adelante y atrás pueden traer cada una su imagen ("Chapita adelante" / "Chapita atrás").
    const imgAtras = c.atrasFoto ? imgs.find((m) => /atr[aá]s/i.test(m.pieza || ''))?.url || '' : ''
    const delante = imgs.filter((m) => !/atr[aá]s/i.test(m.pieza || ''))
    const imgChapita = c.foto ? (delante.find((m) => /chapita/i.test(m.pieza || '')) || delante[0])?.url || '' : ''
    const letra = c.etiquetas.find((t) => /^Letra /.test(t))
    // En combos (Santino, 2026-12-14): arriba el combo, abajo la letra en su tipografía, la chapita y al final
    // "+ Collar talle M" con lo demás que trae el combo. El talle va con esa pieza, no suelto.
    const talleCombo = esSolo ? null : c.etiquetas.find((t) => /^Talle /.test(t))
    const otras = esSolo ? [] : piezasCombo(nombre, talleCombo)
    const talle = otras.length ? talleCombo : null
    const etiquetas = c.etiquetas.filter((t) => t !== letra && t !== talle && !((imgChapita && /^(📷|🖼️) Nos manda/.test(t)) || (imgAtras && /^(📷|🖼️) Atrás:/.test(t))))
    const fuente = LETRAS[c.letra] || LETRAS.Moderna
    return (
      <div className="item-pedido item-chapita">
        <div style={{ minWidth: 0 }}>
          {(veces || !esSolo) && (
            <div className="item-titulo">
              {veces}
              {!esSolo && <span className="item-combo">{nombre}</span>}
            </div>
          )}
          {/* La forma ya se ve en el dibujo: acá va la letra, que es lo que hay que elegir en el láser (Santino, 2026-12-13),
              escrita en esa misma letra para reconocerla de un vistazo. */}
          {letra && (
            <div className="item-letra" style={{ fontFamily: fuente.familia, fontWeight: fuente.peso }}>
              {letra}
            </div>
          )}
          {/* Cada cara: la chapita dibujada y al lado qué va grabado, tal cual lo escribió el cliente
              (mayúsculas y minúsculas sin tocar). Santino, 2026-12-13. */}
          <div className="chapita-caras">
            <Cara titulo="Adelante" texto={c.nombre} tel={c.tel} foto={c.foto}>
              <VistaChapita forma={c.forma} nombre={c.nombre} tel={c.tel} letra={c.letra} tam={c.tam} foto={imgChapita || c.foto} alto={150} maxAncho={140} />
            </Cara>
            {dosLados && (
              <Cara atras titulo="Atrás" texto={c.atrasQr ? 'QR con sus datos' : c.atrasTexto} tel={c.atrasTel} foto={c.atrasFoto}>
                <VistaChapita atras forma={c.forma} nombre={c.atrasTexto} tel={c.atrasTel} letra={c.letraAtras || undefined} foto={imgAtras || c.atrasFoto} qr={c.atrasQr} alto={150} maxAncho={140} />
              </Cara>
            )}
          </div>
          {c.atrasQr && <QrChapita codigo={c.atrasQr} forma={c.forma} />}
          {otras.length > 0 && <MasPiezas piezas={otras} />}
          {(etiquetas.length > 0 || personalizacion || extra) && (
            <div className="item-etiquetas">
              {extra && <Etiqueta texto="➕ Agregada al pedido" />}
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
          {onCambioGrabados && (imgs.length > 0 || (grabados || []).length > 0 || extra) && (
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

  // Combos sin chapita con un solo talle (Estilo, Aventura, Paseo): solo "Collar talle M" / "Arnés talle L".
  const talleSuelto = partes.find((x) => /^(Talle )?(XS|S|M|L|XL|XXL)$/.test(x))
  const piezas = talleSuelto ? piezasCombo(nombre, talleSuelto.startsWith('Talle') ? talleSuelto : `Talle ${talleSuelto}`) : []
  const resto = piezas.length ? partes.filter((x) => x !== talleSuelto) : partes
  const grabado = / con grabado$/.test(nombre || '')
  return (
    <div className="item-pedido">
      <div style={{ minWidth: 0, flex: 1 }}>
        <div className="item-titulo">
          {veces}
          <span className={piezas.length ? 'item-combo' : 'strong'}>{nombre}</span>
        </div>
        {piezas.length > 0 && <MasPiezas piezas={piezas} mas={false} />}
        {resto.length > 0 && (
          <div className="item-etiquetas">
            {resto.map((t) => (
              <Etiqueta key={t} texto={conLetraLightburn(t)} />
            ))}
          </div>
        )}
        {personalizacion && <ParchePedido texto={personalizacion} vista={vista} ubicacion={ubicacion} />}
        {/* Termos, mates, tablas… de Grabados: cómo lo armó el cliente y las imágenes que subió, una por una. */}
        {grabado &&
          imagenes.filter((m) => m && (m.url || m.pieza !== 'Así queda')).map((m, j) =>
            m.url ? (
              <a key={j} href={m.url} target="_blank" rel="noreferrer" className="small item-imagen-cliente">
                <img src={m.url} alt={m.pieza || 'Imagen para grabar'} />
                <span>{m.pieza === 'Así queda' ? 'Ver cómo queda' : `Ver / descargar ${m.pieza ? m.pieza.toLowerCase() : 'imagen para grabar'}`}</span>
              </a>
            ) : (
              <div key={j} className="small muted">Falta la {String(m.pieza || 'imagen').toLowerCase()}: la manda por WhatsApp</div>
            ),
          )}
        {grabado && onCambioGrabados && (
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
