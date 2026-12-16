// Rótulos de Fácil Uno guardados en el Hub, en el bucket que ya existe para el Calendario
// (sanzo-content-media, ver supabase/migrations/003_content_media_storage.sql), así no hace falta otro SQL.
// rotulos/pendientes/ = subidos y sin imprimir; rotulos/impresos/ = ya impresos.
// El nombre lleva una parte al azar larga para que no se pueda adivinar el link.
import { supabase } from './supabase.js'
import { modoPrueba } from './modoPrueba.js'
import { textoDePagina, textosDePagina, esResumen, RE_SEGUIMIENTO, RE_FACIL } from './pdfTexto.js'

export const ROTULOS_BUCKET = 'sanzo-content-media'
export const PENDIENTES = 'rotulos/pendientes'
export const IMPRESOS = 'rotulos/impresos'
const bucket = () => supabase.storage.from(ROTULOS_BUCKET)
// En el modo prueba no se sube nada: los PDF quedan en la memoria de la pestaña para poder probar a imprimirlos.
const dePrueba = new Map()

/** Lista una carpeta, del más nuevo al más viejo: [{ path, nombre, subido }]. */
export async function listarRotulos(carpeta) {
  const { data, error } = await bucket().list(carpeta, { limit: 200, sortBy: { column: 'created_at', order: 'desc' } })
  if (error) throw error
  return (data || [])
    .filter((f) => f.name && f.name !== '.emptyFolderPlaceholder')
    .map((f) => ({
      path: `${carpeta}/${f.name}`,
      nombre: f.name.replace(/^\d+_[a-z0-9]+_/, '').replace(/\.pdf$/i, '').replace(/_+/g, ' ').trim(),
      subido: f.created_at,
    }))
}

/** `etiqueta`: de quién es (ej. "Lucía Fernández SZ-1042"); si no viene, queda el nombre del archivo. Devuelve el path. */
export async function subirRotulo(file, etiqueta) {
  if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) throw new Error(`${file.name} no es un PDF.`)
  const base = (etiqueta ? `${etiqueta}.pdf` : file.name).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const limpio = base.replace(/[^\w.-]+/g, '_').slice(-80)
  const azar = crypto.getRandomValues(new Uint32Array(3)).reduce((a, n) => a + n.toString(36), '')
  const path = `${PENDIENTES}/${Date.now()}_${azar}_${limpio}`
  if (modoPrueba) dePrueba.set(path, file)
  else {
    const { error } = await bucket().upload(path, file, { contentType: 'application/pdf', upsert: false })
    if (error) throw error
  }
  avisarCambio()
  return path
}

/** Para que la sección Rótulos se actualice cuando se sube uno desde un pedido. */
export const EVENTO_ROTULOS = 'sanzo-rotulos-cambio'
export function avisarCambio() {
  window.dispatchEvent(new Event(EVENTO_ROTULOS))
}

export async function bajarRotulo(path) {
  if (dePrueba.has(path)) return dePrueba.get(path)
  const { data, error } = await bucket().download(path)
  if (error) throw error
  return data
}

export const aImpresos = (path) => path.replace(`${PENDIENTES}/`, `${IMPRESOS}/`)

export async function marcarImpreso(path) {
  const { error } = await bucket().move(path, aImpresos(path))
  if (error) throw error
}

export async function borrarRotulos(paths) {
  if (!paths.length) return
  const { error } = await bucket().remove(paths)
  if (error) throw error
}

const normalizar = (t) => String(t || '').replace(/\u0000/g, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export const esCodigoCorreo = (c) => /^[A-Z]{2}\d{9}[A-Z]{2}$/.test(String(c || ''))

/**
 * Qué parte de las palabras del nombre (de más de 2 letras) aparecen en el texto del rótulo: 0 a 1.
 * También vale si aparecen pegadas o cortadas en pedazos (el PDF a veces parte las palabras).
 */
function parecido(nombre, texto) {
  const palabras = normalizar(nombre).split(/[^a-z0-9]+/).filter((w) => w.length > 2)
  if (!palabras.length) return 1
  const pegado = texto.replace(/[^a-z0-9]/g, '')
  return palabras.filter((w) => texto.includes(w) || pegado.includes(w)).length / palabras.length
}

const numeros = (t) => new Set(normalizar(t).match(/\d+/g) || [])
/**
 * ¿El rótulo va a la sucursal que eligió el cliente? Devuelve '' si sí (o si no se puede saber) y, si va a otra, cuál.
 * En el rótulo el destinatario sale así: DESTINATARIO, nombre, calle, "CP: 1234", sucursal, provincia.
 */
export async function otraSucursal(file, cliente = {}) {
  if (cliente.entrega !== 'sucursal' || !cliente.sucursalNombre) return ''
  try {
    const lib = await import('pdf-lib')
    const doc = await lib.PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true })
    for (const pagina of doc.getPages()) {
      const textos = textosDePagina(lib, doc, pagina).map((t) => t.trim()).filter(Boolean)
      const i = textos.findIndex((t) => /^DESTINATARIO$/i.test(t))
      const cp = textos.findIndex((t, n) => n > i && /^CP:/i.test(t))
      if (i < 0 || cp < 0 || !textos[cp + 1]) continue
      const [calle, sucursal] = [textos[cp - 1], textos[cp + 1]]
      const junto = (t) => normalizar(t).replace(/[^a-z0-9]/g, '')
      if (junto(sucursal) === junto(cliente.sucursalNombre)) return ''
      // El nombre puede venir distinto: también vale la misma calle y altura.
      const altura = [...numeros(calle)].some((n) => numeros(String(cliente.sucursalDireccion).split(',')[0]).has(n))
      const palabras = normalizar(calle).split(/[^a-z]+/).filter((w) => w.length > 3)
      const misma = altura && palabras.some((w) => normalizar(cliente.sucursalDireccion).includes(w))
      return misma ? '' : `${sucursal} (${calle})`
    }
  } catch {
    // no se pudo leer: no se avisa nada
  }
  return ''
}

/**
 * Lee el código de seguimiento del PDF del rótulo de Fácil Uno: { codigo, facil, coincide }
 * (codigo = el de Correo Argentino; facil = el número de seguimiento de Fácil Uno).
 * Si el PDF trae varios rótulos, elige el del destinatario que más se parece a `nombre`.
 * `coincide` es false cuando el rótulo es de otra persona (ej. se subió el PDF equivocado):
 * en ese caso no se devuelve código, para no mandarle a un cliente el seguimiento de otro.
 *
 * Con `confiar` (la persona eligió a mano a qué pedido va el PDF), el código se lee aunque el nombre no
 * coincida (`coincide` dice igual si coincide): antes se descartaba y el pedido quedaba sin código, sin link y sin mail.
 */
export async function leerSeguimiento(file, nombre = '', { confiar = false } = {}) {
  try {
    const lib = await import('pdf-lib')
    const doc = await lib.PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true })
    const rotulos = []
    for (const pagina of doc.getPages()) {
      const textos = textosDePagina(lib, doc, pagina)
      const codigo = textos.map((t) => RE_SEGUIMIENTO.exec(t)?.[1]).find(Boolean)
      const facil = textos.map((t) => RE_FACIL.exec(t.trim())?.[1]).find(Boolean) || ''
      if (codigo) rotulos.push({ codigo, facil, nota: parecido(nombre, normalizar(textos.join(' '))) })
    }
    if (!rotulos.length) return { codigo: '', facil: '', coincide: true }
    const mejor = Math.max(...rotulos.map((r) => r.nota))
    // Un solo rótulo en el PDF y la persona dijo que es de este pedido: es ese.
    if (confiar && rotulos.length === 1) return { codigo: rotulos[0].codigo, facil: rotulos[0].facil, coincide: mejor >= 0.5 }
    if (mejor < 0.5) return { codigo: '', facil: '', coincide: false }
    const elegidos = rotulos.filter((r) => r.nota === mejor)
    const distintos = [...new Set(elegidos.map((r) => r.codigo))]
    if (distintos.length !== 1) return { codigo: '', facil: '', coincide: true }
    return { codigo: distintos[0], facil: elegidos[0].facil, coincide: true }
  } catch {
    return { codigo: '', facil: '', coincide: true }
  }
}

const palabrasDe = (t) => normalizar(t).split(/[^a-z0-9]+/).filter((w) => w.length > 2)

/** De quién es un rótulo, según su texto. Solo es `seguro` si no hay lugar a confundirlo con otro pedido. */
function deQuienEs(texto, compras) {
  const t = normalizar(texto)
  const sueltas = new Set(t.split(/[^a-z0-9]+/))
  const pegado = t.replace(/[^a-z]/g, '')
  const notas = compras.map((g) => {
    const nombre = palabrasDe(g.nombre)
    const halladas = nombre.filter((w) => sueltas.has(w)).length
    const cliente = g.pedido?.cliente || {}
    const cp = String(cliente.codigoPostal || '').replace(/\D/g, '')
    const calle = normalizar(cliente.calle).trim()
    return {
      g,
      palabras: nombre.length,
      halladas,
      completo: nombre.length > 0 && (halladas === nombre.length || (nombre.length > 1 && pegado.includes(nombre.join('')))),
      cp: cp.length >= 4 && new RegExp(`(^|\\D)${cp}(\\D|$)`).test(t),
      calle: calle.length > 4 && t.includes(calle),
    }
  })
  const porQue = (n) => ['Coincide el nombre', n.cp && 'el código postal', n.calle && 'la calle'].filter(Boolean).join(', ')
  const completos = notas.filter((n) => n.completo)
  if (completos.length === 1) {
    const n = completos[0]
    // Con una sola palabra de nombre ("Sofía") hace falta que además coincida la dirección.
    if (n.palabras > 1 || n.cp || n.calle) return { g: n.g, seguro: true, motivo: porQue(n) }
    return { g: n.g, seguro: false, motivo: `Puede ser de ${n.g.nombre}, pero solo coincide una palabra. Miralo y elegilo.` }
  }
  if (completos.length > 1) {
    const conDireccion = completos.filter((n) => n.cp || n.calle)
    if (conDireccion.length === 1) return { g: conDireccion[0].g, seguro: true, motivo: porQue(conDireccion[0]) }
    return { g: null, seguro: false, motivo: 'Hay más de un pedido con ese nombre. Miralo y elegilo.' }
  }
  const parecidos = notas.filter((n) => n.halladas > 0 && (n.cp || n.calle))
  if (parecidos.length === 1) return { g: parecidos[0].g, seguro: false, motivo: `Se parece a ${parecidos[0].g.nombre}, pero el nombre no coincide entero. Miralo y elegilo.` }
  return { g: null, seguro: false, motivo: 'No encontré de quién es. Miralo y elegilo.' }
}

/**
 * Lee varios PDF de Fácil Uno y dice de quién parece cada rótulo: [{ archivo, file, g, seguro, motivo }].
 * Si un PDF trae más de un rótulo, cada hoja sale por separado. No sube ni guarda nada.
 */
export async function detectarRotulos(files, compras) {
  const lib = await import('pdf-lib')
  const salida = []
  for (const file of files) {
    let hojas = []
    let doc
    try {
      doc = await lib.PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true })
      hojas = doc.getPageIndices().filter((i) => !esResumen(textoDePagina(lib, doc, doc.getPage(i))))
    } catch {
      salida.push({ archivo: file.name, file, g: null, seguro: false, motivo: 'No pude leer este PDF.' })
      continue
    }
    for (const [n, i] of (hojas.length ? hojas : doc.getPageIndices()).entries()) {
      let parte = file
      if (hojas.length > 1) {
        const uno = await lib.PDFDocument.create()
        const [p] = await uno.copyPages(doc, [i])
        uno.addPage(p)
        parte = new File([await uno.save()], file.name, { type: 'application/pdf' })
      }
      salida.push({ archivo: hojas.length > 1 ? `${file.name} (hoja ${n + 1})` : file.name, file: parte, ...deQuienEs(textosDePagina(lib, doc, doc.getPage(i)).join(' '), compras) })
    }
  }
  // Dos PDF que apuntan al mismo pedido: ninguno se da por seguro.
  for (const r of salida) {
    if (r.seguro && salida.filter((x) => x.g?.key === r.g.key).length > 1) {
      Object.assign(r, { seguro: false, motivo: `Hay otro PDF que también parece de ${r.g.nombre}. Miralos y elegí cuál va.` })
    }
  }
  return salida
}

/** Junta varios PDFs en uno solo (para imprimir todo de una), sin las hojas de resumen de Fácil Uno. */
export async function unirPdfs(blobs, despues = []) {
  const lib = await import('pdf-lib')
  const salida = await lib.PDFDocument.create()
  // `despues[i]`: hojas (PDF, bytes) que van justo después del rótulo i, como la etiqueta "Qué lleva".
  const extras = despues.length ? await lib.PDFDocument.load(await new Blob([despues[0]]).arrayBuffer()) : null
  for (const [n, b] of blobs.entries()) {
    const doc = await lib.PDFDocument.load(await b.arrayBuffer(), { ignoreEncryption: true })
    const todas = doc.getPageIndices()
    const sinResumen = todas.filter((i) => !esResumen(textoDePagina(lib, doc, doc.getPage(i))))
    // Si todo fuera "resumen" (no debería), se deja el PDF entero.
    const paginas = await salida.copyPages(doc, sinResumen.length ? sinResumen : todas)
    paginas.forEach((p) => salida.addPage(p))
    if (extras && n < extras.getPageCount()) {
      const [hoja] = await salida.copyPages(extras, [n])
      salida.addPage(hoja)
    }
  }
  return new Blob([await salida.save()], { type: 'application/pdf' })
}
