import { getApps, initializeApp, cert } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'

const RATE_LIMIT_WINDOW_MS = 60 * 1000
const RATE_LIMIT_MAX = 30
const rateMap = new Map()

function rateLimit(key) {
  const now = Date.now()
  const entry = rateMap.get(key) || { count: 0, resetAt: now + RATE_LIMIT_WINDOW_MS }
  if (now > entry.resetAt) { rateMap.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS }); return true }
  if (entry.count >= RATE_LIMIT_MAX) return false
  entry.count++
  rateMap.set(key, entry)
  return true
}

const GLOBAL_DAILY_CAP = 200
const MAX_INPUT_CHARS = 8000
const MAX_OUTPUT_TOKENS = 1024
const ALLOWED_TOOLS = new Set(['citation-generator', 'ai-summarizer'])

async function verifyTurnstile(token, ip) {
  const secret = process.env.TURNSTILE_SECRET_KEY
  if (!secret) return true
  if (!token) return false
  try {
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ secret, response: token, remoteip: ip }),
    })
    const data = await r.json()
    return !!data.success
  } catch {
    return false
  }
}

function initAdmin(env) {
  const apps = getApps()
  if (!apps.length) {
    const sa = env.FIREBASE_SERVICE_ACCOUNT
      ? JSON.parse(env.FIREBASE_SERVICE_ACCOUNT)
      : {
          projectId: env.FIREBASE_PROJECT_ID,
          clientEmail: env.FIREBASE_CLIENT_EMAIL,
          privateKey: env.FIREBASE_PRIVATE_KEY ? env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n') : undefined,
        }
    initializeApp({ credential: cert(sa) })
  }
  return getFirestore()
}

async function checkGlobalCap() {
  const db = initAdmin(process.env)
  const ref = db.collection('publicAiUsage').doc('daily')
  const today = new Date().toISOString().slice(0, 10)
  let allowed = true
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref)
    const data = snap.exists ? snap.data() : {}
    if (data.date !== today) { tx.set(ref, { date: today, count: 1 }); return }
    if ((data.count || 0) >= GLOBAL_DAILY_CAP) { allowed = false; return }
    tx.update(ref, { count: (data.count || 0) + 1 })
  })
  return allowed
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ ok: false, error: 'Method not allowed' })
  }
  const forwarded = req.headers['x-forwarded-for']
  const ip = forwarded ? forwarded.split(',')[0].trim() : 'unknown'

  if (!rateLimit(ip)) {
    res.setHeader('Retry-After', '60')
    return res.status(429).json({ ok: false, error: 'Too many requests. Please slow down.' })
  }

  let body
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {})
  } catch {
    return res.status(400).json({ ok: false, error: 'Invalid request body' })
  }

  const tool = body.tool
  const text = String(body.text || '')
  const turnstileToken = body.turnstileToken

  if (!ALLOWED_TOOLS.has(tool)) {
    return res.status(400).json({ ok: false, error: 'Unknown tool' })
  }
  if (!text || text.length > MAX_INPUT_CHARS) {
    return res.status(400).json({ ok: false, error: `Input must be between 1 and ${MAX_INPUT_CHARS} characters.` })
  }

  const okTurnstile = await verifyTurnstile(turnstileToken, ip)
  if (!okTurnstile) {
    return res.status(403).json({ ok: false, error: 'Verification failed. Please try again.' })
  }

  let capOk = true
  try { capOk = await checkGlobalCap() } catch { capOk = true }
  if (!capOk) {
    return res.status(429).json({ ok: false, error: 'The free limit for today is reached, please try again later.' })
  }

  let messages
  if (tool === 'citation-generator') {
    messages = [
      { role: 'system', content: 'You are an academic citation generator. Return only the requested citation(s), no extra commentary.' },
      { role: 'user', content: 'Generate an APA, IEEE, MLA and Harvard citation for the following source information:\n\n' + text },
    ]
  } else {
    messages = [
      { role: 'system', content: 'You are a helpful assistant. Be concise.' },
      { role: 'user', content: 'Summarize or paraphrase the following text:\n\n' + text },
    ]
  }

  const apiKey = process.env.GROQ_API_KEY
  if (!apiKey) {
    return res.status(500).json({ ok: false, error: 'AI service is not configured.' })
  }

  try {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model: process.env.GROQ_MODEL || 'llama-3.1-8b-instant', messages, temperature: 0.7, max_tokens: MAX_OUTPUT_TOKENS }),
    })
    if (!response.ok) {
      return res.status(502).json({ ok: false, error: 'The AI service is temporarily unavailable. Please try again later.' })
    }
    const data = await response.json()
    const content = data.choices?.[0]?.message?.content || ''
    return res.status(200).json({ ok: true, result: content })
  } catch {
    return res.status(502).json({ ok: false, error: 'The AI service is temporarily unavailable. Please try again later.' })
  }
}
