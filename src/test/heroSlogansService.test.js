import { describe, it, expect, vi, beforeEach } from 'vitest'

const env = vi.hoisted(() => ({ store: null, setCalls: 0, getCalls: 0 }))

vi.mock('../services/firebase', () => ({ db: { name: 'fake-db' } }))

vi.mock('firebase/firestore', () => {
  const snapshot = () => ({
    exists: () => env.store !== null,
    data: () => env.store,
  })
  return {
    doc: vi.fn((_db, collection, id) => ({ path: `${collection}/${id}` })),
    getDoc: vi.fn(async () => {
      env.getCalls += 1
      return snapshot()
    }),
    runTransaction: vi.fn(async (_db, callback) =>
      callback({
        get: async () => snapshot(),
        set: (_ref, payload) => {
          env.store = payload
          env.setCalls += 1
        },
      })
    ),
    serverTimestamp: vi.fn(() => 'SERVER_TS'),
  }
})

import { getDoc, runTransaction } from 'firebase/firestore'
import {
  addHeroSlogans,
  deleteHeroSlogan,
  getHeroSlogansOnce,
  heroSloganErrorMessage,
  saveHeroInterval,
  toggleHeroSlogan,
  updateHeroSlogan,
} from '../services/heroSlogans'

const A = { id: 'a', text: 'Hello world', lang: 'en', active: true, createdAt: '2026-01-01' }
const B = { id: 'b', text: 'උගත් අපේ අනාගතය', lang: 'si', active: true, createdAt: '2026-01-02' }

describe('hero slogan service', () => {
  beforeEach(() => {
    env.store = null
    env.setCalls = 0
    env.getCalls = 0
    vi.clearAllMocks()
  })

  it('reads the single settings document exactly once', async () => {
    env.store = { intervalSeconds: 7, slogans: [A] }
    await expect(getHeroSlogansOnce()).resolves.toEqual(env.store)
    expect(getDoc).toHaveBeenCalledTimes(1)
  })

  it('returns null when the settings document does not exist', async () => {
    await expect(getHeroSlogansOnce()).resolves.toBeNull()
  })

  it('adds valid slogans in one transaction and skips empty and duplicate input', async () => {
    await addHeroSlogans([
      { text: 'Hello world' },
      { text: 'hello  world' },
      { text: '   ' },
      { text: 'උගත් අපේ අනාගතය' },
    ])

    expect(runTransaction).toHaveBeenCalledTimes(1)
    expect(env.setCalls).toBe(1)
    expect(env.store.intervalSeconds).toBe(5)
    expect(env.store.updatedAt).toBe('SERVER_TS')
    expect(env.store.slogans).toHaveLength(2)
    expect(env.store.slogans.map((slogan) => slogan.lang)).toEqual(['en', 'si'])
    expect(env.store.slogans.every((slogan) => slogan.active === true)).toBe(true)
    expect(new Set(env.store.slogans.map((slogan) => slogan.id)).size).toBe(2)
  })

  it('does not add a slogan that duplicates an existing one (case-insensitive)', async () => {
    env.store = { intervalSeconds: 5, slogans: [A] }
    await addHeroSlogans([{ text: 'HELLO WORLD' }, { text: 'A second slogan' }])
    expect(env.store.slogans.map((slogan) => slogan.text)).toEqual([
      'Hello world',
      'A second slogan',
    ])
  })

  it('rejects intervals 1 and 61 without opening a transaction, and saves 10', async () => {
    await expect(saveHeroInterval(1)).rejects.toThrow(/between 2 and 60/)
    await expect(saveHeroInterval(61)).rejects.toThrow(/between 2 and 60/)
    expect(runTransaction).not.toHaveBeenCalled()

    await saveHeroInterval(10)
    expect(env.store.intervalSeconds).toBe(10)
  })

  it('toggles, edits and deletes a slogan transactionally', async () => {
    env.store = { intervalSeconds: 5, slogans: [A, B] }

    await toggleHeroSlogan('a')
    expect(env.store.slogans[0].active).toBe(false)

    await updateHeroSlogan('a', { text: 'අලුත් සිරස්තලය', lang: 'en' })
    expect(env.store.slogans[0].text).toBe('අලුත් සිරස්තලය')
    // Admin override wins over auto-detection.
    expect(env.store.slogans[0].lang).toBe('en')

    await deleteHeroSlogan('b')
    expect(env.store.slogans.map((slogan) => slogan.id)).toEqual(['a'])
  })

  it('refuses an edit that collides with another slogan', async () => {
    env.store = { intervalSeconds: 5, slogans: [A, B] }
    await expect(updateHeroSlogan('a', { text: B.text })).rejects.toThrow(/already exists/)
    expect(env.setCalls).toBe(0)
  })

  it('maps permission and network failures to readable messages', () => {
    expect(heroSloganErrorMessage({ code: 'permission-denied' })).toMatch(/Permission denied/)
    expect(heroSloganErrorMessage({ code: 'unavailable' })).toMatch(/Could not reach Firestore/)
    expect(heroSloganErrorMessage(new Error('Boom'))).toBe('Boom')
  })
})
