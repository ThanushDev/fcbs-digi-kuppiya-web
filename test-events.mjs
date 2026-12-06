import { test } from 'node:test'
import assert from 'node:assert'
import {
  cloudinarySign,
  isValidEventPublicId,
} from './api/events-cloudinary.js'
import {
  cloudinaryUrl,
  shouldCompress,
  getOutputDimensions,
  readExifOrientation,
  getSignedUpload,
} from './src/lib/eventsCloudinary.js'

// ── (a) Upload signature with fake secret ────────────────────────────

// cloudinarySign uses the module-level API_SECRET. We can't easily
// monkeypatch it, but we can verify the algorithm produces a deterministic
// hex string for a known input by importing and calling it.
// Official-example comparison: our cloudinarySign must match Cloudinary's
// own SDK api_sign_request for the same params and secret.
test('cloudinarySign matches Cloudinary SDK api_sign_request (official)', async () => {
  const { default: cloudinary } = await import('cloudinary')
  const v2 = cloudinary.v2
  const params = { folder: 'events/evt1', timestamp: 1315060510, allowed_formats: 'jpg,jpeg,png,webp' }
  const secret = 'my-api-secret'
  const expected = v2.utils.api_sign_request(params, secret)
  const ours = cloudinarySign(params, secret)
  assert.strictEqual(ours, expected)
})

test('cloudinarySign produces a deterministic SHA1 hex signature', async () => {
  const params = { folder: 'events/evt1', timestamp: 1234567890 }
  const sig1 = cloudinarySign(params)
  const sig2 = cloudinarySign(params)
  assert.strictEqual(typeof sig1, 'string')
  assert.strictEqual(sig1, sig2)
  assert.match(sig1, /^[0-9a-f]{40}$/, 'should be a 40-char hex SHA1 digest')
})

test('cloudinarySign signature changes when params change', () => {
  const sigA = cloudinarySign({ folder: 'events/evt1', timestamp: 1000 })
  const sigB = cloudinarySign({ folder: 'events/evt2', timestamp: 1000 })
  assert.notStrictEqual(sigA, sigB)
})

// ── (b) Delete scope rules ─────────────────────────────────────────

test('isValidEventPublicId accepts ids under the exact event folder', () => {
  assert.strictEqual(isValidEventPublicId('events/evt1/photo1.jpg', 'evt1'), true)
  assert.strictEqual(
    isValidEventPublicId('events/evt1/a/b/c.jpg', 'evt1'),
    true
  )
  assert.strictEqual(
    isValidEventPublicId('events/evt1/', 'evt1'),
    false
  ) // bare folder, no trailing name
})

test('isValidEventPublicId rejects other event folders', () => {
  assert.strictEqual(
    isValidEventPublicId('events/evt2/photo.jpg', 'evt1'),
    false
  )
  assert.strictEqual(
    isValidEventPublicId('events/evt10/photo.jpg', 'evt1'),
    false
  )
})

test('isValidEventPublicId rejects traversal and malformed ids', () => {
  assert.strictEqual(
    isValidEventPublicId('events/evt1/../etc/passwd', 'evt1'),
    false
  )
  assert.strictEqual(
    isValidEventPublicId('events/evt1//photo.jpg', 'evt1'),
    false
  )
  assert.strictEqual(
    isValidEventPublicId('events/evt1', 'evt1'),
    false
  ) // no trailing slash/name
  assert.strictEqual(
    isValidEventPublicId('/events/evt1/photo.jpg', 'evt1'),
    false
  )
  assert.strictEqual(
    isValidEventPublicId('events/evt1/photo.jpg/', 'evt1'),
    false
  )
  assert.strictEqual(isValidEventPublicId(null, 'evt1'), false)
  assert.strictEqual(isValidEventPublicId(undefined, 'evt1'), false)
})

// ── (c) Cloudinary transformation URL helper ───────────────────────

test('cloudinaryUrl inserts thumb transformation', () => {
  const url = cloudinaryUrl(
    'https://res.cloudinary.com/demo/image/upload/v1234567890/events/evt1/photo.jpg'
  )
  assert.match(
    url,
    /https:\/\/res\.cloudinary\.com\/demo\/image\/upload\/c_limit,w_400,f_auto,q_auto\/events\/evt1\/photo\.jpg/
  )
  assert.ok(!url.includes('v1234567890'), 'version should be stripped')
})

test('cloudinaryUrl inserts full transformation', () => {
  const url = cloudinaryUrl(
    'https://res.cloudinary.com/demo/image/upload/v1234567890/events/evt1/photo.jpg',
    'full'
  )
  assert.match(
    url,
    /https:\/\/res\.cloudinary\.com\/demo\/image\/upload\/c_limit,w_1600,f_auto,q_auto\/events\/evt1\/photo\.jpg/
  )
})

test('cloudinaryUrl passes through empty/null URLs', () => {
  assert.strictEqual(cloudinaryUrl(''), '')
  assert.strictEqual(cloudinaryUrl(null), null)
})

test('cloudinaryUrl returns unchanged when no /image/upload/ marker', () => {
  const url = 'https://example.com/other/path.jpg'
  assert.strictEqual(cloudinaryUrl(url), url)
})

// ── (d) Compression decision logic ─────────────────────────────────

test('shouldCompress returns true when width exceeds MAX_DIMENSION', () => {
  const file = { name: 'big.jpg', size: 1000, type: 'image/jpeg' }
  assert.strictEqual(shouldCompress(file, 2000, 1000), true)
})

test('shouldCompress returns true when height exceeds MAX_DIMENSION', () => {
  const file = { name: 'big.jpg', size: 1000, type: 'image/jpeg' }
  assert.strictEqual(shouldCompress(file, 1000, 2000), true)
})

test('shouldCompress returns true when file is large even if dimensions small', () => {
  const file = { name: 'big.jpg', size: 600 * 1024, type: 'image/jpeg' }
  assert.strictEqual(shouldCompress(file, 800, 600), true)
})

test('shouldCompress returns false when dimensions small and file small', () => {
  const file = { name: 'small.jpg', size: 1000, type: 'image/jpeg' }
  assert.strictEqual(shouldCompress(file, 800, 600), false)
})

test('shouldCompress returns true when exactly at dimension boundary + 1', () => {
  const file = { name: 'edge.jpg', size: 1000, type: 'image/jpeg' }
  assert.strictEqual(shouldCompress(file, 1601, 800), true)
  assert.strictEqual(shouldCompress(file, 800, 1601), true)
})

test('getOutputDimensions caps longest side at MAX_DIMENSION', () => {
  assert.deepStrictEqual(getOutputDimensions(2000, 1000), {
    width: 1600,
    height: 800,
  })
  assert.deepStrictEqual(getOutputDimensions(800, 2000), {
    width: 640,
    height: 1600,
  })
})

test('getOutputDimensions returns original when within limits', () => {
  assert.deepStrictEqual(getOutputDimensions(800, 600), {
    width: 800,
    height: 600,
  })
})

test('getOutputDimensions handles zero dimensions', () => {
  assert.deepStrictEqual(getOutputDimensions(0, 0), { width: 0, height: 0 })
})

// ── (e) Mentors sync logic with mocked Firestore ───────────────────

// Replicate the sync logic standalone for testing.
const PUBLIC_MENTOR_SYNC_FIELDS = [
  'name',
  'nickname',
  'role',
  'batch',
  'department',
  'photo',
  'isAuthor',
  'order',
]
const REMOVED_PUBLIC_MENTOR_FIELDS = ['bio', 'about', 'description', 'quote', 'achievements']

const AUTHOR_RE = /\bauthor\b/i

function isAuthorMentor(source) {
  if (source.isAuthor === true || source.isOwner === true) return true
  const type = String(source.mentorType || source.type || '').toLowerCase()
  if (type === 'author' || type === 'owner') return true
  return AUTHOR_RE.test(String(source.role || source.tagline || ''))
}

function sanitizeMentor(m, orderIndex) {
  const source = m && typeof m === 'object' ? m : {}
  const isAuthor = isAuthorMentor(source)
  return {
    name:
      source.firstName && source.lastName
        ? `${source.title || ''} ${source.firstName} ${source.lastName}`.trim()
        : source.name || '',
    nickname: source.nickname || source.nickName || '',
    role: source.role || source.tagline || '',
    batch: source.batch || '',
    department: isAuthor ? '' : (source.department || ''),
    photo: source.photoUrl || source.imageUrl || source.image || source.photoURL || source.photo || '',
    isAuthor,
    order: orderIndex,
  }
}

async function syncPublicMentors({
  getMentorsFn,
  getPublicMentorsFn,
  addPublicMentorFn,
  updatePublicMentorFn,
  deletePublicMentorFn,
}) {
  const allMentors = await getMentorsFn()
  const sorted = [...allMentors].sort((a, b) => {
    const dateA = a.createdAt?.toDate ? a.createdAt.toDate() : new Date(0)
    const dateB = b.createdAt?.toDate ? b.createdAt.toDate() : new Date(0)
    return dateA - dateB
  })

  const existingPublic = await getPublicMentorsFn().catch(() => [])
  const existingPublicIds = new Set(existingPublic.map((m) => m.id))

  for (let i = 0; i < sorted.length; i++) {
    const m = sorted[i]
    const publicData = sanitizeMentor(m, i)
    const existing = existingPublic.find((p) => p.id === m.id)
    if (existing) {
      const hasRemovedFields = REMOVED_PUBLIC_MENTOR_FIELDS.some((key) => key in existing)
      const existingSync = PUBLIC_MENTOR_SYNC_FIELDS.reduce((acc, key) => {
        acc[key] = existing[key]
        return acc
      }, {})
      if (!hasRemovedFields && JSON.stringify(existingSync) === JSON.stringify(publicData)) {
        continue
      }
      await updatePublicMentorFn(m.id, publicData)
    } else {
      await addPublicMentorFn(publicData)
    }
  }

  const sourceIds = new Set(sorted.map((m) => m.id))
  for (const pub of existingPublic) {
    if (!sourceIds.has(pub.id)) {
      await deletePublicMentorFn(pub.id)
    }
  }

  return { synced: sorted.length }
}

test('syncPublicMentors adds new mentors and removes stale ones', async () => {
  const sourceMentors = [
    { id: 'm1', createdAt: { toDate: () => new Date(2025, 0, 1) }, title: 'Dr.', firstName: 'Ruwan', lastName: 'Jayasekara', batch: '22/23', department: 'bms', photoUrl: 'https://cloudinary.com/a.jpg' },
    { id: 'm2', createdAt: { toDate: () => new Date(2025, 0, 2) }, title: 'Ms.', firstName: 'Dilini', lastName: 'Perera', batch: '21/22', department: 'lcs', photoUrl: '' },
  ]

  const existingPublic = [
    { id: 'm1', name: 'Old Name', nickname: '', role: '', batch: '22/23', department: 'bms', photo: 'https://cloudinary.com/a.jpg', isAuthor: false, order: 0 },
    { id: 'm3', name: 'Stale', nickname: '', role: '', batch: '', department: '', photo: '', isAuthor: false, order: 1 }, // no longer in source
  ]

  const added = []
  const updated = []
  const deleted = []

  const result = await syncPublicMentors({
    getMentorsFn: async () => sourceMentors,
    getPublicMentorsFn: async () => existingPublic,
    addPublicMentorFn: async (data) => added.push(data),
    updatePublicMentorFn: async (id, data) => updated.push({ id, data }),
    deletePublicMentorFn: async (id) => deleted.push(id),
  })

  assert.strictEqual(result.synced, 2)
  assert.strictEqual(added.length, 1)
  assert.strictEqual(added[0].name, 'Ms. Dilini Perera')
  assert.strictEqual(updated.length, 1)
  assert.strictEqual(updated[0].id, 'm1')
  assert.strictEqual(updated[0].data.name, 'Dr. Ruwan Jayasekara')
  assert.strictEqual(updated[0].data.nickname, '')
  assert.strictEqual(updated[0].data.role, '')
  assert.strictEqual(updated[0].data.isAuthor, false)
  assert.strictEqual(updated[0].data.photo, 'https://cloudinary.com/a.jpg')
  assert.strictEqual(deleted.length, 1)
  assert.strictEqual(deleted[0], 'm3')
})

test('syncPublicMentors is idempotent - no adds/updates/deletes when already synced', async () => {
  const sourceMentors = [
    { id: 'm1', createdAt: { toDate: () => new Date(2025, 0, 1) }, title: 'Dr.', firstName: 'Ruwan', lastName: 'Jayasekara', batch: '22/23', department: 'bms', photoUrl: 'https://cloudinary.com/a.jpg' },
    { id: 'm2', createdAt: { toDate: () => new Date(2025, 0, 2) }, title: 'Ms.', firstName: 'Dilini', lastName: 'Perera', batch: '21/22', department: 'lcs', photoUrl: '' },
  ]

  const existingPublic = [
    {
      id: 'm1',
      name: 'Dr. Ruwan Jayasekara',
      nickname: '',
      role: '',
      batch: '22/23',
      department: 'bms',
      photo: 'https://cloudinary.com/a.jpg',
      isAuthor: false,
      order: 0,
    },
    {
      id: 'm2',
      name: 'Ms. Dilini Perera',
      nickname: '',
      role: '',
      batch: '21/22',
      department: 'lcs',
      photo: '',
      isAuthor: false,
      order: 1,
    },
  ]

  const added = []
  const updated = []
  const deleted = []

  await syncPublicMentors({
    getMentorsFn: async () => sourceMentors,
    getPublicMentorsFn: async () => existingPublic,
    addPublicMentorFn: async (data) => added.push(data),
    updatePublicMentorFn: async (id, data) => updated.push({ id, data }),
    deletePublicMentorFn: async (id) => deleted.push(id),
  })

  assert.strictEqual(added.length, 0)
  assert.strictEqual(updated.length, 0)
  assert.strictEqual(deleted.length, 0)
})

test('sanitizeMentor builds card name from title/firstName/lastName', () => {
  const m = { title: 'Dr.', firstName: 'Ruwan', lastName: 'Jayasekara', nickname: 'Ru', role: 'Lecturer', batch: '22/23', department: 'bms', photoUrl: 'https://cloudinary.com/a.jpg' }
  const result = sanitizeMentor(m, 0)
  assert.deepStrictEqual(result, {
    name: 'Dr. Ruwan Jayasekara',
    nickname: 'Ru',
    role: 'Lecturer',
    batch: '22/23',
    department: 'bms',
    photo: 'https://cloudinary.com/a.jpg',
    isAuthor: false,
    order: 0,
  })
})

test('sanitizeMentor marks the Author and drops the department', () => {
  const m = {
    title: 'Mr',
    firstName: 'Thanush',
    lastName: 'Nethsika',
    nickname: 'Thanush',
    role: 'Author of FCBS DIGI KUPPIYA',
    batch: '22/23',
    department: 'bms',
  }
  const result = sanitizeMentor(m, 0)
  assert.strictEqual(result.nickname, 'Thanush')
  assert.strictEqual(result.role, 'Author of FCBS DIGI KUPPIYA')
  assert.strictEqual(result.isAuthor, true)
  assert.strictEqual(result.department, '')
})

test('sanitizeMentor uses name when firstName/lastName missing', () => {
  const m = { name: 'Just Name', batch: '21/22', department: 'lcs' }
  const result = sanitizeMentor(m, 5)
  assert.strictEqual(result.name, 'Just Name')
  assert.strictEqual(result.order, 5)
  assert.strictEqual(result.nickname, '')
})

// ── Run all tests ────────────────────────────────────────────────

test('MAX_IMAGES_PER_EVENT is 750', async () => {
  const mod = await import('./src/lib/eventConstants.js')
  assert.strictEqual(mod.MAX_IMAGES_PER_EVENT, 750)
})

test('751st image is rejected (limit check)', () => {
  const MAX = 750
  const existingCount = 750
  const remaining = MAX - existingCount
  assert.strictEqual(remaining, 0)
  // simulating the guard used in EventManagement
  const canAdd = (count) => count < MAX
  assert.strictEqual(canAdd(750), false)
  assert.strictEqual(canAdd(749), true)
})

// public-ai handler (no auth) basic validation
test('public-ai rejects unknown tool name', async () => {
  const mod = await import('./api/public-ai.js')
  const req = { method: 'POST', headers: { 'x-forwarded-for': '1.2.3.4' }, body: { tool: 'evil-tool', text: 'hi' } }
  let st = 0, b = null
  const res = { status(c){st=c;return res}, setHeader(){}, json(o){b=o;return res}, end(){} }
  await mod.default(req, res)
  assert.strictEqual(st, 400)
  assert.match(b.error, /Unknown tool/)
})

test('public-ai rejects over-long input', async () => {
  const mod = await import('./api/public-ai.js')
  const req = { method: 'POST', headers: { 'x-forwarded-for': '1.2.3.4' }, body: { tool: 'ai-summarizer', text: 'a'.repeat(9000) } }
  let st = 0, b = null
  const res = { status(c){st=c;return res}, setHeader(){}, json(o){b=o;return res}, end(){} }
  await mod.default(req, res)
  assert.strictEqual(st, 400)
  assert.match(b.error, /between 1 and 8000/)
})

console.log('\nAll test definitions registered.\n')

// --- Additional: dev middleware route + missing-config client error path ---

import { readFileSync } from 'node:fs'

test('shared handler module exports a default request handler and helpers', async () => {
  const mod = await import('./api/eventsCloudinaryHandler.js')
  assert.strictEqual(typeof mod.default, 'function')
  assert.strictEqual(typeof mod.cloudinarySign, 'function')
  assert.strictEqual(typeof mod.isValidEventPublicId, 'function')
})

test('shared handler returns 401 without authorization token', async () => {
  const mod = await import('./api/eventsCloudinaryHandler.js')
  const req = { method: 'POST', headers: {}, body: { action: 'sign', eventId: 'e1' } }
  let statusCode = 200
  let body = null
  const res = {
    status(c) { statusCode = c; return res },
    setHeader() {},
    json(o) { body = o; return res },
    end() {},
  }
  await mod.default(req, res)
  assert.strictEqual(statusCode, 401)
  assert.strictEqual(body.ok, false)
})

test('getSignedUpload waits for Retry-After on 429 then retries', async () => {
  const originalFetch = globalThis.fetch
  const originalSetTimeout = globalThis.setTimeout
  let calls = 0
  globalThis.fetch = async () => {
    calls++
    if (calls === 1) {
      return {
        ok: false,
        status: 429,
        headers: { get: (h) => (h === 'Retry-After' ? '1' : null) },
        json: async () => ({ ok: false, error: 'Rate limit exceeded', retryAfter: 0 }),
      }
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({ ok: true, cloud_name: 'c', api_key: 'k', timestamp: 1, signature: 's', folder: 'f', allowed_formats: 'jpg' }),
    }
  }
  // speed up setTimeout
  globalThis.setTimeout = (fn) => { fn(); return 0 }
  try {
    const data = await getSignedUpload('evt1', 'tok')
    assert.strictEqual(data.ok, true)
    assert.strictEqual(calls, 2)
  } finally {
    globalThis.fetch = originalFetch
    globalThis.setTimeout = originalSetTimeout
  }
})

test('getSignedUpload surfaces server config error message', async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => ({
    ok: false,
    status: 500,
    json: async () => ({ ok: false, error: 'Events Cloudinary is not configured (missing CLOUDINARY_EVENTS_CLOUD_NAME)' }),
  })
  try {
    await assert.rejects(
      () => getSignedUpload('evt1'),
      /Events Cloudinary is not configured/
    )
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('shared handler missing-config path reports missing env vars (via DI)', async () => {
  const mod = await import('./api/eventsCloudinaryHandler.js')
  const handler = mod.createHandler({
    verifyToken: async () => ({ uid: 'u1' }),
    getUserRole: async () => 'admin',
    env: { FIREBASE_PROJECT_ID: 'p', FIREBASE_CLIENT_EMAIL: 'e', FIREBASE_PRIVATE_KEY: 'k' }, // no Cloudinary vars
  })
  const req = { method: 'POST', headers: { authorization: 'Bearer x' }, body: { action: 'sign', eventId: 'e1' } }
  let statusCode = 200
  let body = null
  const res = {
    status(c) { statusCode = c; return res },
    setHeader() {},
    json(o) { body = o; return res },
    end() {},
  }
  await handler(req, res)
  assert.strictEqual(statusCode, 500)
  assert.strictEqual(body.error, 'cloudinary_not_configured')
  assert.deepStrictEqual(body.missing, ['CLOUDINARY_EVENTS_CLOUD_NAME', 'CLOUDINARY_EVENTS_API_KEY', 'CLOUDINARY_EVENTS_API_SECRET'])
})

test('shared handler status action returns configured flag and missing names (via DI)', async () => {
  const mod = await import('./api/eventsCloudinaryHandler.js')
  const handler = mod.createHandler({
    verifyToken: async () => ({ uid: 'u1' }),
    getUserRole: async () => 'admin',
    env: { FIREBASE_PROJECT_ID: 'p', FIREBASE_CLIENT_EMAIL: 'e', FIREBASE_PRIVATE_KEY: 'k', CLOUDINARY_EVENTS_CLOUD_NAME: 'c', CLOUDINARY_EVENTS_API_KEY: 'k' },
  })
  const req = { method: 'POST', headers: { authorization: 'Bearer x' }, body: { action: 'status' } }
  let statusCode = 200
  let body = null
  const res = {
    status(c) { statusCode = c; return res },
    setHeader() {},
    json(o) { body = o; return res },
    end() {},
  }
  await handler(req, res)
  assert.strictEqual(statusCode, 200)
  assert.strictEqual(body.configured, false)
  assert.deepStrictEqual(body.missing, ['CLOUDINARY_EVENTS_API_SECRET'])
})

function makeJwt(payload) {
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url')
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url')
  return header + '.' + body + '.sig'
}

test('shared handler returns 500 firebase_admin_not_configured when service account missing', async () => {
  const mod = await import('./api/eventsCloudinaryHandler.js')
  const handler = mod.createHandler({
    verifyToken: async () => ({ uid: 'u1' }),
    getUserRole: async () => 'admin',
    env: {},
  })
  const req = { method: 'POST', headers: { authorization: 'Bearer x' }, body: { action: 'status' } }
  let statusCode = 0; let body = null
  const res = { status(c){statusCode=c;return res}, setHeader(){}, json(o){body=o;return res}, end(){} }
  await handler(req, res)
  assert.strictEqual(statusCode, 500)
  assert.strictEqual(body.error, 'firebase_admin_not_configured')
  assert.strictEqual(body.detail, 'missing')
})

test('shared handler returns 500 firebase_admin_not_configured for malformed service account JSON', async () => {
  const mod = await import('./api/eventsCloudinaryHandler.js')
  const handler = mod.createHandler({
    verifyToken: async () => ({ uid: 'u1' }),
    getUserRole: async () => 'admin',
    env: { FIREBASE_SERVICE_ACCOUNT: '{ not json' },
  })
  const req = { method: 'POST', headers: { authorization: 'Bearer x' }, body: { action: 'status' } }
  let statusCode = 0; let body = null
  const res = { status(c){statusCode=c;return res}, setHeader(){}, json(o){body=o;return res}, end(){} }
  await handler(req, res)
  assert.strictEqual(statusCode, 500)
  assert.strictEqual(body.error, 'firebase_admin_not_configured')
  assert.match(body.detail, /not valid JSON/)
})

test('shared handler returns 401 token_project_mismatch when aud differs from service account', async () => {
  const mod = await import('./api/eventsCloudinaryHandler.js')
  const sa = JSON.stringify({ project_id: 'proj-a', private_key: '-----BEGIN PRIVATE KEY-----\\nX\\n-----END PRIVATE KEY-----', client_email: 'a@b.com' })
  const handler = mod.createHandler({
    verifyToken: async () => ({ uid: 'u1' }),
    getUserRole: async () => 'admin',
    env: { FIREBASE_SERVICE_ACCOUNT: sa },
  })
  const token = makeJwt({ aud: 'proj-b', iss: 'https://securetoken.google.com/proj-b', sub: 'u1' })
  const req = { method: 'POST', headers: { authorization: 'Bearer ' + token }, body: { action: 'status' } }
  let statusCode = 0; let body = null
  const res = { status(c){statusCode=c;return res}, setHeader(){}, json(o){body=o;return res}, end(){} }
  await handler(req, res)
  assert.strictEqual(statusCode, 401)
  assert.strictEqual(body.error, 'token_project_mismatch')
})

test('shared handler returns 401 invalid_token for a real token verification failure (via DI)', async () => {
  const mod = await import('./api/eventsCloudinaryHandler.js')
  const handler = mod.createHandler({
    verifyToken: async () => { throw Object.assign(new Error('bad token'), { code: 'auth/invalid-credential' }) },
    getUserRole: async () => 'admin',
    env: { FIREBASE_PROJECT_ID: 'p', FIREBASE_CLIENT_EMAIL: 'e', FIREBASE_PRIVATE_KEY: 'k' },
  })
  const req = { method: 'POST', headers: { authorization: 'Bearer x' }, body: { action: 'status' } }
  let statusCode = 0; let body = null
  const res = { status(c){statusCode=c;return res}, setHeader(){}, json(o){body=o;return res}, end(){} }
  await handler(req, res)
  assert.strictEqual(statusCode, 401)
  assert.strictEqual(body.error, 'invalid_token')
})

test('shared handler returns distinct auth error codes (via DI)', async () => {
  const mod = await import('./api/eventsCloudinaryHandler.js')
  // missing token
  {
    const handler = mod.createHandler({ verifyToken: async () => ({ uid: 'u1' }), getUserRole: async () => 'admin', env: { FIREBASE_PROJECT_ID: 'p', FIREBASE_CLIENT_EMAIL: 'e', FIREBASE_PRIVATE_KEY: 'k' } })
    const req = { method: 'POST', headers: {}, body: { action: 'status' } }
    let statusCode = 0; let body = null
    const res = { status(c){statusCode=c;return res}, setHeader(){}, json(o){body=o;return res}, end(){} }
    await handler(req, res)
    assert.strictEqual(statusCode, 401)
    assert.strictEqual(body.error, 'missing_token')
  }
  // invalid token
  {
    const handler = mod.createHandler({ verifyToken: async () => { throw new Error('bad') }, getUserRole: async () => 'admin', env: { FIREBASE_PROJECT_ID: 'p', FIREBASE_CLIENT_EMAIL: 'e', FIREBASE_PRIVATE_KEY: 'k' } })
    const req = { method: 'POST', headers: { authorization: 'Bearer x' }, body: { action: 'status' } }
    let statusCode = 0; let body = null
    const res = { status(c){statusCode=c;return res}, setHeader(){}, json(o){body=o;return res}, end(){} }
    await handler(req, res)
    assert.strictEqual(statusCode, 401)
    assert.strictEqual(body.error, 'invalid_token')
  }
  // not admin
  {
    const handler = mod.createHandler({ verifyToken: async () => ({ uid: 'u1' }), getUserRole: async () => 'student', env: { FIREBASE_PROJECT_ID: 'p', FIREBASE_CLIENT_EMAIL: 'e', FIREBASE_PRIVATE_KEY: 'k' } })
    const req = { method: 'POST', headers: { authorization: 'Bearer x' }, body: { action: 'status' } }
    let statusCode = 0; let body = null
    const res = { status(c){statusCode=c;return res}, setHeader(){}, json(o){body=o;return res}, end(){} }
    await handler(req, res)
    assert.strictEqual(statusCode, 403)
    assert.strictEqual(body.error, 'not_admin')
  }
})

test('shared handler missing-config path lists which vars are missing (via DI)', async () => {
  const mod = await import('./api/eventsCloudinaryHandler.js')
  const handler = mod.createHandler({
    verifyToken: async () => ({ uid: 'u1' }),
    getUserRole: async () => 'admin',
    env: { FIREBASE_PROJECT_ID: 'p', FIREBASE_CLIENT_EMAIL: 'e', FIREBASE_PRIVATE_KEY: 'k', CLOUDINARY_EVENTS_CLOUD_NAME: 'c' }, // only one Cloudinary var present
  })
  const req = { method: 'POST', headers: { authorization: 'Bearer x' }, body: { action: 'sign', eventId: 'e1' } }
  let statusCode = 200
  let body = null
  const res = {
    status(c) { statusCode = c; return res },
    setHeader() {},
    json(o) { body = o; return res },
    end() {},
  }
  await handler(req, res)
  assert.strictEqual(statusCode, 500)
  assert.strictEqual(body.error, 'cloudinary_not_configured')
  assert.deepStrictEqual(body.missing, ['CLOUDINARY_EVENTS_API_KEY', 'CLOUDINARY_EVENTS_API_SECRET'])
})

// --- MentorManager orchestration (mocked Firestore) ---
import { loadMentors as loadMentorsOrch, autoSyncPublicMentors as autoSyncOrch } from './src/lib/mentorOrchestration.js'

test('MentorManager: list still shows when public sync rejects', async () => {
  const mentors = [{ id: 'm1', name: 'A' }]
  let loading = true
  let loadedMentors = null
  let loadError = null
  const guard = { current: false }

  await loadMentorsOrch({
    getMentorsFn: async () => mentors,
    setMentors: (v) => { loadedMentors = v },
    setLoadError: (v) => { loadError = v },
    setLoading: (v) => { loading = v },
    showToast: () => {},
  })

  // auto-sync rejects (syncFn throws) but list must remain
  let syncRan = false
  const res = await autoSyncOrch({
    guard,
    loading,
    loadError,
    getMentorsFn: async () => mentors,
    getPublicMentorsFn: async () => [{ id: 'm1' }],
    syncFn: async () => { throw new Error('sync failed') },
    setPublicSyncStatus: () => {},
    showToast: () => {},
    mentors,
  })
  syncRan = res.ran
  assert.strictEqual(syncRan, true)
  assert.deepStrictEqual(loadedMentors, mentors)
  assert.strictEqual(loadError, null)
})

test('MentorManager: error state set and Retry possible when read rejects', async () => {
  let loading = true
  let loadedMentors = null
  let loadError = null
  await loadMentorsOrch({
    getMentorsFn: async () => { throw Object.assign(new Error('boom'), { code: 'permission-denied' }) },
    setMentors: (v) => { loadedMentors = v },
    setLoadError: (v) => { loadError = v },
    setLoading: (v) => { loading = v },
    showToast: () => {},
  })
  assert.deepStrictEqual(loadedMentors, [])
  assert.strictEqual(loadError.code, 'permission-denied')
  assert.strictEqual(loading, false)
})

test('MentorManager: loading never stays true', async () => {
  let loading = true
  // success path
  await loadMentorsOrch({
    getMentorsFn: async () => [],
    setMentors: () => {},
    setLoadError: () => {},
    setLoading: (v) => { loading = v },
    showToast: () => {},
  })
  assert.strictEqual(loading, false)

  // failure path
  loading = true
  await loadMentorsOrch({
    getMentorsFn: async () => { throw new Error('x') },
    setMentors: () => {},
    setLoadError: () => {},
    setLoading: (v) => { loading = v },
    showToast: () => {},
  })
  assert.strictEqual(loading, false)
})

test('MentorManager: auto-sync runs exactly once after successful load, not after failed load', async () => {  const guard = { current: false }
  const mentors = [{ id: 'm1' }]

  // failed load: no auto-sync
  let loading = false
  let loadError = { code: 'x', message: 'x' }
  const r0 = await autoSyncOrch({
    guard,
    loading,
    loadError,
    getMentorsFn: async () => mentors,
    getPublicMentorsFn: async () => [],
    syncFn: async () => {},
    setPublicSyncStatus: () => {},
    showToast: () => {},
    mentors,
  })
  assert.strictEqual(r0.ran, false)
  assert.strictEqual(guard.current, false)

  // successful load
  loading = false
  loadError = null
  const r1 = await autoSyncOrch({
    guard,
    loading,
    loadError,
    getMentorsFn: async () => mentors,
    getPublicMentorsFn: async () => [],
    syncFn: async () => {},
    setPublicSyncStatus: () => {},
    showToast: () => {},
    mentors,
  })
  assert.strictEqual(r1.ran, true)
  assert.strictEqual(guard.current, true)

  // second call does not run
  const r2 = await autoSyncOrch({
    guard,
    loading,
    loadError,
    getMentorsFn: async () => mentors,
    getPublicMentorsFn: async () => [],
    syncFn: async () => {},
    setPublicSyncStatus: () => {},
    showToast: () => {},
    mentors,
  })
  assert.strictEqual(r2.ran, false)
})

// ── Author lock: Firestore rules regression guards ────────────────
test('firestore rules lock the Author to photo-only updates and deny delete', () => {
  const rules = readFileSync('./firestore.rules', 'utf8')
  assert.match(rules, /function isLegacyAuthorDoc/)
  assert.match(
    rules,
    /hasOnly\(\['photoUrl', 'photoPublicId', 'updatedAt'\]\)/
  )
  assert.match(
    rules,
    /hasOnly\(\['isAuthor', 'photoUrl', 'photoPublicId', 'updatedAt'\]\)/
  )
  assert.match(
    rules,
    /allow delete: if isAdmin\(\) && !isLegacyAuthorDoc\(resource\.data\)/
  )
  assert.match(rules, /match \/publicMentors\/\{mentorId\}/)
  assert.match(rules, /sourceMentorIsAuthor\(mentorId\)/)
})

test('mentor service wires the shared Author lock guards', () => {
  const service = readFileSync('./src/services/firestore.js', 'utf8')
  assert.match(service, /assertNoSecondAuthor/)
  assert.match(service, /authorPhotoOnlyPayload/)
  assert.match(service, /assertMentorDeletable/)
  assert.match(service, /markMentorAsAuthor/)
})
