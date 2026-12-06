import { BATCHES, DEPARTMENTS } from '../utils/constants'

// The canonical mentor fields. Legacy documents are mapped by normalizeMentor()
// so they keep displaying without a data migration.
export const MENTOR_TITLES = ['Ms', 'Mr']
export const MENTOR_BATCHES = BATCHES
export const MENTOR_DEPARTMENTS = DEPARTMENTS.map((department) => ({
  value: department.toLowerCase(),
  label: department,
}))

export const MENTOR_WRITE_FIELDS = [
  'title',
  'firstName',
  'lastName',
  'nickname',
  'batch',
  'department',
  'role',
  'photoUrl',
  'photoPublicId',
]

// The only fields an Author is allowed to change after the lock is applied.
export const MENTOR_AUTHOR_PHOTO_FIELDS = ['photoUrl', 'photoPublicId']
// The service owns updatedAt; accept it from callers but never copy it blindly.
export const MENTOR_AUTHOR_UPDATE_FIELDS = [...MENTOR_AUTHOR_PHOTO_FIELDS, 'updatedAt']

const TITLE_RE = /^(mr|mrs|ms|miss|dr|prof)\.?$/i
const AUTHOR_RE = /\bauthor\b/i

/** True when free-text role/tagline text marks the mentor as the Author. */
export function isAuthorRole(value) {
  return AUTHOR_RE.test(clean(value))
}

function clean(value) {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : ''
}

function firstString(...values) {
  for (const value of values) {
    const cleaned = clean(value)
    if (cleaned) return cleaned
  }
  return ''
}

/** Split a legacy single `name` field into title / first / last. */
export function splitLegacyName(value) {
  const raw = clean(value)
  if (!raw) return { title: '', firstName: '', lastName: '' }

  const parts = raw.split(' ')
  let title = ''
  if (TITLE_RE.test(parts[0])) {
    title = parts.shift()
  }
  const firstName = parts.shift() || ''
  const lastName = parts.join(' ')
  return { title, firstName, lastName }
}

/**
 * The Author is the only mentor allowed to have no department. Old documents
 * used isOwner; newer ones can use isAuthor, a mentor type, or a role that
 * starts with "Author".
 */
export function isAuthorMentor(value) {
  const source = value && typeof value === 'object' ? value : {}
  if (source.isAuthor === true || source.is_author === true) return true
  if (source.isOwner === true || source.is_owner === true) return true

  const type = firstString(
    source.mentorType,
    source.mentor_type,
    source.type,
    source.roleType,
    source.role_type
  ).toLowerCase()
  if (type === 'author' || type === 'owner') return true

  const role = firstString(
    source.role,
    source.roleTagline,
    source.role_tagline,
    source.tagline,
    source.tagLine
  )
  return AUTHOR_RE.test(role)
}

/**
 * One canonical mentor shape for the admin list, dashboard, and public
 * projection. Accepts both the new field names and old mentor documents.
 */
export function normalizeMentor(doc) {
  const source = doc && typeof doc === 'object' ? doc : {}
  const legacy = splitLegacyName(source.name)

  const title = firstString(source.title) || legacy.title
  const firstName = firstString(source.firstName) || legacy.firstName
  const lastName = firstString(source.lastName) || legacy.lastName
  const fullName = [title, firstName, lastName].filter(Boolean).join(' ') || clean(source.name)

  const nickname = firstString(
    source.nickname,
    source.nickName,
    source.nick_name,
    source.nick,
    source.petName,
    source.pet_name
  )
  const role = firstString(
    source.role,
    source.roleTagline,
    source.role_tagline,
    source.tagline,
    source.tagLine,
    source.designation,
    source.position
  )

  const batch = firstString(
    source.batch,
    source.batchName,
    source.batchYear,
    source.year
  )
  const department = firstString(
    source.department,
    source.dept,
    source.departmentName
  ).toLowerCase()

  const photoUrl = firstString(
    source.photoUrl,
    source.imageUrl,
    source.image,
    source.photo,
    source.photoURL,
    source.profile_pic
  )
  const photoPublicId = firstString(
    source.photoPublicId,
    source.publicId,
    source.cloudinaryPublicId
  )

  return {
    id: source.id,
    title,
    firstName,
    lastName,
    fullName,
    // Kept for existing components/tests that still read `name`.
    name: fullName,
    nickname,
    role,
    batch,
    department,
    photoUrl,
    photoPublicId,
    isAuthor: isAuthorMentor({ ...source, role }),
    // True only when the document carries the explicit lock field. Used by the
    // admin UI to offer the one-time legacy backfill action.
    isAuthorLocked: source.isAuthor === true || source.is_author === true,
    isOwner: source.isOwner === true || source.is_owner === true,
    createdAt: source.createdAt ?? null,
  }
}

export function mentorCreatedAtMs(mentor) {
  const value = mentor?.createdAt
  if (!value) return 0
  if (typeof value.toDate === 'function') return value.toDate().getTime()
  if (typeof value.seconds === 'number') return value.seconds * 1000
  const parsed = new Date(value).getTime()
  return Number.isFinite(parsed) ? parsed : 0
}

export function mentorInitials(mentor) {
  const first = clean(mentor?.firstName)
  const last = clean(mentor?.lastName)
  if (first || last) {
    return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase() || '?'
  }

  const parts = clean(mentor?.fullName || mentor?.name).split(' ')
  if (parts.length && TITLE_RE.test(parts[0])) parts.shift()
  const firstInitial = parts.shift()?.charAt(0) || ''
  const lastInitial = parts.pop()?.charAt(0) || ''
  return `${firstInitial}${lastInitial}`.toUpperCase() || '?'
}

export function departmentLabel(value) {
  const key = clean(value).toLowerCase()
  if (!key) return ''
  const match = MENTOR_DEPARTMENTS.find((department) => department.value === key)
  if (match) return match.label
  if (key === 'both') return 'Both Departments'
  return clean(value).toUpperCase()
}

/** Allow-list the canonical mentor fields before a Firestore write. */
export function mentorWritePayload(input) {
  const source = input && typeof input === 'object' ? input : {}
  const author = isAuthorMentor(source)
  const payload = {
    title: clean(source.title),
    firstName: clean(source.firstName),
    lastName: clean(source.lastName),
    nickname: clean(source.nickname),
    role: clean(source.role),
    batch: clean(source.batch),
    // The Author has no department.
    department: author ? '' : clean(source.department).toLowerCase(),
    photoUrl: clean(source.photoUrl),
  }
  if (author) payload.isAuthor = true
  const photoPublicId = clean(source.photoPublicId)
  if (photoPublicId) payload.photoPublicId = photoPublicId
  return payload
}

/**
 * The only fields an Author may change. Kept separate from mentorWritePayload
 * so a tampered form cannot smuggle detail edits into an Author update.
 */
export function mentorPhotoPayload(input) {
  const source = input && typeof input === 'object' ? input : {}
  const payload = { photoUrl: clean(source.photoUrl) }
  if (Object.prototype.hasOwnProperty.call(source, 'photoPublicId')) {
    payload.photoPublicId = clean(source.photoPublicId)
  }
  return payload
}

function authorLockedError() {
  const error = new Error('Author details are locked. Only the photo can be updated.')
  error.code = 'author-locked'
  return error
}

function authorProtectedError() {
  const error = new Error('The Author cannot be deleted.')
  error.code = 'author-protected'
  return error
}

/**
 * Guard used by the service layer for Author edits. It rejects any field other
 * than the photo allow-list so the lock does not depend on the UI. Returns the
 * clean photo payload (without Firestore sentinels).
 */
export function authorPhotoOnlyPayload(input) {
  const source = input && typeof input === 'object' ? input : {}
  const extra = Object.keys(source).filter(
    (key) => !MENTOR_AUTHOR_UPDATE_FIELDS.includes(key)
  )
  if (extra.length > 0) throw authorLockedError()

  const payload = mentorPhotoPayload(source)
  if (!payload.photoUrl) {
    const error = new Error('A profile photo is required.')
    error.code = 'photo-required'
    throw error
  }
  return payload
}

/** Reject deleting the Author even if the UI is bypassed. */
export function assertMentorDeletable(existing) {
  if (isAuthorMentor(existing)) throw authorProtectedError()
}

/** The Author is a singleton: normal creates/edits may never add one. */
export function assertNoSecondAuthor(payload) {
  if (payload && payload.isAuthor) {
    const error = new Error(
      'An Author already exists. Only the existing Author can be the Author.'
    )
    error.code = 'author-exists'
    throw error
  }
}
