// Public mentor projection.
//
// This module is intentionally dependency-free so the allow-list can be unit
// tested without initialising Firebase. It is re-exported by
// `src/services/firestore.js` for the app.

import { normalizeMentor } from './mentor'

// The public card only needs these fields. Contact details and removed
// descriptive fields (bio/quote/achievements) are never copied.
export function sanitizeMentor(m, orderIndex) {
  const mentor = normalizeMentor(m)
  return {
    name: mentor.fullName,
    nickname: mentor.nickname,
    role: mentor.role,
    batch: mentor.batch,
    department: mentor.isAuthor ? '' : mentor.department,
    photo: mentor.photoUrl,
    isAuthor: mentor.isAuthor,
    order: orderIndex,
  }
}

/** Best-effort language tag for a name/text, used for the :lang font rules. */
export function detectTextLang(text) {
  const value = typeof text === 'string' ? text : ''
  if (/[\u0D80-\u0DFF]/.test(value)) return 'si'
  if (/[\u0B80-\u0BFF]/.test(value)) return 'ta'
  return null
}

/** Fields compared by the admin auto-sync. Keep in sync with sanitizeMentor. */
export const PUBLIC_MENTOR_SYNC_FIELDS = [
  'name',
  'nickname',
  'role',
  'batch',
  'department',
  'photo',
  'isAuthor',
  'order',
]

// Fields that older public documents may still carry. Their presence forces a
// rewrite so the removal actually reaches Firestore.
export const REMOVED_PUBLIC_MENTOR_FIELDS = [
  'bio',
  'about',
  'description',
  'quote',
  'achievements',
]

const sameValue = (a, b) => (a ?? '') === (b ?? '')

/** True when the stored public doc already matches the sanitized projection. */
export function publicMentorIsSynced(existing, publicData) {
  if (!existing || !publicData) return false
  if (REMOVED_PUBLIC_MENTOR_FIELDS.some((key) => key in existing)) return false
  return PUBLIC_MENTOR_SYNC_FIELDS.every(
    (key) =>
      Object.prototype.hasOwnProperty.call(existing, key) &&
      sameValue(existing[key], publicData[key])
  )
}
