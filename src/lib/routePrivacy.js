/*
 * Small, dependency-free privacy helpers for optional reporting.
 *
 * Kept in a neutral file path (no "analytics"/"tracking" in the URL) so it can
 * be imported statically without ad-blocker URL filters breaking rendering.
 */

const SENSITIVE_QUERY_KEYS =
  /^(email|e-mail|mail|token|access_token|refresh_token|id_token|uid|userid|user_id|reg|regnumber|reg_number|registration|registrationnumber|name|fullname|full_name|firstname|lastname|first_name|last_name|user_name|display_name|nickname|password|pass|code|otp|key|apikey|auth|session|phone|mobile|q|query|search)$/i

// Broad on purpose: any parameter key containing these words is dropped, so
// future callers cannot accidentally send a name, email, uid or token.
const SENSITIVE_PARAM_KEYS =
  /(email|mail|token|uid|user|reg|name|first|last|password|pass|code|otp|key|auth|session|phone|mobile)/i

const EMAIL_RE = /[^\s@]+@[^\s@]+\.[^\s@]+/
const EMAIL_RE_GLOBAL = /[^\s@]+@[^\s@]+\.[^\s@]+/gi
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const UUID_RE_GLOBAL = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi
const REG_NUMBER_RE = /^\d{2}\/(?:ms|cs)\/\d{1,3}$/i
const REG_NUMBER_RE_GLOBAL = /\b\d{2}\/(?:ms|cs)\/\d{1,3}\b/gi
const NUMERIC_SEGMENT_RE = /^\d+$/
// Firestore auto-ids / opaque tokens (no hyphens, so normal route words stay).
const TOKEN_SEGMENT_RE = /^[A-Za-z0-9]{20,}$/

function looksSensitiveSegment(segment) {
  return (
    EMAIL_RE.test(segment) ||
    UUID_RE.test(segment) ||
    REG_NUMBER_RE.test(segment) ||
    NUMERIC_SEGMENT_RE.test(segment) ||
    TOKEN_SEGMENT_RE.test(segment)
  )
}

function sanitizeSearch(search) {
  if (!search) return ''

  try {
    const input = new URLSearchParams(search)
    const output = new URLSearchParams()

    input.forEach((value, key) => {
      if (SENSITIVE_QUERY_KEYS.test(key)) return
      if (EMAIL_RE.test(value) || REG_NUMBER_RE.test(value) || TOKEN_SEGMENT_RE.test(value)) {
        return
      }
      output.append(key, value.slice(0, 80))
    })

    return output.toString()
  } catch {
    return ''
  }
}

/**
 * Replace ids, emails, registration numbers and opaque tokens in a URL with
 * `:id`, and drop sensitive query parameters. Never sends raw personal data.
 */
export function sanitizePath(value) {
  const raw = String(value ?? '/')
  const [pathPart, searchPart = ''] = raw.split('?')
  const path = (pathPart.startsWith('/') ? pathPart : `/${pathPart}`)
    .split('/')
    .map((segment) => {
      if (!segment) return segment

      let decoded = segment
      try {
        decoded = decodeURIComponent(segment)
      } catch {
        // Keep the raw segment when it is not valid percent-encoding.
      }

      return looksSensitiveSegment(decoded) ? ':id' : segment
    })
    .join('/')

  const search = sanitizeSearch(searchPart)
  return search ? `${path}?${search}` : path
}

/** Remove emails / tokens from a document title before sending it anywhere. */
export function sanitizeTitle(value) {
  const title = String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()

  if (!title) return 'FCBS Digi Kuppiya'

  return title
    .replace(EMAIL_RE_GLOBAL, '[redacted]')
    .replace(UUID_RE_GLOBAL, '[id]')
    .replace(REG_NUMBER_RE_GLOBAL, '[id]')
    .replace(/\b[A-Za-z0-9]{24,}\b/g, '[id]')
    .slice(0, 120)
}

export function sanitizeParams(params) {
  const output = {}

  if (!params || typeof params !== 'object' || Array.isArray(params)) return output

  Object.entries(params).forEach(([key, value]) => {
    if (!key || SENSITIVE_PARAM_KEYS.test(key)) return
    if (value === undefined || value === null) return

    if (typeof value === 'number' || typeof value === 'boolean') {
      output[key] = value
      return
    }

    const text = String(value).trim()
    if (!text) return

    // Never send an email/token in any parameter. `*_id` values (e.g. event_id)
    // are allowed because the app deliberately sends only opaque record ids.
    const idKey = /(^|_)id$/i.test(key)
    if (EMAIL_RE.test(text)) return
    if (!idKey && UUID_RE.test(text)) return
    if (!idKey && TOKEN_SEGMENT_RE.test(text)) return

    output[key] = text.slice(0, 100)
  })

  return output
}
