// Pure helpers for admin-managed hero slogans. No React / Firebase imports so
// the landing bundle stays small and the logic is easy to unit test.

export const HERO_SLOGANS_COLLECTION = 'siteSettings'
export const HERO_SLOGANS_DOC_ID = 'heroSlogans'
export const HERO_SLOGANS_DOC_PATH = 'siteSettings/heroSlogans'
export const HERO_SLOGANS_CACHE_KEY = 'fcbs.heroSlogans.v1'
export const HERO_SLOGANS_HEIGHT_KEY = 'fcbs.heroSloganHeight.v1'

export const HERO_SLOGANS_DEFAULT_INTERVAL = 5
export const HERO_SLOGANS_MIN_INTERVAL = 2
export const HERO_SLOGANS_MAX_INTERVAL = 60
export const HERO_SLOGANS_MAX_TEXT = 140
export const HERO_SLOGANS_SOFT_CAP = 300

export const SLOGAN_LANGS = ['si', 'ta', 'en']
export const SLOGAN_LANG_LABELS = { si: 'Sinhala', ta: 'Tamil', en: 'English' }

// Response size comes from --slogan-size / --slogan-size-si in index.css, so
// both the landing hero and the admin preview resize from one place. It stays
// independent from HERO_HEADING_CLASS (42px/60px/80px) so long slogans wrap.
export const SLOGAN_FONT_SIZE_CLASS = 'slogan-size'

// The one shared slogan style used by the landing hero and the admin preview.
// `overflow-wrap: anywhere` keeps pasted URLs / long unbroken words inside the
// card, and the max width keeps lines readable on wide screens.
export const SLOGAN_TEXT_CLASS = [
  'slogan-text',
  'text-gradient',
  'block',
  '[overflow-wrap:anywhere]',
  'text-balance',
  SLOGAN_FONT_SIZE_CLASS,
  'font-semibold',
  'leading-[1.4]',
  'tracking-[-0.01em]',
  'mx-auto',
  'max-w-[48ch]',
].join(' ')

// The slot inherits the same font size so `em`-based height reservation is
// correct before the first slogan has been measured.
export const SLOGAN_SLOT_TEXT_CLASS = SLOGAN_FONT_SIZE_CLASS

// The hero <h1> wrapper classes. The slogan itself overrides the font size via
// SLOGAN_TEXT_CLASS, so the <h1> keeps the landing heading metrics only.
export const HERO_HEADING_CLASS =
  'font-display text-[42px] leading-[1.04] font-extrabold tracking-[-0.035em] text-fg sm:text-6xl lg:text-[80px]'

/**
 * Remove the landing page's cached slogan copy from sessionStorage. The cache
 * is now only an offline fallback; clearing it forces the next landing visit
 * to read Firestore again. Returns true when storage was available.
 */
export function clearHeroSlogansCache(storage) {
  let target = storage
  if (!target) {
    try {
      target = typeof sessionStorage === 'undefined' ? null : sessionStorage
    } catch {
      target = null
    }
  }
  if (!target) return false
  try {
    target.removeItem(HERO_SLOGANS_CACHE_KEY)
    target.removeItem(HERO_SLOGANS_HEIGHT_KEY)
    return true
  } catch {
    return false
  }
}

/**
 * Sinhala if the text contains characters in U+0D80–U+0DFF, Tamil if it
 * contains U+0B80–U+0BFF, otherwise English. For mixed text the script with
 * more characters wins (ties go to Sinhala).
 */
export function detectLanguage(text = '') {
  let si = 0
  let ta = 0
  for (const ch of String(text)) {
    const cp = ch.codePointAt(0)
    if (cp >= 0x0d80 && cp <= 0x0dff) si += 1
    else if (cp >= 0x0b80 && cp <= 0x0bff) ta += 1
  }
  if (si === 0 && ta === 0) return 'en'
  return si >= ta ? 'si' : 'ta'
}

/** Clamp any stored/admin value to an integer 2–60, defaulting to 5. */
export function clampInterval(value) {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return HERO_SLOGANS_DEFAULT_INTERVAL
  const rounded = Math.round(n)
  return Math.min(HERO_SLOGANS_MAX_INTERVAL, Math.max(HERO_SLOGANS_MIN_INTERVAL, rounded))
}

/** Returns an error message, or null when the interval is valid. */
export function validateInterval(value) {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isInteger(n)) return 'Interval must be a whole number of seconds.'
  if (n < HERO_SLOGANS_MIN_INTERVAL || n > HERO_SLOGANS_MAX_INTERVAL) {
    return `Interval must be between ${HERO_SLOGANS_MIN_INTERVAL} and ${HERO_SLOGANS_MAX_INTERVAL} seconds.`
  }
  return null
}

/** Trim and collapse internal whitespace so pasted slogans stay on one line. */
export function normalizeSloganText(text) {
  return String(text ?? '').replace(/\s+/g, ' ').trim()
}

function textOf(item) {
  if (item && typeof item === 'object') return normalizeSloganText(item.text)
  return normalizeSloganText(item)
}

/** Case-insensitive duplicate check against strings or slogan objects. */
export function isDuplicateSlogan(text, existing = []) {
  const key = normalizeSloganText(text).toLowerCase()
  if (!key) return false
  return existing.some((item) => textOf(item).toLowerCase() === key)
}

/** Returns an error message, or null when the slogan text is valid. */
export function validateSloganText(text, existing = []) {
  const normalized = normalizeSloganText(text)
  if (!normalized) return 'Slogan text cannot be empty.'
  if (normalized.length > HERO_SLOGANS_MAX_TEXT) {
    return `Slogan must be ${HERO_SLOGANS_MAX_TEXT} characters or fewer.`
  }
  if (isDuplicateSlogan(normalized, existing)) return 'This slogan already exists.'
  return null
}

export function makeSloganId() {
  const uuid = globalThis.crypto?.randomUUID?.()
  if (uuid) return uuid
  return `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

export function makeSlogan(text, langOverride) {
  const normalized = normalizeSloganText(text)
  return {
    id: makeSloganId(),
    text: normalized,
    lang: SLOGAN_LANGS.includes(langOverride) ? langOverride : detectLanguage(normalized),
    active: true,
    createdAt: new Date().toISOString(),
  }
}

/** Keep only active, non-empty, de-duplicated slogans with a valid lang. */
export function getActiveSlogans(data) {
  const list = Array.isArray(data?.slogans) ? data.slogans : []
  const seen = new Set()
  const active = []
  for (const slogan of list) {
    if (!slogan || slogan.active !== true) continue
    const text = normalizeSloganText(slogan.text)
    if (!text) continue
    const key = text.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    active.push({
      ...slogan,
      text,
      lang: SLOGAN_LANGS.includes(slogan.lang) ? slogan.lang : detectLanguage(text),
    })
  }
  return active
}

export function normalizeSettings(data) {
  return {
    intervalSeconds: clampInterval(data?.intervalSeconds),
    slogans: Array.isArray(data?.slogans) ? data.slogans : [],
  }
}

/** Fisher–Yates shuffle with an injectable random function. */
export function shuffleArray(items, random = Math.random) {
  const arr = [...items]
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1))
    const tmp = arr[i]
    arr[i] = arr[j]
    arr[j] = tmp
  }
  return arr
}

function keyOf(item) {
  if (item && typeof item === 'object') return item.id ?? item.key ?? JSON.stringify(item)
  return item
}

/**
 * Shuffle-bag iterator: every item appears once per cycle in random order,
 * reshuffling when empty, and never twice in a row across reshuffles.
 */
export function createShuffleBag(items, random = Math.random) {
  const source = Array.isArray(items) ? [...items] : []
  let remaining = []
  let lastKey = null

  function refill() {
    remaining = shuffleArray(source, random)
    if (remaining.length > 1 && lastKey !== null && keyOf(remaining[0]) === lastKey) {
      const swapIndex = remaining.findIndex((item) => keyOf(item) !== lastKey)
      if (swapIndex > 0) {
        const tmp = remaining[0]
        remaining[0] = remaining[swapIndex]
        remaining[swapIndex] = tmp
      }
    }
  }

  return {
    next() {
      if (source.length === 0) return null
      if (source.length === 1) {
        lastKey = keyOf(source[0])
        return source[0]
      }
      if (remaining.length === 0) refill()
      const item = remaining.shift()
      lastKey = keyOf(item)
      return item
    },
    reset() {
      remaining = []
      lastKey = null
    },
    get remainingCount() {
      return remaining.length
    },
  }
}

/**
 * Parse a bulk-add textarea. Returns a per-line preview plus the addable
 * slogan objects. Empty, too-long and duplicate lines are skipped.
 */
export function previewBulkAdd(raw, existing = []) {
  const existingKeys = new Set(
    existing.map((item) => textOf(item).toLowerCase()).filter(Boolean)
  )
  const seen = new Set()
  const lines = []

  String(raw ?? '').split(/\r?\n/).forEach((line, index) => {
    const text = normalizeSloganText(line)
    let status = 'add'
    let reason = ''
    if (!text) {
      status = 'skip'
      reason = 'Empty line'
    } else if (text.length > HERO_SLOGANS_MAX_TEXT) {
      status = 'skip'
      reason = `Too long (max ${HERO_SLOGANS_MAX_TEXT})`
    } else {
      const key = text.toLowerCase()
      if (existingKeys.has(key)) {
        status = 'skip'
        reason = 'Duplicate'
      } else if (seen.has(key)) {
        status = 'skip'
        reason = 'Duplicate in paste'
      } else {
        seen.add(key)
      }
    }
    lines.push({
      index,
      line,
      text,
      lang: detectLanguage(text),
      status,
      reason,
    })
  })

  const addable = lines
    .filter((item) => item.status === 'add')
    .map((item) => makeSlogan(item.text))

  return { lines, addable }
}
