import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'

vi.mock('../services/heroSlogans', () => ({
  getHeroSlogansOnce: vi.fn(),
}))

import { getHeroSlogansOnce } from '../services/heroSlogans'
import { HeroSlogan } from '../components/landing/HeroSlogan'
import {
  HERO_SLOGANS_CACHE_KEY,
  HERO_SLOGANS_HEIGHT_KEY,
  SLOGAN_TEXT_CLASS,
} from '../lib/heroSlogans'

function stubMatchMedia(reduced = false) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query) => ({
      matches: reduced && query.includes('prefers-reduced-motion'),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }))
  )
}

const flush = async () => {
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
  })
}

function renderHero() {
  return render(
    <h1>
      <HeroSlogan />
    </h1>
  )
}

async function renderSlogans(data) {
  getHeroSlogansOnce.mockResolvedValue(data)
  const utils = renderHero()
  await flush()
  return utils
}

function activeText() {
  return screen.getByTestId('hero-slogan-active').textContent
}

const EN = { id: 'en', text: 'Learn, build and excel.', lang: 'en', active: true }
const SI = { id: 'si', text: 'උගත් අපේ අනාගතය', lang: 'si', active: true }
const TA = { id: 'ta', text: 'கற்றல் எதிர்காலம்', lang: 'ta', active: true }

describe('HeroSlogan', () => {
  beforeEach(() => {
    sessionStorage.clear()
    vi.useFakeTimers()
    stubMatchMedia(false)
    vi.mocked(getHeroSlogansOnce).mockReset()
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'visible',
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it('renders no slogan and an sr-only h1 when there are no slogans', async () => {
    await renderSlogans({ intervalSeconds: 5, slogans: [] })

    expect(screen.queryByTestId('hero-slogan-active')).toBeNull()
    expect(document.body.textContent).not.toContain('Empowering undergraduates')

    const heading = screen.getByRole('heading', { level: 1 })
    expect(heading).toHaveTextContent('FCBS Digi Kuppiya')
    expect(heading.querySelector('.sr-only')).not.toBeNull()

    const slot = screen.getByTestId('hero-slogan-slot')
    expect(slot.getAttribute('data-hero-slogans')).toBe('empty')
    expect(slot.style.minHeight).toBe('0px')
  })

  it('renders no slogan and an sr-only h1 when the read fails', async () => {
    getHeroSlogansOnce.mockRejectedValue(new Error('offline'))
    renderHero()
    await flush()

    expect(screen.queryByTestId('hero-slogan-active')).toBeNull()
    expect(document.body.textContent).not.toContain('Empowering undergraduates')

    const heading = screen.getByRole('heading', { level: 1 })
    expect(heading).toHaveTextContent('FCBS Digi Kuppiya')
    expect(screen.getByTestId('hero-slogan-slot').getAttribute('data-hero-slogans')).toBe('empty')
    expect(screen.getByTestId('hero-slogan-slot').style.minHeight).toBe('0px')
  })

  it('reserves the slot and shows no visible slogan while loading', async () => {
    getHeroSlogansOnce.mockReturnValue(new Promise(() => {}))
    renderHero()
    await flush()

    expect(screen.queryByTestId('hero-slogan-active')).toBeNull()
    expect(screen.queryByText(SI.text)).toBeNull()
    expect(document.body.textContent).not.toContain('Empowering undergraduates')

    const slot = screen.getByTestId('hero-slogan-slot')
    expect(slot.getAttribute('data-hero-slogans')).toBe('loading')
    expect(slot.style.minHeight).toBe('3.12em')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('FCBS Digi Kuppiya')
  })

  it('reserves the remembered height while loading', async () => {
    sessionStorage.setItem(HERO_SLOGANS_HEIGHT_KEY, '222')
    getHeroSlogansOnce.mockReturnValue(new Promise(() => {}))
    renderHero()
    await flush()

    expect(screen.getByTestId('hero-slogan-slot').style.minHeight).toBe('222px')
    expect(screen.queryByTestId('hero-slogan-active')).toBeNull()
  })

  it('shows slogans that arrive after several seconds', async () => {
    getHeroSlogansOnce.mockImplementation(
      () =>
        new Promise((resolve) => {
          setTimeout(() => resolve({ intervalSeconds: 5, slogans: [EN] }), 4000)
        })
    )
    renderHero()
    await flush()

    expect(screen.queryByTestId('hero-slogan-active')).toBeNull()
    expect(screen.getByTestId('hero-slogan-slot').getAttribute('data-hero-slogans')).toBe('loading')

    await act(async () => {
      await vi.advanceTimersByTimeAsync(4000)
    })

    expect(screen.getByText(EN.text)).toBeInTheDocument()
    expect(screen.getByTestId('hero-slogan-slot').getAttribute('data-hero-slogans')).toBe('active')
  })

  it('uses an expired cache when the read fails', async () => {
    sessionStorage.setItem(
      HERO_SLOGANS_CACHE_KEY,
      JSON.stringify({
        cachedAt: Date.now() - 24 * 60 * 60 * 1000,
        data: { intervalSeconds: 5, slogans: [SI] },
      })
    )
    getHeroSlogansOnce.mockRejectedValue(new Error('offline'))
    renderHero()
    await flush()

    expect(screen.getByText(SI.text)).toBeInTheDocument()
    expect(screen.getByTestId('hero-slogan-slot').getAttribute('data-hero-slogans')).toBe('active')
  })

  it('rotates after the configured interval', async () => {
    await renderSlogans({ intervalSeconds: 2, slogans: [EN, SI] })
    const first = activeText()

    await act(async () => {
      vi.advanceTimersByTime(2000)
    })
    expect(activeText()).not.toBe(first)
  })

  it('uses a changed interval when the page reads a new interval', async () => {
    const first = await renderSlogans({ intervalSeconds: 2, slogans: [EN, SI] })
    first.unmount()
    sessionStorage.clear()

    await renderSlogans({ intervalSeconds: 3, slogans: [EN, SI] })
    const before = activeText()

    await act(async () => {
      vi.advanceTimersByTime(2000)
    })
    expect(activeText()).toBe(before)

    await act(async () => {
      vi.advanceTimersByTime(1000)
    })
    expect(activeText()).not.toBe(before)
  })

  it('pauses on hover and resumes afterwards', async () => {
    await renderSlogans({ intervalSeconds: 2, slogans: [EN, SI] })
    const container = screen.getByTestId('hero-slogan-active').parentElement
    const before = activeText()

    fireEvent.mouseEnter(container)
    await act(async () => {
      vi.advanceTimersByTime(2000)
    })
    expect(activeText()).toBe(before)

    fireEvent.mouseLeave(container)
    await act(async () => {
      vi.advanceTimersByTime(2000)
    })
    expect(activeText()).not.toBe(before)
  })

  it('pauses while the document is hidden', async () => {
    await renderSlogans({ intervalSeconds: 2, slogans: [EN, SI] })
    const before = activeText()

    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'hidden',
    })
    fireEvent(document, new Event('visibilitychange'))

    await act(async () => {
      vi.advanceTimersByTime(2000)
    })
    expect(activeText()).toBe(before)

    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'visible',
    })
    fireEvent(document, new Event('visibilitychange'))

    await act(async () => {
      vi.advanceTimersByTime(2000)
    })
    expect(activeText()).not.toBe(before)
  })

  it('respects reduced motion and still rotates', async () => {
    // framer-motion stores the OS preference in a motion-dom singleton. Flip the
    // real singleton (no module mocking) so useReducedMotion returns true.
    const motionDom = await import('motion-dom')
    motionDom.hasReducedMotionListener.current = true
    motionDom.prefersReducedMotion.current = true

    try {
      await renderSlogans({ intervalSeconds: 2, slogans: [EN, SI] })
      const container = screen.getByTestId('hero-slogan-active').parentElement
      expect(container.getAttribute('data-reduced-motion')).toBe('true')
      const before = activeText()

      await act(async () => {
        vi.advanceTimersByTime(2000)
      })
      expect(activeText()).not.toBe(before)
    } finally {
      motionDom.prefersReducedMotion.current = false
    }
  })

  it('skips inactive slogans', async () => {
    await renderSlogans({
      intervalSeconds: 5,
      slogans: [EN, { ...SI, active: false }, TA],
    })
    expect(screen.queryByText(SI.text)).toBeNull()
    expect(screen.getByText(EN.text)).toBeInTheDocument()
    expect(screen.getByText(TA.text)).toBeInTheDocument()
  })

  it('stacks every active slogan and shows only one', async () => {
    await renderSlogans({ intervalSeconds: 5, slogans: [EN, SI, TA] })

    const all = [
      ...screen.getAllByTestId('hero-slogan'),
      screen.getByTestId('hero-slogan-active'),
    ]
    expect(all).toHaveLength(3)

    const active = screen.getByTestId('hero-slogan-active')
    expect(active.getAttribute('aria-hidden')).toBeNull()

    const inactive = all.filter((element) => element !== active)
    expect(inactive).toHaveLength(2)
    inactive.forEach((element) => {
      expect(element.getAttribute('aria-hidden')).toBe('true')
      expect(element.dataset.active).toBe('false')
    })

    const container = active.parentElement
    expect(container.className).toContain('grid')
    expect(container.getAttribute('aria-live')).toBe('off')
    all.forEach((element) => expect(element.style.gridArea).toBe('1 / 1'))
  })

  it('sets the correct lang attribute for each slogan', async () => {
    await renderSlogans({ intervalSeconds: 5, slogans: [EN, SI, TA] })
    expect(screen.getByText(EN.text).getAttribute('lang')).toBe('en')
    expect(screen.getByText(SI.text).getAttribute('lang')).toBe('si')
    expect(screen.getByText(TA.text).getAttribute('lang')).toBe('ta')
  })

  it('always refetches on mount so a deleted slogan cannot stay cached', async () => {
    const deleted = { id: 'gone', text: 'Deleted slogan', lang: 'en', active: true }
    sessionStorage.setItem(
      HERO_SLOGANS_CACHE_KEY,
      JSON.stringify({
        cachedAt: Date.now(),
        data: { intervalSeconds: 5, slogans: [deleted] },
      })
    )
    getHeroSlogansOnce.mockResolvedValue({ intervalSeconds: 5, slogans: [EN] })
    renderHero()
    await flush()

    expect(getHeroSlogansOnce).toHaveBeenCalledTimes(1)
    expect(screen.queryByText(deleted.text)).toBeNull()
    expect(screen.getByText(EN.text)).toBeInTheDocument()
  })

  it('uses a fresh cache only when the server read fails', async () => {
    sessionStorage.setItem(
      HERO_SLOGANS_CACHE_KEY,
      JSON.stringify({
        cachedAt: Date.now(),
        data: { intervalSeconds: 5, slogans: [SI] },
      })
    )
    getHeroSlogansOnce.mockRejectedValue(new Error('offline'))
    renderHero()
    await flush()

    expect(getHeroSlogansOnce).toHaveBeenCalledTimes(1)
    expect(screen.getByText(SI.text)).toBeInTheDocument()
  })

  it('clears the cached slogans when the server document is empty', async () => {
    sessionStorage.setItem(
      HERO_SLOGANS_CACHE_KEY,
      JSON.stringify({
        cachedAt: Date.now(),
        data: { intervalSeconds: 5, slogans: [EN] },
      })
    )
    await renderSlogans(null)

    expect(sessionStorage.getItem(HERO_SLOGANS_CACHE_KEY)).toBeNull()
    expect(screen.queryByTestId('hero-slogan-active')).toBeNull()
  })

  it('renders the shared responsive wrapping style on each slogan', async () => {
    await renderSlogans({ intervalSeconds: 5, slogans: [EN, SI] })

    const active = screen.getByTestId('hero-slogan-active')
    expect(active.className).toContain(SLOGAN_TEXT_CLASS)
    expect(active.className).toContain('slogan-size')
    expect(active.className).toContain('[overflow-wrap:anywhere]')
    expect(active.className).toContain('max-w-[48ch]')
  })

  it('never calls scrollIntoView while rotating', async () => {
    const scrollSpy = vi.fn()
    Element.prototype.scrollIntoView = scrollSpy
    try {
      await renderSlogans({ intervalSeconds: 2, slogans: [EN, SI] })
      await act(async () => {
        vi.advanceTimersByTime(4000)
      })
      expect(scrollSpy).not.toHaveBeenCalled()
    } finally {
      delete Element.prototype.scrollIntoView
    }
  })
})
