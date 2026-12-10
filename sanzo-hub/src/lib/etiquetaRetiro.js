// Etiqueta para pegar en la bolsa de los que retiran en persona, en la térmica de bolsillo.
// Así, cuando vienen a buscarlo, se encuentra el paquete por el nombre y se ve qué lleva y si falta cobrar.
// Santino, 2026-12-03: "que diga persona, qué compró, fecha que lo compró o cualquier otra data relevante".
// Renzo, 2026-12-10: nombre, pedido, teléfono y qué lleva (en las chapitas, cuántas y todos los nombres),
// sin letra ni tamaño. La página tiene la misma medida que el rótulo de Fácil Uno: así la app de la impresora
// la imprime a la misma escala que los rótulos (más chica o más ancha la achicaba distinto y salía mal).

const PAGINA = { ancho: 245.69, alto: 454.64 } // rótulo de Fácil Uno (Correo Argentino, Paq.ar), en pt
const MARGEN = 14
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

/** Devuelve los bytes de un PDF con una etiqueta por compra, cada una del tamaño del rótulo de Fácil Uno. */
export async function pdfEtiquetasRetiro(compras) {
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

    add(nombreDe(g).toUpperCase(), 26, { sangria: '' })
    if (g.pedido?.numero) add(`Pedido ${g.pedido.numero}`, 18, { antes: 8 })
    if (g.celular) add(`Tel. ${g.celular}`, 18, { antes: 4 })
    textoPedido(g).forEach((l, i) => add(l, 18, { antes: i === 0 ? 22 : 10, linea: i === 0 }))
    if (g.lineas?.some((s) => s.status === 'Señado')) add('SEÑADO · COBRAR RESTO', 18, { antes: 18, invertido: true })

    const hoja = doc.addPage([PAGINA.ancho, PAGINA.alto])
    let y = PAGINA.alto - MARGEN
    for (const x of r) {
      y -= x.antes
      const h = x.tam * 1.2 + (x.invertido ? 8 : 0)
      if (x.linea) hoja.drawLine({ start: { x: 0, y: y + x.antes / 2 }, end: { x: PAGINA.ancho, y: y + x.antes / 2 }, thickness: 2, color: negro })
      if (x.invertido) hoja.drawRectangle({ x: MARGEN, y: y - h, width: UTIL, height: h, color: negro })
      hoja.drawText(x.texto, { x: MARGEN + (x.invertido ? 4 : 0), y: y - x.tam - (x.invertido ? 4 : 0), size: x.tam, font: negrita, color: x.invertido ? blanco : negro })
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
