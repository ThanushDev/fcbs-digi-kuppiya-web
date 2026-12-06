import { doc, getDoc, runTransaction, serverTimestamp } from 'firebase/firestore'
import { db } from './firebase'
import {
  HERO_SLOGANS_COLLECTION,
  HERO_SLOGANS_DOC_ID,
  HERO_SLOGANS_SOFT_CAP,
  SLOGAN_LANGS,
  clampInterval,
  detectLanguage,
  makeSlogan,
  normalizeSettings,
  normalizeSloganText,
  validateInterval,
  validateSloganText,
} from '../lib/heroSlogans'

function heroSlogansRef() {
  return doc(db, HERO_SLOGANS_COLLECTION, HERO_SLOGANS_DOC_ID)
}

/**
 * Single getDoc read (no realtime listener) — one Firestore read per call.
 * Returns null when the document does not exist yet.
 */
export async function getHeroSlogansOnce() {
  const snap = await getDoc(heroSlogansRef())
  return snap.exists() ? snap.data() : null
}

/**
 * Every admin mutation is a transaction: read the latest document, modify it,
 * then write it back, so two admins cannot overwrite each other.
 */
async function mutateHeroSlogans(mutator) {
  return runTransaction(db, async (transaction) => {
    const ref = heroSlogansRef()
    const snap = await transaction.get(ref)
    const current = normalizeSettings(snap.exists() ? snap.data() : null)
    const next = mutator(current)
    const payload = {
      intervalSeconds: clampInterval(next.intervalSeconds),
      slogans: Array.isArray(next.slogans) ? next.slogans : [],
      updatedAt: serverTimestamp(),
    }
    transaction.set(ref, payload)
    return payload
  })
}

export function saveHeroInterval(seconds) {
  const error = validateInterval(seconds)
  if (error) return Promise.reject(new Error(error))
  return mutateHeroSlogans((current) => ({
    ...current,
    intervalSeconds: Number(seconds),
  }))
}

/**
 * Add one or more slogans in a single transaction. Invalid, empty and
 * duplicate entries are skipped, and the soft cap is enforced.
 */
export function addHeroSlogans(items) {
  const list = Array.isArray(items) ? items : [items]
  return mutateHeroSlogans((current) => {
    const next = [...current.slogans]
    for (const item of list) {
      if (next.length >= HERO_SLOGANS_SOFT_CAP) break
      const text = typeof item === 'string' ? item : item?.text
      const langOverride = typeof item === 'string' ? undefined : item?.lang
      if (validateSloganText(text, next)) continue
      next.push(makeSlogan(text, langOverride))
    }
    return { ...current, slogans: next }
  })
}

export function updateHeroSlogan(id, patch = {}) {
  return mutateHeroSlogans((current) => {
    const index = current.slogans.findIndex((slogan) => slogan.id === id)
    if (index === -1) throw new Error('Slogan not found.')
    const others = current.slogans.filter((slogan) => slogan.id !== id)
    const updated = { ...current.slogans[index] }

    if (patch.text !== undefined) {
      const error = validateSloganText(patch.text, others)
      if (error) throw new Error(error)
      updated.text = normalizeSloganText(patch.text)
      updated.lang = SLOGAN_LANGS.includes(patch.lang)
        ? patch.lang
        : detectLanguage(updated.text)
    } else if (patch.lang !== undefined && SLOGAN_LANGS.includes(patch.lang)) {
      updated.lang = patch.lang
    }

    if (typeof patch.active === 'boolean') updated.active = patch.active

    const slogans = [...current.slogans]
    slogans[index] = updated
    return { ...current, slogans }
  })
}

export function toggleHeroSlogan(id) {
  return mutateHeroSlogans((current) => {
    const index = current.slogans.findIndex((slogan) => slogan.id === id)
    if (index === -1) throw new Error('Slogan not found.')
    const slogans = [...current.slogans]
    slogans[index] = { ...slogans[index], active: !slogans[index].active }
    return { ...current, slogans }
  })
}

export function deleteHeroSlogan(id) {
  return mutateHeroSlogans((current) => {
    if (!current.slogans.some((slogan) => slogan.id === id)) {
      throw new Error('Slogan not found.')
    }
    return {
      ...current,
      slogans: current.slogans.filter((slogan) => slogan.id !== id),
    }
  })
}

/** Turn Firestore / validation errors into a readable admin message. */
export function heroSloganErrorMessage(error) {
  const code = error?.code || ''
  const message = error?.message || ''
  if (code === 'permission-denied' || /permission|insufficient/i.test(message)) {
    return 'Permission denied. Only admins can change hero slogans.'
  }
  if (code === 'unavailable' || /network|offline/i.test(message)) {
    return 'Could not reach Firestore. Check your connection and try again.'
  }
  return message || 'Something went wrong. Please try again.'
}
