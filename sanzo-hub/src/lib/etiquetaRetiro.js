// Etiqueta para pegar en la bolsa de los que retiran en persona, en la térmica de bolsillo.
// Así, cuando vienen a buscarlo, se encuentra el paquete por el nombre y se ve qué lleva y si falta cobrar.
// Santino, 2026-12-03: "que diga persona, qué compró, fecha que lo compró o cualquier otra data relevante".
// Renzo, 2026-12-10: nombre, pedido, teléfono y qué lleva (en las chapitas, cuántas y todos los nombres),
// sin letra ni tamaño. La página tiene el mismo ancho que el rótulo de Fácil Uno: así la app de la impresora
// la imprime a la misma escala que los rótulos (más angosta salía mal). El alto es justo lo que ocupa el texto,
// para no gastar rollo en blanco.

const PAGINA = { ancho: 245.69 } // ancho del rótulo de Fácil Uno (Correo Argentino, Paq.ar), en pt
const MARGEN = 8
const UTIL = PAGINA.ancho - 2 * MARGEN

const FORMA_CHAPITA = /^(huesito|hueso|coraz[oó]n|circular|placa)$/i
const esChapita = (it) => /chapita/i.test(it.nombre || '')
const sinDatosDeGrabado = (x) => x && !/^tel\.?\s/i.test(x) && !/^letra\s/i.test(x) && !/^tamaño\s/i.test(x)
const partes = (it) =>
  [it.opcion, it.personalizacion && `Personalizado: ${it.personalizacion}`]
    .flatMap((x) => String(x || '').split(' · '))
    .map((x) => x.trim())
    .filter(sinDatosDeGrabado)

/**
 * Qué lleva, una línea por producto. Las chapitas van juntas, con todos los nombres grabados
 * ("3 × Chapita personalizada: KIRA, LEÓN, FRIDA"); el resto, con su opción ("1 × Kit Completo · Talle M").
 * No van el teléfono grabado, la letra, el tamaño de letra ni la forma de la chapita.
 */
export function textoPedido(g) {
  const chapitas = new Map() // nombre del producto → { cant, nombres }
  const otros = new Map() // texto → cant
  for (const it of g.items || []) {
    const cant = Number(it.cant) || 1
    if (esChapita(it)) {
      const c = chapitas.get(it.nombre) || { cant: 0, nombres: [] }
      c.cant += cant
      const grabado = partes(it).filter((x) => !FORMA_CHAPITA.test(x)).join(' ')
      if (grabado) for (let i = 0; i < cant; i++) c.nombres.push(grabado)
      chapitas.set(it.nombre, c)
    } else {
      const texto = [it.nombre, ...partes(it)].join(' · ')
      otros.set(texto, (otros.get(texto) || 0) + cant)
    }
  }
  return [
    ...[...chapitas].map(([nombre, c]) => {
      const n = c.cant > 1 ? nombre.replace(/\bChapita\b/, 'Chapitas').replace(/\bpersonalizada\b/, 'personalizadas') : nombre
      return `${c.cant} × ${n}${c.nombres.length ? `: ${c.nombres.join(', ')}` : ''}`
    }),
    ...[...otros].map(([texto, cant]) => `${cant} × ${texto}`),
  ]
}

const nombreDe = (g) => g.nombre || (g.handle ? `@${g.handle}` : 'Sin nombre')

/**
 * Devuelve los bytes de un PDF con una etiqueta por compra, cada una del ancho del rótulo de Fácil Uno.
 * Con `envio`: la etiqueta "Qué lleva" que sale aparte, después de cada rótulo de envío (opción A, Santino
 * 2026-12-12): nombre, pedido y qué lleva, sin cobro ni teléfono (el rótulo ya lo tiene).
 */
export async function pdfEtiquetasRetiro(compras, { envio = false } = {}) {
  const lib = await import('pdf-lib')
  const doc = await lib.PDFDocument.create()
  const negrita = await doc.embedFont(lib.StandardFonts.HelveticaBold)
  const negro = lib.rgb(0, 0, 0)
  const blanco = lib.rgb(1, 1, 1)
  // La fuente estándar no tiene emojis ni algunos símbolos: se sacan para que no falle.
  const limpio = (t) => [...String(t || '')].filter((c) => { try { negrita.encodeText(c); return true } catch { return false } }).join('').trim()

  for (const g of compras) {
    // Renglones: { texto, tam, espacio antes, línea arriba, invertido (blanco sobre negro) }
    const r = []
    const add = (texto, tam, extra = {}) => {
      const max = extra.invertido ? UTIL - 8 : UTIL
      partir(limpio(texto), (t) => negrita.widthOfTextAtSize(t, tam) <= max, extra.sangria ?? '   ').forEach((t, i) =>
        r.push({ texto: t, tam, antes: i === 0 ? extra.antes || 0 : 0, linea: i === 0 && extra.linea, invertido: extra.invertido }),
      )
    }

    // Renzo, 2026-12-10: letra más chica, etiqueta mucho más corta (mismo ancho).
    add(nombreDe(g).toUpperCase(), 15, { sangria: '' })
    const datos = [g.pedido?.numero && `Pedido ${g.pedido.numero}`, !envio && g.celular && `Tel. ${g.celular}`].filter(Boolean).join(' · ')
    if (datos) add(datos, 10, { antes: 2 })
    // Cómo pagó (Transferencia, Efectivo, Mercado Pago…): Renzo, 2026-12-10.
    if (g.pago && !envio) add(`Pagó con ${g.pago}`, 10, { antes: 1 })
    if (envio) add('QUÉ LLEVA', 10, { antes: 8, linea: true })
    textoPedido(g).forEach((l, i) => add(l, 10, { antes: envio ? 2 : i === 0 ? 8 : 2, linea: !envio && i === 0 }))
    if (!envio && g.lineas?.some((s) => s.status === 'Señado')) add('SEÑADO · COBRAR RESTO', 10, { antes: 5, invertido: true })

    const altoDe = (x) => x.tam * 1.2 + (x.invertido ? 4 : 0)
    const alto = MARGEN + r.reduce((a, x) => a + x.antes + altoDe(x), 0) + MARGEN
    const hoja = doc.addPage([PAGINA.ancho, alto])
    let y = alto - MARGEN
    for (const x of r) {
      y -= x.antes
      const h = altoDe(x)
      if (x.linea) hoja.drawLine({ start: { x: 0, y: y + x.antes / 2 }, end: { x: PAGINA.ancho, y: y + x.antes / 2 }, thickness: 1.2, color: negro })
      if (x.invertido) hoja.drawRectangle({ x: MARGEN, y: y - h, width: UTIL, height: h, color: negro })
      hoja.drawText(x.texto, { x: MARGEN + (x.invertido ? 4 : 0), y: y - x.tam - (x.invertido ? 1 : 0), size: x.tam, font: negrita, color: x.invertido ? blanco : negro })
      y -= h
    }
  }
  return doc.save()
}

// Parte el texto en renglones que entran en el ancho; los que siguen van con sangría.
// Si una palabra sola no entra (un nombre muy largo), se corta entre letras.
function partir(texto, entra, sangria) {
  const palabras = texto.split(/\s+/).filter(Boolean)
  const out = []
  let actual = ''
  for (const p of palabras) {
    const prueba = actual ? `${actual} ${p}` : p
    if (entra(prueba)) {
      actual = prueba
      continue
    }
    if (actual) out.push(actual)
    actual = `${out.length ? sangria : ''}${p}`
    while (!entra(actual) && actual.length > 1) {
      let corte = actual.length - 1
      while (corte > 1 && !entra(actual.slice(0, corte))) corte--
      out.push(actual.slice(0, corte))
      actual = sangria + actual.slice(corte)
    }
  }
  if (actual) out.push(actual)
  return out
}
