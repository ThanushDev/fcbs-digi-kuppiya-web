import { readFileSync } from 'node:fs'
import { describe, it, expect, vi } from 'vitest'
import {
  HERO_SLOGANS_MAX_TEXT,
  SLOGAN_FONT_SIZE_CLASS,
  SLOGAN_SLOT_TEXT_CLASS,
  SLOGAN_TEXT_CLASS,
  clampInterval,
  createShuffleBag,
  detectLanguage,
  getActiveSlogans,
  isDuplicateSlogan,
  normalizeSloganText,
  previewBulkAdd,
  validateInterval,
  validateSloganText,
} from '../lib/heroSlogans'

describe('shared slogan typography', () => {
  it('uses one responsive size, much smaller than the 42px/80px hero heading', () => {
    expect(SLOGAN_FONT_SIZE_CLASS).toBe('slogan-size')
    expect(SLOGAN_TEXT_CLASS).toContain(SLOGAN_FONT_SIZE_CLASS)
    expect(SLOGAN_SLOT_TEXT_CLASS).toBe(SLOGAN_FONT_SIZE_CLASS)
    expect(SLOGAN_TEXT_CLASS).not.toMatch(/text-6xl|text-\[80px\]|text-\[42px\]/)
  })

  it('defines both responsive sizes as CSS variables in one place', () => {
    const css = readFileSync('src/index.css', 'utf8')
    expect(css).toContain('--slogan-size: clamp(1.5rem, 3.8vw, 2.4rem)')
    expect(css).toContain('--slogan-size-si: clamp(1.4rem, 3.5vw, 2.2rem)')
    expect(css).toContain('font-size: var(--slogan-size)')
    expect(css).toContain('font-size: var(--slogan-size-si)')
  })

  it('keeps long slogans inside the card and readable', () => {
    expect(SLOGAN_TEXT_CLASS).toContain('[overflow-wrap:anywhere]')
    expect(SLOGAN_TEXT_CLASS).toContain('max-w-[48ch]')
    expect(SLOGAN_TEXT_CLASS).toContain('leading-[1.4]')
    expect(SLOGAN_TEXT_CLASS).toContain('text-balance')
  })
})

describe('detectLanguage', () => {
  it('detects English when there are no Sinhala or Tamil characters', () => {
    expect(detectLanguage('Learn, build & excel.')).toBe('en')
    expect(detectLanguage('Hello 123')).toBe('en')
    expect(detectLanguage('')).toBe('en')
  })

  it('detects Sinhala in U+0D80–U+0DFF', () => {
    expect(detectLanguage('උගත් අපේ අනාගතය')).toBe('si')
  })

  it('detects Tamil in U+0B80–U+0BFF', () => {
    expect(detectLanguage('கற்றல் எதிர்காலம்')).toBe('ta')
  })

  it('handles mixed text by the dominant script', () => {
    expect(detectLanguage('Hello උගත්')).toBe('si')
    expect(detectLanguage('கற்றல் கற்றல் උ')).toBe('ta')
  })
})

describe('interval helpers', () => {
  it('clamps stored values to an integer between 2 and 60 with default 5', () => {
    expect(clampInterval(1)).toBe(2)
    expect(clampInterval(61)).toBe(60)
    expect(clampInterval(5)).toBe(5)
    expect(clampInterval('10')).toBe(10)
    expect(clampInterval(5.6)).toBe(6)
    expect(clampInterval('nope')).toBe(5)
    expect(clampInterval(undefined)).toBe(5)
  })

  it('rejects non-integers and out-of-range values', () => {
    expect(validateInterval(1)).toMatch(/between 2 and 60/)
    expect(validateInterval(61)).toMatch(/between 2 and 60/)
    expect(validateInterval(5.5)).toMatch(/whole number/)
    expect(validateInterval(2)).toBeNull()
    expect(validateInterval(60)).toBeNull()
  })
})

describe('slogan text validation', () => {
  it('trims and collapses whitespace', () => {
    expect(normalizeSloganText('  hello   world  ')).toBe('hello world')
  })

  it('rejects empty and over-long text', () => {
    expect(validateSloganText('')).toMatch(/empty/)
    expect(validateSloganText('   ')).toMatch(/empty/)
    expect(validateSloganText('a'.repeat(HERO_SLOGANS_MAX_TEXT + 1))).toMatch(/140/)
  })

  it('rejects case-insensitive duplicates', () => {
    expect(isDuplicateSlogan('HELLO', ['hello'])).toBe(true)
    expect(validateSloganText('Hello', ['hello'])).toMatch(/already exists/)
    expect(validateSloganText('Hello', ['world'])).toBeNull()
  })
})

describe('createShuffleBag', () => {
  it('shows every item exactly once per cycle', () => {
    const bag = createShuffleBag(['a', 'b', 'c'], () => 0)
    const first = [bag.next(), bag.next(), bag.next()]
    expect(new Set(first)).toEqual(new Set(['a', 'b', 'c']))
    const second = [bag.next(), bag.next(), bag.next()]
    expect(new Set(second)).toEqual(new Set(['a', 'b', 'c']))
  })

  it('never repeats the same item twice in a row, including across reshuffles', () => {
    const bag = createShuffleBag(['a', 'b', 'c'], () => 0)
    let previous = bag.next()
    for (let i = 0; i < 30; i += 1) {
      const next = bag.next()
      expect(next).not.toBe(previous)
      previous = next
    }
  })

  it('handles zero, one and two items', () => {
    expect(createShuffleBag([]).next()).toBeNull()

    const single = createShuffleBag(['only'])
    expect(single.next()).toBe('only')
    expect(single.next()).toBe('only')

    const pair = createShuffleBag(['a', 'b'], () => 0)
    let previous = pair.next()
    for (let i = 0; i < 10; i += 1) {
      const next = pair.next()
      expect(next).not.toBe(previous)
      previous = next
    }
  })

  it('uses the injected random function', () => {
    const random = vi.fn(() => 0.5)
    const bag = createShuffleBag(['a', 'b', 'c'], random)
    bag.next()
    expect(random).toHaveBeenCalled()
  })
})

describe('previewBulkAdd', () => {
  it('marks empty, too-long and duplicate lines as skipped', () => {
    const long = 'x'.repeat(HERO_SLOGANS_MAX_TEXT + 1)
    const raw = ['Hello', '', 'hello', long, 'කැම්පස් එකේ අලුත් දේ', 'Hello'].join('\n')
    const { lines, addable } = previewBulkAdd(raw, ['Hello world'])

    expect(lines[0].status).toBe('add')
    expect(lines[1].status).toBe('skip')
    expect(lines[1].reason).toMatch(/Empty/)
    expect(lines[2].status).toBe('skip')
    expect(lines[2].reason).toMatch(/Duplicate/)
    expect(lines[3].status).toBe('skip')
    expect(lines[3].reason).toMatch(/Too long/)
    expect(lines[4].status).toBe('add')
    expect(lines[4].lang).toBe('si')
    expect(lines[5].status).toBe('skip')
    expect(lines[5].reason).toMatch(/Duplicate in paste/)
    expect(addable).toHaveLength(2)
  })
})

describe('getActiveSlogans', () => {
  it('skips inactive, empty and duplicate slogans and fixes language', () => {
    const active = getActiveSlogans({
      slogans: [
        { id: '1', text: 'Hello', lang: 'en', active: true },
        { id: '2', text: 'Inactive', lang: 'en', active: false },
        { id: '3', text: '   ', lang: 'en', active: true },
        { id: '4', text: 'hello', lang: 'si', active: true },
        { id: '5', text: 'උගත්', lang: 'bogus', active: true },
      ],
    })
    expect(active.map((item) => item.id)).toEqual(['1', '5'])
    expect(active[1].lang).toBe('si')
  })
})
