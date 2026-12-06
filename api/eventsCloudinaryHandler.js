// Shared handler for /api/events-cloudinary.
// Used by both the Vercel serverless function (api/events-cloudinary.js)
// and the Vite dev middleware (vite.config.js) so there is a single source
// of truth. Includes Firebase ID token verification + admin role check and
// the Cloudinary config check.
//
// Authentication is NEVER skipped. There is no environment variable that
// bypasses the Firebase ID token / admin-role check. For tests, inject fakes
// via createHandler({ verifyToken, getUserRole, env }).
import { getApps, initializeApp, cert } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { getAuth } from 'firebase-admin/auth'
import crypto from 'crypto'

const RATE_LIMIT_WINDOW_MS = 60 * 1000
const RATE_LIMIT_MAX = 120
const rateMap = new Map()

function rateLimit(key) {
  const now = Date.now()
  const entry = rateMap.get(key) || { count: 0, resetAt: now + RATE_LIMIT_WINDOW_MS }
  if (now > entry.resetAt) {
    rateMap.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS })
    return { allowed: true, retryAfter: 0 }
  }
  if (entry.count >= RATE_LIMIT_MAX) {
    const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000))
    return { allowed: false, retryAfter }
  }
  entry.count++
  rateMap.set(key, entry)
  return { allowed: true, retryAfter: 0 }
}

// Parse the service account from env. Returns { account } or { error, detail }.
function parseServiceAccount(env) {
  const raw = String(env.FIREBASE_SERVICE_ACCOUNT ?? '').trim().replace(/^['\"]+|['\"]+$/g, '')
  if (!raw) {
    if (env.FIREBASE_PROJECT_ID && env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY) {
      return {
        account: {
          project_id: env.FIREBASE_PROJECT_ID,
          client_email: env.FIREBASE_CLIENT_EMAIL,
          private_key: String(env.FIREBASE_PRIVATE_KEY).replace(/\\\\n/g, '\\n'),
        },
      }
    }
    return { error: 'missing' }
  }
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch (e) {
    // A double-quoted .env value makes dotenv turn \\n into real newlines,
    // which breaks JSON. Tell the user to wrap the value in single quotes.
    return { error: 'not valid JSON (wrap the value in single quotes in .env)', detail: e.message }
  }
  if (!parsed || typeof parsed !== 'object') {
    return { error: 'not valid JSON', detail: 'not an object' }
  }
  if (!parsed.private_key || typeof parsed.private_key !== 'string' ||
      !parsed.private_key.includes('PRIVATE KEY')) {
    return { error: 'private_key malformed' }
  }
  // Normalize escaped \\n sequences into real newlines (single-quoted .env case).
  parsed.private_key = parsed.private_key.replace(/\\\\n/g, '\\n')
  if (!parsed.project_id) {
    return { error: 'project_id missing in service account' }
  }
  return { account: parsed }
}

// Decode a JWT payload WITHOUT verifying it (base64url, no secret).
function decodeJwtProject(token) {
  try {
    const parts = String(token).split('.')
    if (parts.length < 2) return null
    const payload = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const padded = payload + '='.repeat((4 - (payload.length % 4)) % 4)
    const json = Buffer.from(padded, 'base64').toString('utf8')
    const obj = JSON.parse(json)
    // aud is the project id for Firebase ID tokens; iss is https://securetoken.google.com/<project>.
    if (obj.aud) return String(obj.aud)
    if (typeof obj.iss === 'string') {
      const m = obj.iss.match(/securetoken\.google\.com\/(.+)$/)
      if (m) return m[1]
    }
    return null
  } catch {
    return null
  }
}

// Real Firebase ID token verifier (default).
async function realVerifyToken(req, env) {
  const authHeader = req.headers.authorization || ''
  const match = authHeader.match(/^Bearer\s+(.+)$/)
  if (!match) throw new Error('Missing authorization token')
  // Ensure admin is initialized with the parsed account.
  initFirebaseAdmin(env)
  const decoded = await getAuth().verifyIdToken(match[1])
  return decoded
}

let adminAppInstance = null
let adminDbInstance = null
function initFirebaseAdmin(env) {
  if (adminDbInstance) return adminDbInstance
  const parsed = parseServiceAccount(env)
  if (parsed.error) return null
  const apps = getApps()
  if (!apps.length) {
    initializeApp({ credential: cert(parsed.account) })
  }
  adminDbInstance = getFirestore()
  return adminDbInstance
}

// Real admin-role lookup (default).
async function realGetUserRole(uid, env) {
  const db = initFirebaseAdmin(env)
  if (!db) throw new Error('firebase_admin_not_configured')
  const userDoc = await db.collection('users').doc(uid).get()
  if (!userDoc.exists) throw new Error('User not found')
  return userDoc.data().role
}

export function cloudinarySign(paramsToSign, secret) {
  const raw = secret !== undefined ? secret : (process.env.CLOUDINARY_EVENTS_API_SECRET)
  const s = String(raw ?? '').trim().replace(/^['\"]+|['\"]+$/g, '')
  const sorted = Object.keys(paramsToSign)
    .filter((k) => paramsToSign[k] !== undefined && paramsToSign[k] !== '')
    .sort()
    .map((k) => `${k}=${paramsToSign[k]}`)
    .join('&')
  return crypto.createHash('sha1').update(sorted + s).digest('hex')
}

export function isValidEventPublicId(publicId, eventId) {
  if (typeof publicId !== 'string') return false
  if (publicId.includes('..')) return false
  if (publicId.includes('//')) return false
  if (publicId.startsWith('/') || publicId.endsWith('/')) return false
  const expectedPrefix = `events/${eventId}/`
  return publicId.startsWith(expectedPrefix)
}

export function createHandler(options = {}) {
  const env = options.env || process.env
  const verifyToken = options.verifyToken || ((req) => realVerifyToken(req, env))
  const getUserRole = options.getUserRole || ((uid) => realGetUserRole(uid, env))

  const clean = (v) => String(v ?? '').trim().replace(/^['\"]+|['\"]+$/g, '')
  const CN = () => clean(env.CLOUDINARY_EVENTS_CLOUD_NAME)
  const AK = () => clean(env.CLOUDINARY_EVENTS_API_KEY)
  const AS = () => clean(env.CLOUDINARY_EVENTS_API_SECRET)

  return async function handler(req, res) {
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST')
      return res.status(405).json({ ok: false, error: 'Method not allowed' })
    }

    const forwarded = req.headers['x-forwarded-for']
    const ip = forwarded ? forwarded.split(',')[0].trim() : 'unknown'
    const rateKey = `${ip}:${req.headers.authorization || 'anon'}`
    const rl = rateLimit(rateKey)
    if (!rl.allowed) {
      res.setHeader('Retry-After', String(rl.retryAfter))
      return res.status(429).json({ ok: false, error: 'Rate limit exceeded. Try again later.', retryAfter: rl.retryAfter })
    }

    // 1. missing token (checked before admin config so unauth callers get 401).
    const authHeader = req.headers.authorization || ''
    const match = authHeader.match(/^Bearer\s+(.+)$/)
    if (!match) {
      return res.status(401).json({ ok: false, error: 'missing_token' })
    }
    const token = match[1]

    // 0. Firebase Admin must be configured.
    const parsed = parseServiceAccount(env)
    if (parsed.error) {
      console.error('[events-cloudinary] firebase_admin_not_configured:', parsed.error, parsed.detail || '')
      return res.status(500).json({ ok: false, error: 'firebase_admin_not_configured', detail: parsed.error })
    }
    const serviceProjectId = parsed.account.project_id

    // Log the three project ids for diagnostics (not secret).
    const clientProjectId = env.VITE_FIREBASE_PROJECT_ID || env.FIREBASE_PROJECT_ID
    console.error('[events-cloudinary] project ids -> service_account:', serviceProjectId,
      '| client VITE_FIREBASE_PROJECT_ID:', clientProjectId || '(unset)')

    // 2. project mismatch check (decode JWT payload without verifying).
    const jwtProject = decodeJwtProject(token)
    if (jwtProject && jwtProject !== serviceProjectId) {
      console.error('[events-cloudinary] token_project_mismatch -> token project:', jwtProject,
        '| service account project:', serviceProjectId)
      return res.status(401).json({ ok: false, error: 'token_project_mismatch' })
    }

    // 3. verify token (real Firebase check).
    let decoded
    try {
      decoded = await verifyToken(req)
    } catch (err) {
      console.error('[events-cloudinary] invalid_token, firebase code:', err?.code || '(none)',
        '| message:', err?.message || err)
      return res.status(401).json({ ok: false, error: 'invalid_token' })
    }

    // 4. role lookup.
    let role
    try {
      role = await getUserRole(decoded.uid)
    } catch (err) {
      console.error('[events-cloudinary] role lookup failed:', err?.code || err?.message || err)
      if (/not found|required|permission/i.test(err?.message || '')) {
        return res.status(403).json({ ok: false, error: 'not_admin' })
      }
      return res.status(500).json({ ok: false, error: 'firebase_admin_not_configured' })
    }
    if (role !== 'admin' && role !== 'super_admin') {
      return res.status(403).json({ ok: false, error: 'not_admin' })
    }

    let body
    try {
      body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {})
    } catch {
      return res.status(400).json({ ok: false, error: 'Invalid request body' })
    }

    const { action } = body

    // status action reports config without requiring it.
    if (action === 'status') {
      const cloudName = CN()
      const apiKey = AK()
      const apiSecret = AS()
      const missing = []
      if (!cloudName) missing.push('CLOUDINARY_EVENTS_CLOUD_NAME')
      if (!apiKey) missing.push('CLOUDINARY_EVENTS_API_KEY')
      if (!apiSecret) missing.push('CLOUDINARY_EVENTS_API_SECRET')
      return res.status(200).json({
        ok: true,
        configured: missing.length === 0,
        missing,
      })
    }

    const cloudName = CN()
    const apiKey = AK()
    const apiSecret = AS()
    const missingCfg = []
    if (!cloudName) missingCfg.push('CLOUDINARY_EVENTS_CLOUD_NAME')
    if (!apiKey) missingCfg.push('CLOUDINARY_EVENTS_API_KEY')
    if (!apiSecret) missingCfg.push('CLOUDINARY_EVENTS_API_SECRET')
    if (missingCfg.length > 0 && (action === 'sign' || action === 'delete')) {
      console.error('[events-cloudinary] cloudinary_not_configured, missing:', missingCfg.join(', '))
      return res.status(500).json({
        ok: false,
        error: 'cloudinary_not_configured',
        missing: missingCfg,
      })
    }

    if (action === 'sign') {
      const { eventId } = body
      if (!eventId || typeof eventId !== 'string') {
        return res.status(400).json({ ok: false, error: 'Missing eventId' })
      }
      if (!/^[a-zA-Z0-9_-]+$/.test(eventId)) {
        return res.status(400).json({ ok: false, error: 'Invalid eventId' })
      }
      const timestamp = Math.round(new Date().getTime() / 1000)
      const folder = `events/${eventId}`
      const paramsToSign = { folder, timestamp, allowed_formats: 'jpg,jpeg,png,webp' }
      if (process.env.NODE_ENV !== 'production') {
        const dbg = Object.keys(paramsToSign).filter(k => paramsToSign[k] !== undefined && paramsToSign[k] !== '').sort().map(k => k + '=' + paramsToSign[k]).join('&')
        console.log('[events-cloudinary] sign params string (no secret):', dbg)
      }
      const signature = cloudinarySign(paramsToSign, apiSecret)
      return res.status(200).json({
        ok: true,
        cloud_name: cloudName,
        api_key: apiKey,
        timestamp,
        signature,
        folder,
        allowed_formats: 'jpg,jpeg,png,webp',
      })
    }

    if (action === 'delete') {
      const { eventId, publicIds } = body
      if (!eventId || typeof eventId !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(eventId)) {
        return res.status(400).json({ ok: false, error: 'Missing or invalid eventId' })
      }
      if (!Array.isArray(publicIds) || publicIds.length === 0) {
        return res.status(400).json({ ok: false, error: 'Missing publicIds array' })
      }
      for (const pid of publicIds) {
        if (!isValidEventPublicId(pid, eventId)) {
          return res.status(400).json({ ok: false, error: `Invalid public_id: ${pid}` })
        }
      }
      const deleteParams = {
        public_ids: publicIds.join(','),
        type: 'upload',
        timestamp: Math.round(new Date().getTime() / 1000),
      }
      const deleteSignature = cloudinarySign(deleteParams, apiSecret)
      try {
        const deleteRes = await fetch(
          `https://api.cloudinary.com/v1_1/${cloudName}/image/delete`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...deleteParams, signature: deleteSignature, api_key: apiKey }),
          }
        )
        const deleteData = await deleteRes.json()
        if (!deleteRes.ok) {
          return res.status(502).json({
            ok: false,
            error: `Cloudinary delete failed: ${deleteData.error?.message || deleteData.message || 'unknown'}`,
          })
        }
        return res.status(200).json({ ok: true, result: deleteData })
      } catch (err) {
        return res.status(502).json({ ok: false, error: err.message || 'Delete failed' })
      }
    }

    if (action === 'status') {
      const missing = []
      if (!CN()) missing.push('CLOUDINARY_EVENTS_CLOUD_NAME')
      if (!AK()) missing.push('CLOUDINARY_EVENTS_API_KEY')
      if (!AS()) missing.push('CLOUDINARY_EVENTS_API_SECRET')
      return res.status(200).json({
        ok: true,
        configured: missing.length === 0,
        missing,
      })
    }

    return res.status(400).json({ ok: false, error: 'Unknown action' })
  }
}

// Default handler for production (Vercel) and dev middleware.
export default createHandler()

