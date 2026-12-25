// Función serverless (Vercel) que lee estadísticas de Meta: anuncios
// (Marketing API) y publicaciones de Instagram (Graph API).
//
// Solo lectura. El token vive en la variable de entorno META_ACCESS_TOKEN
// (Vercel → Settings → Environment Variables, y en .env para desarrollo):
// nunca en el navegador, nunca en Supabase. Es un token de "usuario del
// sistema" del Business de Sanzo con permisos ads_read,
// pages_show_list, pages_read_engagement, instagram_basic e
// instagram_manage_insights.
//
// Esta función no reenvía consultas arbitrarias: solo arma las dos lecturas
// de abajo (?tipo=ads, ?tipo=historial, ?tipo=presupuestos, ?tipo=instagram y ?tipo=competencia), así que aunque alguien la llame
// no puede usar el token para otra cosa.
//
// En desarrollo la sirve el plugin de vite.config.js.

import { instagramDe } from '../src/lib/cuentasInstagram.js'

const VERSION = process.env.META_API_VERSION || 'v24.0'
const AD_ACCOUNT = process.env.META_AD_ACCOUNT_ID || 'act_1502019825120576'
const GRAPH = `https://graph.facebook.com/${VERSION}`

class MetaError extends Error {
  constructor(message, code) {
    super(message)
    this.code = code
  }
}

async function graph(path, params = {}) {
  // En Vercel Renzo la cargó como TOKENMETA; se aceptan los dos nombres.
  const token = process.env.META_ACCESS_TOKEN || process.env.TOKENMETA
  if (!token) throw new MetaError('Falta META_ACCESS_TOKEN en el servidor', 'sin_token')
  const url = new URL(path.startsWith('http') ? path : `${GRAPH}/${path}`)
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null) url.searchParams.set(k, typeof v === 'string' ? v : JSON.stringify(v))
  }
  // Para leer la página de Facebook se puede pasar el token de la página (access_token en params).
  if (!url.searchParams.has('access_token')) url.searchParams.set('access_token', token)
  const r = await fetch(url)
  const body = await r.json().catch(() => ({}))
  if (!r.ok || body.error) {
    const e = body.error || {}
    throw new MetaError(e.message || `Meta respondió ${r.status}`, e.code === 190 ? 'token_invalido' : 'meta')
  }
  return body
}

// Trae todas las páginas de un listado (con tope para no colgarse).
async function graphAll(path, params, max = 10) {
  let out = []
  let page = await graph(path, params)
  out = out.concat(page.data || [])
  let n = 1
  while (page.paging?.next && n < max) {
    page = await graph(page.paging.next)
    out = out.concat(page.data || [])
    n++
  }
  return out
}

const isoDate = (d) => d.toISOString().slice(0, 10)
function rangeFromQuery(q) {
  const ok = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '')
  const until = ok(q.get('hasta')) ? q.get('hasta') : isoDate(new Date())
  const since = ok(q.get('desde')) ? q.get('desde') : isoDate(new Date(Date.now() - 29 * 864e5))
  return { since, until }
}

// ---------- Historial de anuncios ----------
// Gasto de cada anuncio día por día desde el principio, en UNA sola consulta (para no gastar llamadas):
// con eso el hub arma cualquier período (el calendario de "Cómo fueron las campañas") y el mes a mes.
async function readHistorial(q) {
  const ok = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '')
  const time_range = { since: ok(q.get('desde')) ? q.get('desde') : '2026-01-01', until: isoDate(new Date()) }
  const rows = await graphAll(
    `${AD_ACCOUNT}/insights`,
    { level: 'ad', fields: 'ad_id,ad_name,adset_id,adset_name,campaign_name,spend', time_range, time_increment: 1, limit: 500 },
    20,
  )
  return {
    range: time_range,
    rows: rows.filter((r) => Number(r.spend) > 0).map((r) => ({ d: r.date_start, id: r.ad_id, n: r.ad_name, as: r.adset_id, asn: r.adset_name, c: r.campaign_name, s: Number(r.spend) })),
  }
}

// ---------- Presupuestos ----------
// Presupuesto actual de cada conjunto y campaña, y los cambios de presupuesto de los últimos 45 días
// (registro de actividad de la cuenta). Sirve para no juzgar un anuncio mientras Meta se acomoda a un cambio.
async function readPresupuestos() {
  const since = Math.floor((Date.now() - 45 * 864e5) / 1000)
  const [adsets, campaigns, activities] = await Promise.all([
    graphAll(`${AD_ACCOUNT}/adsets`, { fields: 'id,name,campaign_id,daily_budget,lifetime_budget,effective_status,created_time', limit: 200 }, 3),
    graphAll(`${AD_ACCOUNT}/campaigns`, { fields: 'id,name,daily_budget,lifetime_budget,effective_status,created_time', limit: 100 }, 2),
    // El registro de actividad puede no estar disponible con algunos permisos: si falla, sigue sin él.
    graphAll(`${AD_ACCOUNT}/activities`, { fields: 'event_time,event_type,object_id,object_name,extra_data', since, limit: 200 }, 5).catch(() => null),
  ])
  const camp = new Map(campaigns.map((c) => [c.id, c]))
  const money = (v) => (v === undefined || v === null || v === '' ? null : Number(v) / 100)
  const cambios = (activities || [])
    .filter((a) => /budget/i.test(a.event_type || ''))
    .map((a) => {
      let extra = {}
      try {
        extra = typeof a.extra_data === 'string' ? JSON.parse(a.extra_data) : a.extra_data || {}
      } catch {
        /* sin detalle */
      }
      const val = (x) => (x && typeof x === 'object' ? x.new_value ?? x.value ?? x.amount : x)
      return {
        t: a.event_time,
        tipo: a.event_type,
        id: a.object_id,
        nombre: a.object_name,
        antes: money(val(extra.old_value)),
        despues: money(val(extra.new_value)),
      }
    })
  return {
    conjuntos: adsets.map((a) => ({
      id: a.id,
      nombre: a.name,
      campana: camp.get(a.campaign_id)?.name || '',
      // Si el presupuesto está en la campaña (no en el conjunto), se informa el de la campaña.
      diario: money(a.daily_budget) ?? money(camp.get(a.campaign_id)?.daily_budget),
      nivel: money(a.daily_budget) !== null ? 'conjunto' : 'campaña',
      campanaId: a.campaign_id,
      estado: a.effective_status,
      creado: a.created_time,
    })),
    cambios,
    conRegistro: activities !== null,
  }
}

// ---------- Anuncios ----------
const AD_FIELDS = [
  'spend', 'reach', 'impressions', 'frequency', 'cpm', 'ctr', 'cpc',
  'clicks', 'inline_link_clicks', 'inline_link_click_ctr', 'cost_per_inline_link_click',
  'actions', 'action_values', 'cost_per_action_type', 'purchase_roas',
]
const VIDEO_FIELDS = [
  'video_play_actions', 'video_avg_time_watched_actions', 'video_thruplay_watched_actions',
  'video_p25_watched_actions', 'video_p50_watched_actions', 'video_p75_watched_actions',
  'video_p95_watched_actions', 'video_p100_watched_actions', 'video_play_curve_actions',
]

async function readAds(q) {
  const time_range = rangeFromQuery(q)
  const [account, campaigns, daily, byAd, ads] = await Promise.all([
    graph(AD_ACCOUNT, { fields: 'name,currency,account_status,amount_spent,timezone_name' }),
    graphAll(`${AD_ACCOUNT}/campaigns`, {
      fields: 'id,name,status,effective_status,objective,daily_budget,lifetime_budget,start_time,stop_time',
      limit: 100,
    }),
    graphAll(`${AD_ACCOUNT}/insights`, { fields: AD_FIELDS.join(','), time_range, time_increment: 1, limit: 500 }),
    graphAll(`${AD_ACCOUNT}/insights`, {
      level: 'ad',
      fields: ['ad_id', 'ad_name', 'adset_id', 'adset_name', 'campaign_id', 'campaign_name', ...AD_FIELDS, ...VIDEO_FIELDS].join(','),
      time_range,
      limit: 200,
    }),
    graphAll(`${AD_ACCOUNT}/ads`, {
      fields: 'id,name,effective_status,creative{thumbnail_url,image_url,title,body,video_id}',
      limit: 200,
    }),
  ])
  const days = Math.round((Date.parse(time_range.until) - Date.parse(time_range.since)) / 864e5) + 1
  // El hub puede pedir contra qué comparar (saltea la pausa de ventas); si no, los mismos días justo antes.
  const fecha = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(s || '') ? s : null)
  const prevUntil = fecha(q.get('antesHasta')) || isoDate(new Date(Date.parse(time_range.since) - 864e5))
  const prevSince = fecha(q.get('antesDesde')) || isoDate(new Date(Date.parse(time_range.since) - days * 864e5))
  const BREAK_FIELDS = 'spend,reach,impressions,inline_link_clicks,inline_link_click_ctr,actions,action_values'
  // Hora y provincia pueden fallar por separado sin tirar todo lo demás.
  const optional = (p) => p.catch(() => [])
  const [total, previous, placements, demo, hours, regions] = await Promise.all([
    graph(`${AD_ACCOUNT}/insights`, { fields: AD_FIELDS.join(','), time_range }),
    graph(`${AD_ACCOUNT}/insights`, { fields: AD_FIELDS.join(','), time_range: { since: prevSince, until: prevUntil } }),
    graphAll(`${AD_ACCOUNT}/insights`, { fields: BREAK_FIELDS, time_range, breakdowns: 'publisher_platform,platform_position', limit: 100 }, 2),
    graphAll(`${AD_ACCOUNT}/insights`, { fields: BREAK_FIELDS, time_range, breakdowns: 'age,gender', limit: 100 }, 2),
    optional(graphAll(`${AD_ACCOUNT}/insights`, { fields: BREAK_FIELDS, time_range, breakdowns: 'hourly_stats_aggregated_by_advertiser_time_zone', limit: 100 }, 2)),
    optional(graphAll(`${AD_ACCOUNT}/insights`, { fields: BREAK_FIELDS, time_range, breakdowns: 'region', limit: 100 }, 2)),
  ])
  return {
    account,
    campaigns,
    total: total.data?.[0] || null,
    previous: previous.data?.[0] || null,
    previousRange: { since: prevSince, until: prevUntil },
    daily,
    byAd,
    ads,
    placements,
    demo,
    hours,
    regions,
    range: time_range,
  }
}

// ---------- Instagram ----------
const REEL_METRICS = 'reach,views,likes,comments,shares,saved,total_interactions,ig_reels_avg_watch_time,ig_reels_video_view_total_time'
const FEED_METRICS = 'reach,views,likes,comments,shares,saved,total_interactions'

// Las métricas y los mensajes son de la tienda, aunque después se vinculen las cuentas de Sanzo y de Grabados.
const CUENTA_TIENDA = instagramDe('pets')
const paginaTienda = (pages) =>
  pages.find((p) => String(p.instagram_business_account?.username || '').toLowerCase() === CUENTA_TIENDA) || pages.find((p) => p.instagram_business_account?.id)

async function findInstagramAccount(marca = 'pets') {
  if (marca === 'pets' && process.env.META_IG_USER_ID) return process.env.META_IG_USER_ID
  const pages = await graphAll('me/accounts', { fields: 'name,instagram_business_account{username}', limit: 50 }, 2)
  if (marca !== 'pets') {
    const usuario = instagramDe(marca)
    const suya = pages.find((p) => String(p.instagram_business_account?.username || '').toLowerCase() === usuario)
    // Nunca se muestra otra cuenta en su lugar.
    if (!suya) throw new MetaError(`@${usuario} todavía no está conectada con Meta`, 'cuenta_sin_conectar')
    return suya.instagram_business_account.id
  }
  const withIg = paginaTienda(pages)
  if (!withIg) throw new MetaError('El token no ve ninguna página con Instagram vinculado', 'sin_instagram')
  return withIg.instagram_business_account.id
}

// Seguidores de hoy: Instagram (cuenta de empresa) y la página de Facebook vinculada. Los carga solo el Hub cada día.
async function readSeguidores() {
  const pages = await graphAll('me/accounts', { fields: 'name,fan_count,followers_count,instagram_business_account{username,followers_count}', limit: 50 }, 2).catch(() => [])
  const pagina = paginaTienda(pages) || pages[0]
  let instagram = pagina?.instagram_business_account?.followers_count ?? null
  if (instagram === null) {
    const igId = await findInstagramAccount()
    instagram = (await graph(igId, { fields: 'followers_count' })).followers_count ?? null
  }
  const facebook = pagina ? pagina.followers_count ?? pagina.fan_count ?? null : null
  return { instagram, facebook }
}

async function mediaInsights(m) {
  const metrics = m.media_product_type === 'REELS' ? REEL_METRICS : FEED_METRICS
  try {
    const r = await graph(`${m.id}/insights`, { metric: metrics })
    const out = {}
    for (const row of r.data || []) out[row.name] = row.values?.[0]?.value ?? row.total_value?.value ?? null
    return out
  } catch (e) {
    return { _error: e.message }
  }
}

// Métricas de la cuenta en el período: alcance por día, seguidores nuevos por
// día y totales de visitas al perfil, clics al link de la bio y cuentas que
// interactuaron. Cada bloque por separado: si Meta rechaza uno, el resto sale.
async function accountInsights(igId, { since, until }) {
  const ts = (d, end) => Math.floor(Date.parse(d + (end ? 'T23:59:59Z' : 'T00:00:00Z')) / 1000)
  const range = { since: ts(since), until: ts(until, true) }
  const out = { range: { since, until }, daily: {}, totals: {} }
  const safe = async (fn) => {
    try {
      await fn()
    } catch (e) {
      out.errors = [...(out.errors || []), e.message]
    }
  }
  await Promise.all([
    safe(async () => {
      const r = await graph(`${igId}/insights`, { metric: 'reach', period: 'day', ...range })
      out.daily.reach = (r.data?.[0]?.values || []).map((v) => ({ date: v.end_time?.slice(0, 10), value: v.value }))
    }),
    safe(async () => {
      // follower_count solo acepta los últimos 30 días
      const r = await graph(`${igId}/insights`, { metric: 'follower_count', period: 'day', since: Math.max(range.since, Math.floor(Date.now() / 1000) - 29 * 86400), until: range.until })
      out.daily.followers = (r.data?.[0]?.values || []).map((v) => ({ date: v.end_time?.slice(0, 10), value: v.value }))
    }),
    // Quiénes son los seguidores: ciudad, edad y género (Meta pide 100+ seguidores).
    ...['city', 'age', 'gender'].map((breakdown) =>
      safe(async () => {
        const r = await graph(`${igId}/insights`, { metric: 'follower_demographics', period: 'lifetime', metric_type: 'total_value', timeframe: 'this_month', breakdown })
        const res = r.data?.[0]?.total_value?.breakdowns?.[0]?.results || []
        out.demographics = out.demographics || {}
        out.demographics[breakdown] = res.map((x) => ({ key: x.dimension_values?.[0], value: Number(x.value) || 0 })).sort((a, b) => b.value - a.value)
      }),
    ),
    ...['profile_views', 'website_clicks', 'accounts_engaged', 'total_interactions', 'views'].map((metric) =>
      safe(async () => {
        const r = await graph(`${igId}/insights`, { metric, period: 'day', metric_type: 'total_value', ...range })
        out.totals[metric] = r.data?.[0]?.total_value?.value ?? null
      }),
    ),
  ])
  return out
}

export async function readInstagram(q) {
  const marca = q.get('marca')
  const igId = await findInstagramAccount(['madre', 'grabados'].includes(marca) ? marca : 'pets')
  const limit = Math.min(Number(q.get('cantidad')) || 24, 50)
  const [profile, mediaPage] = await Promise.all([
    graph(igId, { fields: 'username,name,followers_count,follows_count,media_count,profile_picture_url' }),
    graph(`${igId}/media`, {
      fields: 'id,caption,media_type,media_product_type,permalink,thumbnail_url,media_url,timestamp,like_count,comments_count',
      limit,
    }),
  ])
  const media = mediaPage.data || []
  // De a 6 para no pegarle a Meta con 50 pedidos juntos.
  const insights = []
  for (let i = 0; i < media.length; i += 6) {
    insights.push(...(await Promise.all(media.slice(i, i + 6).map(mediaInsights))))
  }
  const account = await accountInsights(igId, rangeFromQuery(q))
  return { profile, account, media: media.map((m, i) => ({ ...m, insights: insights[i] })) }
}

// Últimos comentarios de la cuenta (pedido de Santino, 6 dic 2026): para verlos en el Inicio e ir a responder.
// Mira los últimos 15 posteos con comentarios y marca si ya contestamos (respuesta de nuestra cuenta).
// Comentarios de la página de Facebook (últimos posteos). Si Meta no deja leerlos, devuelve el error.
async function comentariosFacebook() {
  try {
    const pages = await graphAll('me/accounts', { fields: 'id,name,access_token', limit: 50 }, 2)
    const pagina = pages[0]
    if (!pagina) return { error: 'No hay página de Facebook conectada', comentarios: [] }
    const feed = await graph(`${pagina.id}/posts`, {
      fields: 'permalink_url,message,full_picture,created_time,comments.limit(25){id,message,from{id,name},created_time,comments.limit(10){from{id}}}',
      limit: 15,
      access_token: pagina.access_token,
    })
    const comentarios = []
    for (const post of feed.data || []) {
      for (const c of post.comments?.data || []) {
        if (c.from?.id === pagina.id) continue
        comentarios.push({
          id: `fb${c.id}`,
          red: 'facebook',
          texto: c.message || '',
          usuario: c.from?.name || '',
          fecha: c.created_time,
          respondido: (c.comments?.data || []).some((r) => r.from?.id === pagina.id),
          post: { link: post.permalink_url, foto: post.full_picture || null, texto: String(post.message || '').slice(0, 60) },
        })
      }
    }
    return { comentarios }
  } catch (e) {
    return { error: e.message, comentarios: [] }
  }
}

async function readComentarios() {
  const fbP = comentariosFacebook()
  const igId = await findInstagramAccount()
  const [perfil, mediaPage] = await Promise.all([
    graph(igId, { fields: 'username' }),
    graph(`${igId}/media`, { fields: 'id,caption,permalink,thumbnail_url,media_url,media_type,timestamp,comments_count', limit: 25 }),
  ])
  const yo = String(perfil.username || '').toLowerCase()
  const conComentarios = (mediaPage.data || []).filter((m) => m.comments_count > 0).slice(0, 15)
  const listas = await Promise.all(
    conComentarios.map((m) =>
      graph(`${m.id}/comments`, { fields: 'id,text,username,from{id,username},timestamp,like_count,replies{username,from{id,username},timestamp}', limit: 25 })
        .then((r) => (r.data || []).map((c) => ({ c, m })))
        .catch(() => []),
    ),
  )
  const comentarios = listas
    .flat()
    .map(({ c, m }) => ({ c: { ...c, username: c.username || c.from?.username || '' }, m }))
    .filter(({ c }) => String(c.username || '').toLowerCase() !== yo)
    .map(({ c, m }) => ({
      id: c.id,
      red: 'instagram',
      texto: c.text || '',
      usuario: c.username || '',
      fecha: c.timestamp,
      respondido: (c.replies?.data || []).some((r) => String(r.username || r.from?.username || '').toLowerCase() === yo),
      post: { link: m.permalink, foto: m.thumbnail_url || (m.media_type === 'VIDEO' ? null : m.media_url) || null, texto: String(m.caption || '').slice(0, 60) },
    }))
    .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)))
    .slice(0, 20)
  const fb = await fbP
  return { usuario: perfil.username, comentarios, facebook: fb.comentarios, errorFacebook: fb.error || null }
}

// ---------- Competencia (Instagram de otras marcas) ----------
// business_discovery deja ver el perfil público y los últimos posts de otras
// cuentas de empresa o creador: seguidores, likes, comentarios, tipo de post.
// No da reproducciones ni alcance de cuentas ajenas.
const COMP_MEDIA_FIELDS = 'id,caption,media_type,media_product_type,permalink,timestamp,like_count,comments_count,thumbnail_url,media_url,children{media_type,media_url,thumbnail_url}'
async function readCompetitor(igId, username) {
  const fields = `business_discovery.username(${username}){username,name,biography,website,followers_count,follows_count,media_count,profile_picture_url,media.limit(30){${COMP_MEDIA_FIELDS}}}`
  try {
    const r = await graph(igId, { fields })
    const b = r.business_discovery || {}
    const media = b.media?.data || []
    delete b.media
    return { ...b, media }
  } catch (e) {
    return { username, _error: e.message }
  }
}

async function readCompetencia(q) {
  const users = (q.get('usuarios') || '')
    .split(',')
    .map((u) => u.trim().replace(/^@/, '').toLowerCase())
    .filter((u) => /^[a-z0-9._]{1,30}$/.test(u))
    .slice(0, 25)
  if (users.length === 0) return { competitors: [] }
  const igId = await findInstagramAccount()
  const competitors = []
  for (let i = 0; i < users.length; i += 7) {
    competitors.push(...(await Promise.all(users.slice(i, i + 7).map((u) => readCompetitor(igId, u)))))
  }
  return { competitors, at: new Date().toISOString() }
}

// Mensajes directos (Instagram y Messenger): quién escribió último en cada charla. Si fue el cliente, falta
// responderle. Necesita que el token tenga instagram_manage_messages y pages_messaging.
async function readMensajes() {
  const pages = await graphAll('me/accounts', { fields: 'id,name,access_token,instagram_business_account{username}', limit: 50 }, 2)
  const pagina = paginaTienda(pages) || pages[0]
  if (!pagina) throw new MetaError('No hay página de Facebook conectada', 'meta')
  const yoIG = String(pagina.instagram_business_account?.username || '').toLowerCase()
  const leer = async (platform) => {
    const r = await graph(`${pagina.id}/conversations`, {
      platform,
      fields: 'id,updated_time,messages.limit(1){message,from,created_time}',
      limit: 25,
      access_token: pagina.access_token,
    })
    return (r.data || []).flatMap((c) => {
      const m = c.messages?.data?.[0]
      if (!m) return []
      const mio = m.from?.id === pagina.id || (!!yoIG && String(m.from?.username || '').toLowerCase() === yoIG)
      // Cuando lo último es nuestro no sabemos el nombre del otro y no hace falta: ya está respondido.
      return [{ id: c.id, red: platform === 'instagram' ? 'instagram' : 'facebook', usuario: m.from?.username || m.from?.name || '', texto: m.message || '📎 Foto, audio o publicación', fecha: m.created_time, respondido: mio }]
    })
  }
  const [ig, fb] = await Promise.allSettled([leer('instagram'), leer('messenger')])
  const sinPermiso = (x) => x.status === 'rejected' && /permission|permiso/i.test(x.reason?.message || '')
  if (sinPermiso(ig) && sinPermiso(fb)) return { sinPermiso: true, mensajes: [] }
  if (ig.status === 'rejected' && fb.status === 'rejected') throw ig.reason
  const mensajes = [ig, fb].flatMap((x) => (x.status === 'fulfilled' ? x.value : [])).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)))
  return { mensajes, errorInstagram: ig.status === 'rejected' ? ig.reason.message : null }
}

export default async function handler(req, res) {
  const send = (status, body, cache) => {
    res.statusCode = status
    res.setHeader('content-type', 'application/json')
    // Competencia son ~20 consultas a Meta por lectura: Vercel guarda la
    // respuesta 6 horas y la comparte entre todos, así Meta no lo toma como
    // actividad rara (el 28 nov bloqueó la cuenta de desarrollador por eso).
    res.setHeader('cache-control', cache || 'no-store')
    res.end(JSON.stringify(body))
  }
  if (req.method !== 'GET') return send(405, { error: 'Método no permitido' })
  const q = new URL(req.url, 'http://x').searchParams
  try {
    const tipo = q.get('tipo')
    if (tipo === 'ads') return send(200, await readAds(q))
    if (tipo === 'historial') return send(200, await readHistorial(q), 'public, s-maxage=1800, stale-while-revalidate=86400')
    if (tipo === 'presupuestos') return send(200, await readPresupuestos(), 'public, s-maxage=600, stale-while-revalidate=3600')
    if (tipo === 'instagram') return send(200, await readInstagram(q))
    if (tipo === 'seguidores') return send(200, await readSeguidores(), 'private, max-age=600')
    if (tipo === 'comentarios') return send(200, await readComentarios(), 'private, max-age=120')
    if (tipo === 'mensajes') return send(200, await readMensajes())
    if (tipo === 'competencia') return send(200, await readCompetencia(q), 'public, s-maxage=21600, stale-while-revalidate=86400')
    return send(400, { error: 'tipo tiene que ser ads, historial, presupuestos, instagram o competencia' })
  } catch (e) {
    const status = e.code === 'sin_token' || e.code === 'token_invalido' ? 401 : 502
    const msg = /API access blocked/i.test(e.message || '')
      ? 'Meta bloqueó la cuenta de desarrollador "San Zo". Entrá a developers.facebook.com con el Chrome Sanzo y tocá "Confirmar cuenta".'
      : e.message
    return send(status, { error: msg, code: e.code || 'error' })
  }
}
