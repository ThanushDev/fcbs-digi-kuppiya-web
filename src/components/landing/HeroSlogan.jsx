import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'

import { getHeroSlogansOnce } from '../../services/heroSlogans'
import {
  HERO_SLOGANS_CACHE_KEY,
  HERO_SLOGANS_HEIGHT_KEY,
  SLOGAN_SLOT_TEXT_CLASS,
  SLOGAN_TEXT_CLASS,
  clampInterval,
  clearHeroSlogansCache,
  createShuffleBag,
  getActiveSlogans,
} from '../../lib/heroSlogans'

const EASE = [0.23, 1, 0.32, 1]
const SR_ONLY_HEADING = 'FCBS Digi Kuppiya'
const DEFAULT_RESERVED_HEIGHT = '3.12em'

function readCache() {
  try {
    const raw = sessionStorage.getItem(HERO_SLOGANS_CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || !parsed.data) return null
    return parsed.data
  } catch {
    return null
  }
}

function writeCache(data) {
  try {
    sessionStorage.setItem(
      HERO_SLOGANS_CACHE_KEY,
      JSON.stringify({ cachedAt: Date.now(), data })
    )
  } catch {
    // Private mode / storage disabled: rotation still works, just no cache.
  }
}

function readRememberedHeight() {
  try {
    const value = Number(sessionStorage.getItem(HERO_SLOGANS_HEIGHT_KEY))
    if (!Number.isFinite(value) || value <= 0 || value > 1000) return null
    return value
  } catch {
    return null
  }
}

function writeRememberedHeight(height) {
  try {
    sessionStorage.setItem(HERO_SLOGANS_HEIGHT_KEY, String(Math.round(height)))
  } catch {
    // Ignore storage failures; the CSS reservation still applies.
  }
}

/**
 * Always read Firestore on mount so an admin add/edit/delete shows up on the
 * next landing visit. The session cache is now only an offline fallback: it is
 * never trusted without a server read, and a successful empty document clears
 * it so a deleted slogan can never linger for the rest of the session.
 */
function useHeroSlogans() {
  const cacheRef = useRef(undefined)
  if (cacheRef.current === undefined) cacheRef.current = readCache()

  const [data, setData] = useState(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let cancelled = false

    getHeroSlogansOnce()
      .then((result) => {
        if (cancelled) return
        if (result) writeCache(result)
        else clearHeroSlogansCache()
        setData(result ?? null)
        setReady(true)
      })
      .catch(() => {
        if (cancelled) return
        setData(cacheRef.current ?? null)
        setReady(true)
      })

    return () => {
      cancelled = true
    }
  }, [])

  return { data, ready }
}

export function HeroSlogan() {
  const { data, ready } = useHeroSlogans()
  const reducedMotion = useReducedMotion()

  const activeSlogans = useMemo(() => getActiveSlogans(data), [data])
  const listKey = activeSlogans.map((slogan) => slogan.id).join('|')
  const intervalSeconds = clampInterval(data?.intervalSeconds)

  const bagRef = useRef(null)
  const slotRef = useRef(null)
  const rememberedHeightRef = useRef(undefined)
  if (rememberedHeightRef.current === undefined) {
    rememberedHeightRef.current = readRememberedHeight()
  }
  const reservedHeight = rememberedHeightRef.current
    ? `${Math.round(rememberedHeightRef.current)}px`
    : DEFAULT_RESERVED_HEIGHT
  const [current, setCurrent] = useState(null)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [hidden, setHidden] = useState(
    () => typeof document !== 'undefined' && document.visibilityState === 'hidden'
  )

  useEffect(() => {
    const onVisibility = () => setHidden(document.visibilityState === 'hidden')
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  // Rebuild the shuffle bag whenever the active list changes.
  useEffect(() => {
    bagRef.current = createShuffleBag(activeSlogans)
    setCurrent(activeSlogans.length > 0 ? bagRef.current.next() : null)
  }, [activeSlogans, listKey])

  // Remember the rendered slot height so a later visit can reserve it exactly.
  useLayoutEffect(() => {
    if (!ready || activeSlogans.length === 0 || !slotRef.current) return
    const height = slotRef.current.getBoundingClientRect().height
    if (height > 0) writeRememberedHeight(height)
  }, [ready, activeSlogans, listKey])

  const paused = hovered || focused || hidden

  // One timeout per visible slogan; cleared on pause / list / interval change.
  useEffect(() => {
    if (!ready || paused || activeSlogans.length <= 1 || !current) return undefined
    const timer = setTimeout(() => {
      const next = bagRef.current?.next()
      if (next) setCurrent(next)
    }, intervalSeconds * 1000)
    return () => clearTimeout(timer)
  }, [ready, paused, intervalSeconds, current, listKey, activeSlogans])

  const slotState = !ready ? 'loading' : activeSlogans.length > 0 ? 'active' : 'empty'

  if (!ready || activeSlogans.length === 0) {
    return (
      <span
        ref={slotRef}
        data-testid="hero-slogan-slot"
        data-hero-slogans={slotState}
        className={`grid w-full transition-[min-height] duration-300 ease-out motion-reduce:transition-none ${SLOGAN_SLOT_TEXT_CLASS}`}
        style={{ minHeight: slotState === 'loading' ? reservedHeight : 0 }}
      >
        <span className="sr-only">{SR_ONLY_HEADING}</span>
      </span>
    )
  }

  return (
    <span
      ref={slotRef}
      data-testid="hero-slogan-slot"
      data-hero-slogans="active"
      className={`grid w-full ${SLOGAN_SLOT_TEXT_CLASS}`}
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      aria-live="off"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      {activeSlogans.map((slogan) => {
        const active = current?.id === slogan.id
        return (
          <motion.span
            key={slogan.id}
            lang={slogan.lang}
            data-testid={active ? 'hero-slogan-active' : 'hero-slogan'}
            data-active={active ? 'true' : 'false'}
            aria-hidden={active ? undefined : true}
            initial={{ opacity: 0, y: reducedMotion ? 0 : 10 }}
            animate={{ opacity: active ? 1 : 0, y: reducedMotion ? 0 : active ? 0 : 10 }}
            transition={{ duration: reducedMotion ? 0.15 : 0.6, ease: EASE }}
            className={`${SLOGAN_TEXT_CLASS} ${active ? '' : 'pointer-events-none'}`}
            style={{ gridArea: '1 / 1' }}
          >
            {slogan.text}
          </motion.span>
        )
      })}
    </span>
  )
}

export default HeroSlogan
