// Busca la respuesta a partir de lo que escribió el cliente, pegado tal cual: no hace falta acertar las palabras.
const plano = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const VACIAS = new Set('hola holaa buenas buenos buen dia dias tardes noches como estas estan esta este esto eso que cual para por con sin los las una uno unos del mis sus les nos muy mas pero porque quiero queria quisiera saber tengo tiene tienen hay son ser seria puede pueden puedo podria podrian favor porfa sanzo perro perra perrito perrita mia mio algo bien asi ahi aca hice pedido'.split(' '))
// "envíos", "envían", "enviar" → "envi": compara por el comienzo de la palabra.
const raiz = (w) => (w.length > 5 ? w.slice(0, Math.max(4, w.length - 3)) : w.replace(/s$/, ''))
const palabras = (t) => plano(t).split(/[^a-z0-9ñ]+/).filter(Boolean)
const igual = (a, b) => a === b || (a.length >= 4 && b.length >= 4 && (a.startsWith(b) || b.startsWith(a)))

export function buscarRespuestas(lista, consulta) {
  const todas = [...new Set(palabras(consulta))]
  const utiles = todas.filter((w) => w.length > 2 && !VACIAS.has(w))
  const q = (utiles.length ? utiles : todas).map(raiz)
  if (!q.length) return lista
  const fichas = lista.map((x) => ({ x, claves: palabras(x.buscar).map(raiz), titulo: palabras(x.titulo).filter((w) => !VACIAS.has(w)).map(raiz), texto: palabras(x.texto).map(raiz) }))
  const en = (ws, w) => ws.some((k) => igual(k, w))
  const puntos = fichas.map(() => 0)
  for (const w of q) {
    const pesos = fichas.map((f) => (en(f.claves, w) ? 3 : 0) + (en(f.titulo, w) ? 2 : 0) + (en(f.texto, w) ? 0.4 : 0))
    // Una palabra que está en pocas respuestas dice más que una que está en todas.
    const n = pesos.filter((p) => p >= 2).length
    const rareza = 1 / Math.sqrt(n || 1)
    pesos.forEach((p, i) => (puntos[i] += p * rareza))
  }
  const max = Math.max(...puntos)
  if (!max) return []
  return fichas.map((f, i) => ({ x: f.x, p: puntos[i] })).filter((r) => r.p >= max * 0.35).sort((a, b) => b.p - a.p).map((r) => r.x)
}

// Verbos que van en cualquier pregunta: "¿hacen factura?" no se parece a "¿la hacen en el momento?".
const GENERICAS = new Set('hacen haces hace hacer hago hacemos aceptan acepta reciben trabajan venden vende comprar ofrecen existe dale che gracias ustedes vos ahora cuanto cuantos donde como cuando hasta chapita chapitas pasas pasame pasarme decime decis contame'.split(' '))
/** Qué parte de lo que pregunta (0 a 1) está de verdad en esa respuesta. Para no contestar solo por una coincidencia suelta. */
export function cobertura(respuesta, consulta) {
  const q = [...new Set(palabras(consulta))].filter((w) => w.length > 2 && !VACIAS.has(w))
  const utiles = q.filter((w) => !GENERICAS.has(w))
  const usar = (utiles.length ? utiles : q).map(raiz)
  if (!usar.length) return 0
  const claves = [...palabras(respuesta.buscar), ...palabras(respuesta.titulo)].map(raiz)
  return usar.filter((w) => claves.some((k) => igual(k, w))).length / usar.length
}
