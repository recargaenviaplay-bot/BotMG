const BASE_URL = (process.env.BOTMG_WAHA_BASE_URL || '').replace(new RegExp('/+$'), '')
const WAHA_API_KEY = process.env.BOTMG_WAHA_API_KEY || ''
const WAHA_SESSION = process.env.BOTMG_WAHA_SESSION || 'botmg'
const ACCESS_CODE = process.env.BOTMG_WAHA_ACCESS_CODE || ''
const WEBHOOK_SECRET = process.env.BOTMG_WAHA_WEBHOOK_SECRET || ACCESS_CODE
const SUPABASE_URL = (process.env.VITE_BOTMG_SUPABASE_URL || '').replace(new RegExp('/+$'), '')
const SUPABASE_ANON_KEY = process.env.VITE_BOTMG_SUPABASE_ANON_KEY || ''
const ALLOWED_ORIGIN = 'https://botmg.vercel.app'

// Admin do painel: login do Supabase (e-mail confirmado e igual ao ADMIN_EMAIL).
// O código antigo continua aceito como alternativa.
const ADMIN_EMAIL = String(process.env.BOTMG_ADMIN_EMAIL || 'gestoronetho@gmail.com').toLowerCase()
async function isAdminRequest(req) {
  const header = String(req.headers['x-botmg-access'] || '')
  if (!header) return false
  if (sameSecret(header, ACCESS_CODE)) return true
  try {
    const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${header}` },
      signal: AbortSignal.timeout(10000),
    })
    if (!response.ok) return false
    const user = await response.json().catch(() => null)
    return String(user?.email || '').toLowerCase() === ADMIN_EMAIL && Boolean(user?.email_confirmed_at)
  } catch {
    return false
  }
}

function sameSecret(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

async function rpc(name, body) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  })
  const text = await response.text()
  let data
  try { data = text ? JSON.parse(text) : null } catch { data = { message: 'Resposta inválida do banco BOTMG.' } }
  if (!response.ok) {
    const error = new Error(data?.message || data?.hint || `Banco BOTMG respondeu HTTP ${response.status}`)
    error.status = response.status
    throw error
  }
  return data
}

async function sendWhatsAppText(chatId, text, replyTo) {
  const response = await fetch(`${BASE_URL}/api/sendText`, {
    method: 'POST',
    headers: {
      'X-Api-Key': WAHA_API_KEY,
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'ngrok-skip-browser-warning': 'true',
    },
    body: JSON.stringify({
      session: WAHA_SESSION,
      chatId,
      text,
      ...( /https?:\/\//i.test(String(text || '')) ? { linkPreview: true } : {}),
      ...(replyTo ? { reply_to: replyTo } : {}),
    }),
    signal: AbortSignal.timeout(20000),
  })
  const body = await response.text()
  let data
  try { data = body ? JSON.parse(body) : {} } catch { data = { message: 'Resposta inválida do WAHA.' } }
  if (!response.ok) {
    const error = new Error(data.message || data.error || `WAHA respondeu HTTP ${response.status}`)
    error.status = response.status
    throw error
  }
  return data
}

async function getWhatsAppContactSaved(chatId) {
  try {
    const query = new URLSearchParams({ contactId: chatId, session: WAHA_SESSION })
    const response = await fetch(`${BASE_URL}/api/contacts?${query.toString()}`, {
      method: 'GET',
      headers: { 'X-Api-Key': WAHA_API_KEY, Accept: 'application/json', 'ngrok-skip-browser-warning': 'true' },
      signal: AbortSignal.timeout(5000),
    })
    if (!response.ok) return null
    const contact = await response.json()
    return typeof contact?.isMyContact === 'boolean' ? contact.isMyContact : null
  } catch {
    return null
  }
}

async function sendWhatsAppCopyButton(chatId, copyButton, replyTo) {
  const code = String(copyButton.code || '').trim()
  if (!code) throw new Error('O texto ou código do botão de copiar está vazio.')
  const response = await fetch(`${BASE_URL}/api/sendButtons`, {
    method: 'POST',
    headers: { 'X-Api-Key': WAHA_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json', 'ngrok-skip-browser-warning': 'true' },
    body: JSON.stringify({
      session: WAHA_SESSION,
      chatId,
      header: copyButton.title || 'Copiar texto',
      body: copyButton.description || '',
      buttons: [{ type: 'copy', id: 'botmg_copy_text', text: copyButton.buttonText || 'Copiar', copyCode: code }],
      ...(replyTo ? { reply_to: replyTo } : {}),
    }),
    signal: AbortSignal.timeout(25000),
  })
  const body = await response.text()
  let data
  try { data = body ? JSON.parse(body) : {} } catch { data = { message: 'Resposta inválida do WAHA.' } }
  if (!response.ok) {
    const error = new Error(data.message || data.error || `WAHA respondeu HTTP ${response.status}`)
    error.status = response.status
    throw error
  }
  return data
}

async function sendWhatsAppButtons(chatId, buttons, replyTo, message) {
  if (!Array.isArray(buttons) || buttons.length < 1 || buttons.length > 3) {
    throw new Error('A mensagem de botões precisa ter entre 1 e 3 opções.')
  }
  const response = await fetch(`${BASE_URL}/api/sendButtons`, {
    method: 'POST',
    headers: {
      'X-Api-Key': WAHA_API_KEY,
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'ngrok-skip-browser-warning': 'true',
    },
    body: JSON.stringify({
      session: WAHA_SESSION,
      chatId,
      body: String(message || ''),
      buttons: buttons.map((button, index) => ({
        type: 'reply',
        id: String(button.id || `botmg_option_${index + 1}`),
        text: String(button.text || '').slice(0, 20),
      })),
      ...(replyTo ? { reply_to: replyTo } : {}),
    }),
    signal: AbortSignal.timeout(25000),
  })
  const body = await response.text()
  let data
  try { data = body ? JSON.parse(body) : {} } catch { data = { message: 'Resposta inválida do WAHA.' } }
  if (!response.ok) {
    const error = new Error(data.message || data.error || `WAHA respondeu HTTP ${response.status}`)
    error.status = response.status
    throw error
  }
  return data
}

async function sendWhatsAppList(chatId, message, replyTo) {
  const response = await fetch(`${BASE_URL}/api/sendList`, {
    method: 'POST',
    headers: {
      'X-Api-Key': WAHA_API_KEY,
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'ngrok-skip-browser-warning': 'true',
    },
    body: JSON.stringify({
      session: WAHA_SESSION,
      chatId,
      message,
      ...(replyTo ? { reply_to: replyTo } : {}),
    }),
    signal: AbortSignal.timeout(25000),
  })
  const body = await response.text()
  let data
  try { data = body ? JSON.parse(body) : {} } catch { data = { message: 'Resposta inválida do WAHA.' } }
  if (!response.ok) {
    const error = new Error(data.message || data.error || `WAHA respondeu HTTP ${response.status}`)
    error.status = response.status
    throw error
  }
  return data
}

async function sendWhatsAppMedia(chatId, mediaData, mediaKind, filename, mimeType, caption, replyTo) {
  const raw = String(mediaData || '')
  let file
  const dataUrl = /^data:([^;]+);base64,([A-Za-z0-9+/=\r\n]+)$/.exec(raw)
  if (dataUrl) {
    file = { mimetype: mimeType || dataUrl[1], filename: filename || `botmg.${(mimeType || dataUrl[1]).split('/')[1] || 'bin'}`, data: dataUrl[2].replace(/\s/g, '') }
  } else if (/^https:\/\//i.test(raw)) {
    file = { mimetype: mimeType || (mediaKind === 'Imagem' ? 'image/jpeg' : mediaKind === 'Vídeo' ? 'video/mp4' : mediaKind === 'Áudio' ? 'audio/mpeg' : 'application/octet-stream'), filename: filename || 'botmg-media', url: raw }
  } else {
    throw new Error('O arquivo precisa ser carregado ou possuir um link HTTPS válido.')
  }
  const endpoint = mediaKind === 'Imagem' ? 'sendImage' : mediaKind === 'Vídeo' ? 'sendVideo' : mediaKind === 'Áudio' ? 'sendVoice' : 'sendFile'
  const payload = { session: WAHA_SESSION, chatId, file, ...(mediaKind === 'Áudio' || mediaKind === 'Vídeo' ? { convert: true } : { caption: caption || '' }), ...(replyTo ? { reply_to: replyTo } : {}) }
  const response = await fetch(`${BASE_URL}/api/${endpoint}`, {
    method: 'POST',
    headers: { 'X-Api-Key': WAHA_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json', 'ngrok-skip-browser-warning': 'true' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(45000),
  })
  const body = await response.text()
  let data
  try { data = body ? JSON.parse(body) : {} } catch { data = { message: 'Resposta inválida do WAHA.' } }
  if (!response.ok) {
    const error = new Error(data.message || data.error || `WAHA respondeu HTTP ${response.status}`)
    error.status = response.status
    throw error
  }
  return data
}

async function sendWhatsAppImage(chatId, imageData, caption, replyTo) {
  let file
  const dataUrl = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\r\n]+)$/.exec(imageData || '')
  if (dataUrl) {
    const mime = dataUrl[1]
    const ext = mime.split('/')[1].replace('jpeg','jpg')
    file = { mimetype: mime, filename: `botmg.${ext}`, data: dataUrl[2].replace(/\s/g,'') }
  } else if (/^https:\/\//i.test(imageData || '')) {
    file = { mimetype: 'image/jpeg', filename: 'botmg.jpg', url: imageData }
  } else {
    throw new Error('A imagem do modelo não está em um formato válido.')
  }

  const response = await fetch(`${BASE_URL}/api/sendImage`, {
    method: 'POST',
    headers: {
      'X-Api-Key': WAHA_API_KEY,
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'ngrok-skip-browser-warning': 'true',
    },
    body: JSON.stringify({
      session: WAHA_SESSION,
      chatId,
      file,
      caption: caption || '',
      ...(replyTo ? { reply_to: replyTo } : {}),
    }),
    signal: AbortSignal.timeout(25000),
  })
  const body = await response.text()
  let data
  try { data = body ? JSON.parse(body) : {} } catch { data = { message: 'Resposta inválida do WAHA.' } }
  if (!response.ok) {
    const error = new Error(data.message || data.error || `WAHA respondeu HTTP ${response.status}`)
    error.status = response.status
    throw error
  }
  return data
}

export default async function handler(req, res) {
  const origin = req.headers.origin
  if (origin && origin !== ALLOWED_ORIGIN) {
    return res.status(403).json({ error: 'Origem não autorizada.' })
  }
  res.setHeader('Access-Control-Allow-Origin', ALLOWED_ORIGIN)
  res.setHeader('Vary', 'Origin')
  res.setHeader('Cache-Control', 'no-store, max-age=0')
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-BOTMG-Access, X-BOTMG-Webhook')
    return res.status(204).end()
  }

  if (!ACCESS_CODE || !SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return res.status(503).json({ error: 'O backend BOTMG ainda não está configurado.' })
  }

  const action = req.query.action
  try {
    if (action === 'webhook' && req.method === 'POST') {
      if (!sameSecret(req.headers['x-botmg-webhook'], WEBHOOK_SECRET)) {
        return res.status(401).json({ error: 'Webhook não autorizado.' })
      }
      const event = req.body || {}
      const eventPayload = event?.payload || {}
      const eventAddresses = [
        eventPayload.from,
        eventPayload.chatId,
        eventPayload.to,
        eventPayload.remoteJid,
        eventPayload._data?.key?.remoteJid,
      ].filter(Boolean).map(value => String(value).toLowerCase())
      // Status/Stories, canais e broadcasts nunca são destinos nem origem válida do chatbot.
      if (eventAddresses.some(value => value.includes('@broadcast') || value.includes('@newsletter') || value === 'status@broadcast')) {
        return res.status(200).json({ accepted: true, ignored: true, reason: 'status_broadcast_not_supported' })
      }
      // Usa o horário original da mensagem no WhatsApp (não o horário de entrega do webhook),
      // para que até uma eventual repetição atrasada seja descartada após a reativação.
      const rawMessageTimestamp = Number(event?.payload?.timestamp ?? event?.payload?._data?.messageTimestamp)
      const messageTimestampMs = Number.isFinite(rawMessageTimestamp) && rawMessageTimestamp > 0
        ? (rawMessageTimestamp < 1e12 ? rawMessageTimestamp * 1000 : rawMessageTimestamp)
        : Date.now()
      const webhookReceivedAt = new Date(messageTimestampMs).toISOString()
      const chatId = event?.payload?.from || event?.payload?.chatId || ''
      const isGroup = String(chatId).endsWith('@g.us')
      const contactSaved = chatId && !isGroup && BASE_URL && WAHA_API_KEY
        ? await getWhatsAppContactSaved(chatId)
        : null
      let result = null
      if (isGroup) {
        const groupCommand = await rpc('botmg_process_group_command', {
          p_code: ACCESS_CODE,
          p_event: event,
        })
        if (groupCommand?.handled) result = groupCommand
        else return res.status(200).json({ accepted: true, ignored: true, reason: 'groups_accept_commands_only' })
      } else if (String(chatId).endsWith('@c.us') || String(chatId).endsWith('@s.whatsapp.net') || String(chatId).endsWith('@lid')) {
        result = await rpc('botmg_process_waha_event', {
          p_code: ACCESS_CODE,
          p_event: { ...event, botmg_contact_is_saved: contactSaved },
        })
      } else {
        return res.status(200).json({ accepted: true, ignored: true, reason: 'unsupported_chat_type' })
      }
      const reply = result?.reply
      const replyChatId = String(reply?.chatId || '').toLowerCase()
      const replyIsPrivate = replyChatId.endsWith('@c.us') || replyChatId.endsWith('@s.whatsapp.net') || replyChatId.endsWith('@lid')
      const replyIsAuthorizedGroupCommand = replyChatId.endsWith('@g.us') && reply?.isCommand === true
      if (replyChatId.includes('@broadcast') || replyChatId.includes('@newsletter') || (!replyIsPrivate && !replyIsAuthorizedGroupCommand)) {
        return res.status(200).json({ accepted: true, ignored: true, reason: 'outbound_destination_not_allowed' })
      }
      if (reply?.chatId && (reply?.list || reply?.buttons || reply?.text || reply?.imageData || reply?.mediaData || Array.isArray(reply?.messages))) {
        const delay = Array.isArray(reply.messages) ? 0 : Math.min(10, Math.max(0, Number(reply.delaySeconds) || 0))
        if (delay) await new Promise(resolve => setTimeout(resolve, delay * 1000))
        // Revalida o estado no banco imediatamente antes do envio: se pausou ou reativou
        // durante a espera, esta mensagem antiga é descartada sem entrar em fila.
        const permission = await rpc('botmg_can_send_reply', {
          p_code: ACCESS_CODE,
          p_received_at: webhookReceivedAt,
        })
        if (!permission?.allowed) {
          return res.status(200).json({ accepted: true, ignored: true, reason: 'bot_paused_or_message_received_before_activation' })
        }
        if (!BASE_URL || !WAHA_API_KEY) {
          return res.status(503).json({ accepted: true, stored: true, error: 'Envio WhatsApp não configurado.' })
        }
        let sent
        let interactive = false
        // Comandos são respostas normais no grupo: não devem citar/encadear a mensagem do gatilho.
        const replyToMessage = reply.isCommand ? undefined : reply.messageId
        // Cada bloco de mensagem do fluxo é enviado separadamente, respeitando a pausa
        // configurada entre blocos. A ordem do array é a ordem do construtor.
        if (Array.isArray(reply.messages)) {
          const sentMessages = []
          for (let stepIndex = 0; stepIndex < reply.messages.length; stepIndex++) {
            const step = reply.messages[stepIndex]
            const stepDelay = Math.min(10, Math.max(0, Number(step.delaySeconds) || 0))
            if (stepDelay) await new Promise(resolve => setTimeout(resolve, stepDelay * 1000))
            const stepPermission = await rpc('botmg_can_send_reply', {
              p_code: ACCESS_CODE,
              p_received_at: webhookReceivedAt,
            })
            if (!stepPermission?.allowed) {
              return res.status(200).json({ accepted: true, ignored: true, reason: 'bot_paused_during_flow' })
            }
            // Somente a primeira mensagem cita o texto que iniciou o fluxo.
            const stepReplyTo = stepIndex === 0 ? replyToMessage : undefined
            const stepText = String(step.text || '')
            let stepSent
            if (step.copyButton) {
              try {
                stepSent = await sendWhatsAppCopyButton(reply.chatId, step.copyButton, stepReplyTo)
              } catch (copyError) {
                console.error('[BOTMG] WAHA copy button failed; sending selectable text fallback', String(copyError?.message || 'Unknown copy button error').slice(0, 500))
                stepSent = await sendWhatsAppText(reply.chatId, [step.copyButton.title, step.copyButton.description, step.copyButton.code].filter(Boolean).join('\n\n'), stepReplyTo)
              }
            } else if (step.mediaData) {
              stepSent = await sendWhatsAppMedia(reply.chatId, step.mediaData, step.mediaKind, step.mediaName, step.mediaMimeType, stepText, stepReplyTo)
            } else if (step.imageData) {
              stepSent = await sendWhatsAppImage(reply.chatId, step.imageData, stepText, stepReplyTo)
            } else {
              stepSent = await sendWhatsAppText(reply.chatId, stepText, stepReplyTo)
            }
            sentMessages.push(stepSent)
            await rpc('botmg_log_outgoing', {
              p_code: ACCESS_CODE,
              p_chat_id: reply.chatId,
              p_body: step.copyButton
                ? [step.copyButton.title, step.copyButton.description, step.copyButton.code].filter(Boolean).join('\n\n')
                : stepText || '[Imagem enviada]',
              p_waha_response: stepSent,
              p_is_automatic: true,
            })
          }
          return res.status(200).json({ accepted: true, replied: sentMessages.length > 0, sentCount: sentMessages.length, interactive: false })
        }
        if (reply.copyButton) {
          try {
            sent = await sendWhatsAppCopyButton(reply.chatId, reply.copyButton, replyToMessage)
            interactive = true
          } catch (copyError) {
            console.error('[BOTMG] WAHA copy button failed; sending selectable text fallback', String(copyError?.message || 'Unknown copy button error').slice(0, 500))
            const copyText = [reply.copyButton.title, reply.copyButton.description, reply.copyButton.code].filter(Boolean).join('\n\n')
            sent = await sendWhatsAppText(reply.chatId, copyText, replyToMessage)
            interactive = false
          }
        } else if (reply.buttons) {
          try {
            sent = await sendWhatsAppButtons(reply.chatId, reply.buttons, replyToMessage, reply.text)
            interactive = true
          } catch (buttonsError) {
            console.error('[BOTMG] WAHA sendButtons failed; trying interactive list fallback', {
              status: buttonsError?.status || null,
              message: String(buttonsError?.message || 'Unknown sendButtons error').slice(0, 500),
            })
            const fallbackList = {
              title: 'Escolha uma opção',
              description: reply.text || '',
              button: 'Ver opções',
              sections: [{
                title: 'Opções',
                rows: reply.buttons.map((button, index) => ({
                  title: String(button.text || `Opção ${index + 1}`).slice(0, 24),
                  rowId: String(button.id || `botmg_option_${index + 1}`),
                  description: null,
                })),
              }],
            }
            try {
              sent = await sendWhatsAppList(reply.chatId, fallbackList, replyToMessage)
              interactive = true
            } catch (listError) {
              console.error('[BOTMG] WAHA interactive list fallback failed; sending numbered text', {
                status: listError?.status || null,
                message: String(listError?.message || 'Unknown sendList error').slice(0, 500),
              })
              sent = await sendWhatsAppText(reply.chatId, [reply.text, ...reply.buttons.map((button, index) => `${index + 1}. ${button.text}`), 'Responda com o número da opção.'].filter(Boolean).join('\\n'), replyToMessage)
              interactive = false
            }
          }
        } else if (reply.list) {
          if (reply.text) {
            sent = await sendWhatsAppText(reply.chatId, reply.text, replyToMessage)
          }
          try {
            sent = await sendWhatsAppList(reply.chatId, reply.list, replyToMessage)
            interactive = true
          } catch (listError) {
            // Keep the text fallback, but record WAHA's rejection so the engine/plan/API issue can be identified.
            console.error('[BOTMG] WAHA sendList failed', {
              status: listError?.status || null,
              message: String(listError?.message || 'Unknown sendList error').slice(0, 500),
            })
            const rows = (reply.list.sections || []).flatMap(section => section.rows || [])
            const fallback = [
              reply.list.description || reply.text || '',
              rows.map((row, index) => `${index + 1}. ${row.title}`).join('\\n'),
              'Responda com o número da opção.'
            ].filter(Boolean).join('\\n\\n')
            sent = await sendWhatsAppText(reply.chatId, fallback, replyToMessage)
          }
        } else if (reply.mediaData) {
          sent = await sendWhatsAppMedia(reply.chatId, reply.mediaData, reply.mediaKind, reply.mediaName, reply.mediaMimeType, reply.text || '', replyToMessage)
        } else if (reply.imageData) {
          sent = await sendWhatsAppImage(reply.chatId, reply.imageData, reply.text || '', replyToMessage)
        } else {
          sent = await sendWhatsAppText(reply.chatId, reply.text, reply.messageId)
        }
        await rpc('botmg_log_outgoing', {
          p_code: ACCESS_CODE,
          p_chat_id: reply.chatId,
          p_body: reply.text || (reply.buttons ? `[Botões interativos] ${reply.buttons.map(button => button.text).join(', ')}` : reply.list ? `[Lista interativa] ${(reply.list.sections || []).flatMap(section => section.rows || []).map(row => row.title).join(', ')}` : '[Imagem enviada]'),
          p_waha_response: sent,
          p_is_automatic: true,
        })
        return res.status(200).json({ accepted: true, replied: true, interactive })
      }
      return res.status(200).json({ accepted: true, replied: false, duplicate: Boolean(result?.duplicate), ignored: Boolean(result?.ignored) })
    }

    if (!(await isAdminRequest(req))) {
      return res.status(401).json({ error: 'Sessão inválida. Faça login novamente.' })
    }

    if (action === 'snapshot' && req.method === 'GET') {
      const data = await rpc('botmg_admin_snapshot', { p_code: ACCESS_CODE })
      return res.status(200).json(data)
    }

    if (action === 'snapshot-light' && req.method === 'GET') {
      const data = await rpc('botmg_admin_snapshot_light', { p_code: ACCESS_CODE })
      return res.status(200).json(data)
    }

    if (action === 'stats' && req.method === 'GET') {
      const data = await rpc('botmg_admin_stats', { p_code: ACCESS_CODE })
      return res.status(200).json(data)
    }

    if (action === 'groups' && req.method === 'GET') {
      if (!BASE_URL || !WAHA_API_KEY) {
        return res.status(503).json({ error: 'Conecte o WhatsApp BOTMG para carregar os grupos.' })
      }
      const url = `${BASE_URL}/api/${encodeURIComponent(WAHA_SESSION)}/groups?session=${encodeURIComponent(WAHA_SESSION)}`
      const response = await fetch(url, {
        method: 'GET',
        headers: { 'X-Api-Key': WAHA_API_KEY, Accept: 'application/json', 'ngrok-skip-browser-warning': 'true' },
        signal: AbortSignal.timeout(20000),
      })
      const body = await response.text()
      let groups
      try { groups = body ? JSON.parse(body) : [] } catch { groups = [] }
      if (!response.ok) {
        return res.status(response.status).json({ error: 'Não foi possível consultar os grupos no WhatsApp.' })
      }
      const normalized = (Array.isArray(groups) ? groups : [])
        .map(group => ({ id: String(group.JID || group.id || ''), name: String(group.Name || group.name || '').trim() }))
        .filter(group => group.id.endsWith('@g.us'))
        .sort((a,b) => a.name.localeCompare(b.name, 'pt-BR'))
      return res.status(200).json({ groups: normalized })
    }

    if (action === 'flow-delete' && req.method === 'POST') {
      const payload = req.body || {}
      const data = await rpc('botmg_admin_delete_flow', {
        p_code: ACCESS_CODE,
        p_flow_id: String(payload.id || ''),
      })
      const result = Array.isArray(data) ? data[0] : data
      if (!result || result.ok !== true || result.deleted !== 1) {
        return res.status(404).json({ ok: false, error: 'O fluxo não foi encontrado ou não pôde ser apagado.' })
      }
      return res.status(200).json({ ok: true })
    }

    if (action === 'flow' && req.method === 'POST') {
      const payload = req.body || {}
      const data = await rpc('botmg_admin_save_flow', {
        p_code: ACCESS_CODE,
        p_flow: payload.flow || {},
      })
      const result = Array.isArray(data) ? data[0] : data
      if (!result || result.ok !== true) {
        return res.status(502).json({ ok: false, error: result?.error || 'O banco não confirmou o salvamento do fluxo.' })
      }
      return res.status(200).json(result)
    }

    if (action === 'sync' && req.method === 'POST') {
      const data = await rpc('botmg_admin_sync', {
        p_code: ACCESS_CODE,
        p_payload: req.body || {},
      })
      // A resolved RPC is the authoritative success signal. Normalize the response
      // so every client receives a stable boolean even if PostgREST wraps JSONB.
      const result = Array.isArray(data) ? data[0] : data
      if (result && typeof result === 'object' && result.ok === false) {
        return res.status(502).json({ error: result.error || 'O banco não confirmou a gravação.', ok: false })
      }
      return res.status(200).json({
        ...(result && typeof result === 'object' ? result : {}),
        ok: true,
      })
    }

    return res.status(404).json({ error: 'Ação BOTMG não encontrada.' })
  } catch (error) {
    const status = Number.isInteger(error.status) ? error.status : 502
    return res.status(status >= 400 && status < 600 ? status : 502).json({
      error: error.name === 'TimeoutError'
        ? 'O backend BOTMG demorou para responder. Tente novamente.'
        : error.message || 'Falha ao processar a solicitação BOTMG.',
    })
  }
}
