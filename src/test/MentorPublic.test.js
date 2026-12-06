import { describe, it, expect } from 'vitest'

import {
  PUBLIC_MENTOR_SYNC_FIELDS,
  REMOVED_PUBLIC_MENTOR_FIELDS,
  detectTextLang,
  publicMentorIsSynced,
  sanitizeMentor,
} from '../lib/mentorPublic'
import { mentorPhotoUrl } from '../lib/mentorCloudinary'
import {
  assertMentorDeletable,
  assertNoSecondAuthor,
  authorPhotoOnlyPayload,
  isAuthorMentor,
  isAuthorRole,
  mentorInitials,
  mentorPhotoPayload,
  mentorWritePayload,
  normalizeMentor,
  splitLegacyName,
} from '../lib/mentor'

const PUBLIC_KEYS = [
  'name',
  'nickname',
  'role',
  'batch',
  'department',
  'photo',
  'isAuthor',
  'order',
]

const PRIVATE_MENTOR = {
  title: 'Ms',
  firstName: 'Ruwan',
  lastName: 'Jayasekara',
  nickname: 'Ruwan Sir',
  role: 'Lecturer',
  batch: '22/23',
  department: 'bms',
  photoUrl: 'https://res.cloudinary.com/demo/image/upload/v1/mentor.jpg',
  // Removed descriptive fields must never be copied again.
  bio: '<b>Teaches</b> business studies',
  about: 'About text',
  description: 'Description text',
  quote: 'Keep learning',
  achievements: 'Best mentor 2024',
  // Everything below must never reach publicMentors.
  email: 'private@example.com',
  phone: '+94771234567',
  whatsApp: '+94771234567',
  address: '12 Private Road',
  nic: '199912345678',
  studentId: 'STU-123',
  socialLinks: { linkedin: 'https://linkedin.com/in/private' },
  linkedin: 'https://linkedin.com/in/private',
  facebook: 'https://facebook.com/private',
  instagram: 'https://instagram.com/private',
  createdBy: 'admin-uid',
  updatedBy: 'admin-uid',
  internalNotes: 'DO NOT PUBLISH',
  notes: 'private note',
}

describe('sanitizeMentor', () => {
  it('builds the public name and copies nickname and role', () => {
    const result = sanitizeMentor(PRIVATE_MENTOR, 3)
    expect(result).toEqual({
      name: 'Ms Ruwan Jayasekara',
      nickname: 'Ruwan Sir',
      role: 'Lecturer',
      batch: '22/23',
      department: 'bms',
      photo: PRIVATE_MENTOR.photoUrl,
      isAuthor: false,
      order: 3,
    })
  })

  it('marks the Author and copies the author role', () => {
    const result = sanitizeMentor(
      {
        title: 'Mr',
        firstName: 'Thanush',
        lastName: 'Nethsika',
        nickname: 'Thanush',
        role: 'Author of FCBS DIGI KUPPIYA',
        batch: '22/23',
        department: 'bms',
      },
      0
    )
    expect(result.role).toBe('Author of FCBS DIGI KUPPIYA')
    expect(result.isAuthor).toBe(true)
    expect(result.department).toBe('')
  })

  it('does not include any removed descriptive fields', () => {
    const result = sanitizeMentor(PRIVATE_MENTOR, 0)
    for (const key of REMOVED_PUBLIC_MENTOR_FIELDS) {
      expect(result).not.toHaveProperty(key)
    }
  })

  it('returns only allow-listed keys and never private contact data', () => {
    const result = sanitizeMentor(PRIVATE_MENTOR, 0)
    expect(Object.keys(result).sort()).toEqual([...PUBLIC_KEYS].sort())
    const serialized = JSON.stringify(result)
    expect(serialized).not.toContain('private@example.com')
    expect(serialized).not.toContain('+94771234567')
    expect(serialized).not.toContain('Private Road')
    expect(serialized).not.toContain('199912345678')
    expect(serialized).not.toContain('linkedin.com')
    expect(serialized).not.toContain('DO NOT PUBLISH')
    expect(result).not.toHaveProperty('isOwner')
    expect(result).not.toHaveProperty('createdBy')
    expect(result).not.toHaveProperty('internalNotes')
  })

  it('never copies unknown fields', () => {
    const result = sanitizeMentor(
      { name: 'A', someFutureField: 'secret', aadhaar: '1234', bankAccount: '999' },
      1
    )
    expect(result).not.toHaveProperty('someFutureField')
    expect(result).not.toHaveProperty('aadhaar')
    expect(result).not.toHaveProperty('bankAccount')
  })

  it('reads legacy documents that only have a single name and imageUrl', () => {
    const result = sanitizeMentor(
      { id: 'old', name: 'Dr. Ruwan Jayasekara', imageUrl: 'https://example.com/a.jpg' },
      2
    )
    expect(result.name).toBe('Dr. Ruwan Jayasekara')
    expect(result.nickname).toBe('')
    expect(result.role).toBe('')
    expect(result.photo).toBe('https://example.com/a.jpg')
    expect(result.order).toBe(2)
  })
})

describe('normalizeMentor', () => {
  it('splits a legacy name into title, first name, and last name', () => {
    const mentor = normalizeMentor({ id: 'm1', name: 'Mr. Kasun Perera' })
    expect(mentor).toMatchObject({
      id: 'm1',
      title: 'Mr.',
      firstName: 'Kasun',
      lastName: 'Perera',
      fullName: 'Mr. Kasun Perera',
      name: 'Mr. Kasun Perera',
    })
  })

  it('prefers canonical fields and trims whitespace', () => {
    const mentor = normalizeMentor({
      title: ' Ms ',
      firstName: '  Dilini ',
      lastName: ' Perera  ',
      nickname: '  Dili  ',
      role: '  Author of FCBS DIGI KUPPIYA  ',
    })
    expect(mentor.fullName).toBe('Ms Dilini Perera')
    expect(mentor.nickname).toBe('Dili')
    expect(mentor.role).toBe('Author of FCBS DIGI KUPPIYA')
    expect(mentor.isAuthor).toBe(true)
  })

  it('maps legacy nickname and role aliases', () => {
    const mentor = normalizeMentor({
      name: 'A B',
      nickName: 'AB',
      tagline: 'Author of FCBS DIGI KUPPIYA',
    })
    expect(mentor.nickname).toBe('AB')
    expect(mentor.role).toBe('Author of FCBS DIGI KUPPIYA')
    expect(mentor.isAuthor).toBe(true)
  })

  it('maps legacy batch, department, and photo aliases', () => {
    const mentor = normalizeMentor({
      name: 'A B',
      batchYear: '21/22',
      dept: 'LCS',
      image: 'https://example.com/photo.jpg',
    })
    expect(mentor.batch).toBe('21/22')
    expect(mentor.department).toBe('lcs')
    expect(mentor.photoUrl).toBe('https://example.com/photo.jpg')
  })

  it('keeps legacy isOwner visibility and a missing createdAt readable', () => {
    const mentor = normalizeMentor({ name: 'Owner', isOwner: true })
    expect(mentor.isOwner).toBe(true)
    expect(mentor.isAuthor).toBe(true)
    expect(mentor.createdAt).toBeNull()
  })

  it('detects an Author from role text or a mentor type', () => {
    expect(isAuthorMentor({ role: 'Author of FCBS DIGI KUPPIYA' })).toBe(true)
    expect(isAuthorMentor({ mentorType: 'author' })).toBe(true)
    expect(isAuthorMentor({ role: 'Lecturer' })).toBe(false)
    expect(isAuthorRole('Author of FCBS DIGI KUPPIYA')).toBe(true)
    expect(isAuthorRole('Senior Lecturer')).toBe(false)
  })

  it('splitLegacyName handles a single name and empty input', () => {
    expect(splitLegacyName('Dilini')).toEqual({
      title: '',
      firstName: 'Dilini',
      lastName: '',
    })
    expect(splitLegacyName('')).toEqual({ title: '', firstName: '', lastName: '' })
  })

  it('mentorInitials works for canonical and legacy mentors', () => {
    expect(mentorInitials({ firstName: 'Ruwan', lastName: 'Jayasekara' })).toBe('RJ')
    expect(mentorInitials({ name: 'Mr. Kasun Perera' })).toBe('KP')
  })
})

describe('mentorWritePayload', () => {
  it('writes the canonical fields including nickname and role', () => {
    const payload = mentorWritePayload({
      title: 'Mr',
      firstName: ' Kasun ',
      lastName: ' Perera ',
      nickname: ' Kasi ',
      batch: '22/23',
      department: 'BMS',
      role: ' Author of FCBS DIGI KUPPIYA ',
      photoUrl: 'https://example.com/a.jpg',
      photoPublicId: 'mentors/a',
      bio: 'must not be written',
      quote: 'must not be written',
    })
    expect(payload).toEqual({
      title: 'Mr',
      firstName: 'Kasun',
      lastName: 'Perera',
      nickname: 'Kasi',
      role: 'Author of FCBS DIGI KUPPIYA',
      batch: '22/23',
      department: '',
      photoUrl: 'https://example.com/a.jpg',
      photoPublicId: 'mentors/a',
      isAuthor: true,
    })
  })

  it('keeps a department for a regular mentor and omits an empty photoPublicId', () => {
    const payload = mentorWritePayload({
      title: 'Ms',
      firstName: 'A',
      lastName: 'B',
      nickname: '',
      batch: '22/23',
      department: 'LCS',
      role: '',
      photoUrl: 'https://example.com/a.jpg',
    })
    expect(payload).not.toHaveProperty('photoPublicId')
    expect(payload).not.toHaveProperty('isAuthor')
    expect(payload.department).toBe('lcs')
    expect(Object.keys(payload).sort()).toEqual(
      ['batch', 'department', 'firstName', 'lastName', 'nickname', 'photoUrl', 'role', 'title'].sort()
    )
  })
})

describe('Author lock guards', () => {
  it('mentorPhotoPayload keeps only photo fields', () => {
    expect(
      mentorPhotoPayload({
        photoUrl: ' https://example.com/a.jpg ',
        photoPublicId: ' mentors/a ',
        firstName: 'Tampered',
        role: 'Author of FCBS DIGI KUPPIYA',
      })
    ).toEqual({
      photoUrl: 'https://example.com/a.jpg',
      photoPublicId: 'mentors/a',
    })
  })

  it('authorPhotoOnlyPayload accepts the photo allow-list only', () => {
    expect(
      authorPhotoOnlyPayload({
        photoUrl: 'https://example.com/a.jpg',
        photoPublicId: 'mentors/a',
      })
    ).toEqual({
      photoUrl: 'https://example.com/a.jpg',
      photoPublicId: 'mentors/a',
    })
    // updatedAt is owned by the service and must not be copied from callers.
    expect(
      authorPhotoOnlyPayload({ photoUrl: 'https://example.com/a.jpg', updatedAt: 'ignored' })
    ).toEqual({ photoUrl: 'https://example.com/a.jpg' })
  })

  it('authorPhotoOnlyPayload rejects any detail edit', () => {
    expect(() =>
      authorPhotoOnlyPayload({
        photoUrl: 'https://example.com/a.jpg',
        firstName: 'Tampered',
      })
    ).toThrow(/Author details are locked/)
    try {
      authorPhotoOnlyPayload({ photoUrl: 'x', role: 'Author' })
    } catch (error) {
      expect(error.code).toBe('author-locked')
    }
  })

  it('authorPhotoOnlyPayload requires a photo', () => {
    expect(() => authorPhotoOnlyPayload({})).toThrow(/profile photo is required/i)
  })

  it('assertMentorDeletable rejects the Author and allows normal mentors', () => {
    expect(() => assertMentorDeletable({ isAuthor: true })).toThrow(
      /Author cannot be deleted/
    )
    expect(() => assertMentorDeletable({ role: 'Author of FCBS DIGI KUPPIYA' })).toThrow(
      /Author cannot be deleted/
    )
    expect(() => assertMentorDeletable({ role: 'Lecturer' })).not.toThrow()
  })

  it('assertNoSecondAuthor rejects an Author payload', () => {
    expect(() => assertNoSecondAuthor({ isAuthor: true })).toThrow(
      /An Author already exists/
    )
    expect(() => assertNoSecondAuthor({ title: 'Ms' })).not.toThrow()
  })

  it('normalizeMentor distinguishes the explicit lock from the role fallback', () => {
    expect(normalizeMentor({ isAuthor: true }).isAuthorLocked).toBe(true)
    expect(
      normalizeMentor({ role: 'Author of FCBS DIGI KUPPIYA' }).isAuthorLocked
    ).toBe(false)
    expect(
      normalizeMentor({ role: 'Author of FCBS DIGI KUPPIYA' }).isAuthor
    ).toBe(true)
  })
})

describe('publicMentorIsSynced', () => {  it('detects public docs that still carry removed descriptive fields', () => {
    const publicData = sanitizeMentor(PRIVATE_MENTOR, 0)
    const oldPublic = { ...publicData, bio: 'old bio' }
    expect(publicMentorIsSynced(oldPublic, publicData)).toBe(false)
  })

  it('is true when every compared field matches and no removed fields remain', () => {
    const publicData = sanitizeMentor(PRIVATE_MENTOR, 0)
    expect(publicMentorIsSynced({ ...publicData }, publicData)).toBe(true)
  })

  it('detects a changed Author photo so the public projection is rewritten', () => {
    const before = sanitizeMentor(
      { isAuthor: true, firstName: 'A', lastName: 'B', photoUrl: 'https://example.com/old.jpg' },
      0
    )
    const after = sanitizeMentor(
      { isAuthor: true, firstName: 'A', lastName: 'B', photoUrl: 'https://example.com/new.jpg' },
      0
    )
    expect(publicMentorIsSynced(before, after)).toBe(false)
  })

  it('updates an old doc that is missing nickname, role, or isAuthor', () => {
    const publicData = sanitizeMentor({ name: 'A', nickname: 'A', role: 'Tutor' }, 0)
    const oldPublic = {
      name: 'A',
      batch: '',
      department: 'bms',
      photo: '',
      order: 0,
    }
    expect(publicMentorIsSynced(oldPublic, publicData)).toBe(false)
  })

  it('compares exactly the documented sync fields', () => {
    expect(PUBLIC_MENTOR_SYNC_FIELDS).toEqual(PUBLIC_KEYS)
  })
})

describe('mentor helper text', () => {
  it('detects Sinhala and Tamil text', () => {
    expect(detectTextLang('FCBS')).toBeNull()
    expect(detectTextLang('දිලිනි')).toBe('si')
    expect(detectTextLang('திலினி')).toBe('ta')
  })
})

describe('mentorPhotoUrl', () => {
  it('adds one large-photo transformation to Cloudinary upload URLs', () => {
    expect(
      mentorPhotoUrl('https://res.cloudinary.com/demo/image/upload/v1/mentor.jpg')
    ).toBe(
      'https://res.cloudinary.com/demo/image/upload/c_limit,w_1000,f_auto,q_auto/v1/mentor.jpg'
    )
  })

  it('is idempotent for an already transformed URL', () => {
    const once = mentorPhotoUrl('https://res.cloudinary.com/demo/image/upload/v1/mentor.jpg')
    expect(mentorPhotoUrl(once)).toBe(once)
  })

  it('returns non-Cloudinary and empty URLs unchanged', () => {
    expect(mentorPhotoUrl('https://example.com/photo.jpg')).toBe('https://example.com/photo.jpg')
    expect(mentorPhotoUrl('')).toBe('')
    expect(mentorPhotoUrl(null)).toBe('')
  })
})
