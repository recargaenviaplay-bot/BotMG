const BASE_URL = (process.env.BOTMG_WAHA_BASE_URL || '').replace(new RegExp('/+$'), '')
const API_KEY = process.env.BOTMG_WAHA_API_KEY || ''
const SESSION = process.env.BOTMG_WAHA_SESSION || 'botmg'
const ALLOWED_ORIGIN = 'https://botmg.vercel.app'

async function waha(path, method = 'GET', body) {
  const response = await fetch(`${BASE_URL}/api${path}`, {
    method,
    headers: {
      'X-Api-Key': API_KEY,
      'Accept': 'application/json',
      'ngrok-skip-browser-warning': 'true',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(20000),
  })
  const text = await response.text()
  let data
  try { data = text ? JSON.parse(text) : {} } catch { data = { message: 'Resposta inválida do serviço WhatsApp.' } }
  if (!response.ok) {
    const error = new Error(data.message || data.error || `WAHA respondeu HTTP ${response.status}`)
    error.status = response.status
    throw error
  }
  return data
}

export default async function handler(req, res) {
  const origin = req.headers.origin
  // Same-origin GET requests may omit Origin; browser fetch metadata still identifies the panel.
  if (origin && origin !== ALLOWED_ORIGIN) {
    return res.status(403).json({ error: 'Origem não autorizada.' })
  }
  res.setHeader('Access-Control-Allow-Origin', ALLOWED_ORIGIN)
  res.setHeader('Vary', 'Origin')
  res.setHeader('Cache-Control', 'no-store, max-age=0')
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-BOTMG-Access')
    return res.status(204).end()
  }
  // No second password is required inside the BOTMG panel; reject cross-site browser requests.
  if (req.headers['sec-fetch-site'] !== 'same-origin' || (origin && origin !== ALLOWED_ORIGIN)) {
    return res.status(403).json({ error: 'Acesso permitido somente pelo painel BOTMG.' })
  }
  if (!BASE_URL || !API_KEY) {
    return res.status(503).json({ error: 'O serviço WhatsApp do BOTMG ainda não está configurado.' })
  }
  const action = req.query.action
  try {
    if (action === 'status' && req.method === 'GET') {
      const session = await waha(`/sessions/${encodeURIComponent(SESSION)}`)
      return res.status(200).json({
        status: session.status || 'UNKNOWN',
        me: session.me || null,
        engine: session.engine?.engine || null,
      })
    }
    if (action === 'qr' && req.method === 'GET') {
      const qr = await waha(`/${encodeURIComponent(SESSION)}/auth/qr`)
      return res.status(200).json({ mimetype: qr.mimetype || 'image/png', data: qr.data || null })
    }
    if (action === 'logout' && req.method === 'POST') {
      const session = await waha(`/sessions/${encodeURIComponent(SESSION)}/logout`, 'POST')
      return res.status(200).json({ status: session.status || 'STOPPED' })
    }
    if (action === 'start' && req.method === 'POST') {
      let session
      try {
        session = await waha(`/sessions/${encodeURIComponent(SESSION)}`)
      } catch (error) {
        if (error.status !== 404) throw error
        session = await waha('/sessions', 'POST', { name: SESSION, config: {} })
      }
      if (session.status === 'FAILED') {
        session = await waha(`/sessions/${encodeURIComponent(SESSION)}/restart`, 'POST')
      } else if (session.status === 'STOPPED') {
        session = await waha(`/sessions/${encodeURIComponent(SESSION)}/start`, 'POST')
      }
      return res.status(200).json({ status: session.status || 'STARTING' })
    }
    return res.status(404).json({ error: 'Ação WhatsApp não encontrada.' })
  } catch (error) {
    const status = Number.isInteger(error.status) ? error.status : 502
    return res.status(status >= 400 && status < 600 ? status : 502).json({
      error: error.name === 'TimeoutError'
        ? 'O serviço WhatsApp demorou para responder. Tente novamente.'
        : error.message || 'Falha ao comunicar com o serviço WhatsApp.',
    })
  }
}
