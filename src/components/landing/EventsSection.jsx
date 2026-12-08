import React, { useEffect, useRef, useState, useCallback } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight, Images } from 'lucide-react'

import { getPublicEvents } from '../../services/firestore.js'
import { trackEvent } from '../../lib/optionalFeatures'
import { cloudinaryUrl } from '../../lib/eventsCloudinary.js'
import { EventModal } from './EventModal.jsx'
import { EventsStrip } from './EventsStrip.jsx'

const EASE = [0.23, 1, 0.32, 1]
const INTERVAL = 5500
const INITIAL_VISIBLE = 12

export function EventsSection() {
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [openEvent, setOpenEvent] = useState(null)
  const [dir, setDir] = useState(1)
  const dragged = useRef(false)
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE)

  const loadMore = useCallback(() => {
    setVisibleCount((prev) => Math.min(prev + INITIAL_VISIBLE, events.length))
  }, [events.length])

  useEffect(() => {
    if (events.length <= INITIAL_VISIBLE) return
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && visibleCount < events.length) {
            loadMore()
          }
        })
      },
      { threshold: 0.1 }
    )
    const el = document.getElementById('events-strip')
    if (el) observer.observe(el)
    return () => observer.disconnect()
  }, [events.length, visibleCount, loadMore])

  useEffect(() => {
    const load = async () => {
      try {
        const data = await getPublicEvents()
        setEvents(data)
      } catch (error) {
        console.error('Error loading events:', error)
        setEvents([])
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const go = (next) => {
    setDir((prev) =>
      next > prev || (prev === events.length - 1 && next === 0) ? 1 : -1
    )
    setIndex((next + events.length) % events.length)
  }

  const openAlbum = (event) => {
    trackEvent('view_event_album', { event_id: event?.id })
    setOpenEvent(event)
  }

  useEffect(() => {
    if (paused || openEvent || events.length <= 1) return
    const t = setTimeout(() => {
      setDir(1)
      setIndex((i) => (i + 1) % events.length)
    }, INTERVAL)
    return () => clearTimeout(t)
  }, [index, paused, openEvent, events.length])

  const ev = events[index]

  if (loading) {
    return (
      <section id="events" className="relative scroll-mt-24 py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <h2 className="font-display text-3xl font-bold tracking-[-0.02em] text-fg sm:text-[44px] sm:leading-[1.1]">
                Life behind the <span className="text-gradient">lecture hall.</span>
              </h2>
              <p className="mt-4 text-base leading-relaxed text-muted">
                The energy, the talent, and the memories of campus life. Tap an event to relive the full story.
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <button className="glass grid h-11 w-11 place-items-center rounded-xl text-fg transition-[border-color,background-color] duration-150 hover:border-white/25 hover:bg-white/5" disabled>
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button className="glass grid h-11 w-11 place-items-center rounded-xl text-fg transition-[border-color,background-color] duration-150 hover:border-white/25 hover:bg-white/5" disabled>
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </div>
          <div className="mt-12">
            <div className="relative aspect-[4/5] w-full overflow-hidden rounded-3xl border border-line bg-ink-2 sm:aspect-[16/9] lg:aspect-[21/9]">
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-8 h-8 border-4 border-mint/30 border-t-mint rounded-full animate-spin" />
              </div>
            </div>
          </div>
        </div>
      </section>
    )
  }

  if (events.length === 0) {
    return (
      <section id="events" className="relative scroll-mt-24 py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <h2 className="font-display text-3xl font-bold tracking-[-0.02em] text-fg sm:text-[44px] sm:leading-[1.1]">
                Life behind the <span className="text-gradient">lecture hall.</span>
              </h2>
              <p className="mt-4 text-base leading-relaxed text-muted">
                The energy, the talent, and the memories of campus life. Tap an event to relive the full story.
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <button className="glass grid h-11 w-11 place-items-center rounded-xl text-fg transition-[border-color,background-color] duration-150 hover:border-white/25 hover:bg-white/5" disabled>
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button className="glass grid h-11 w-11 place-items-center rounded-xl text-fg transition-[border-color,background-color] duration-150 hover:border-white/25 hover:bg-white/5" disabled>
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </div>
          <div className="mt-12">
            <div className="glass flex flex-col items-center justify-center rounded-3xl p-12 text-center border border-line">
              <p className="text-sm text-muted">No campus events yet. Check back soon.</p>
            </div>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section id="events" className="relative scroll-mt-24 py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl font-bold tracking-[-0.02em] text-fg sm:text-[44px] sm:leading-[1.1]">
              Life behind the <span className="text-gradient">lecture hall.</span>
            </h2>
            <p className="mt-4 text-base leading-relaxed text-muted">
              The energy, the talent, and the memories of campus life. Tap an event to relive the full story.
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            <button
              onClick={() => go(index - 1)}
              className="glass grid h-11 w-11 place-items-center rounded-xl text-fg transition-[border-color,background-color] duration-150 hover:border-white/25 hover:bg-white/5"
              aria-label="Previous event"
              disabled={events.length <= 1}
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              onClick={() => go(index + 1)}
              className="glass grid h-11 w-11 place-items-center rounded-xl text-fg transition-[border-color,background-color] duration-150 hover:border-white/25 hover:bg-white/5"
              aria-label="Next event"
              disabled={events.length <= 1}
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>
        <div className="mt-12" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
          <div className="relative aspect-[4/5] w-full overflow-hidden rounded-3xl border border-line bg-ink-2 sm:aspect-[16/9] lg:aspect-[21/9]">
            <AnimatePresence initial={false} custom={dir} mode="popLayout">
              <motion.button
                key={ev.id}
                custom={dir}
                variants={{
                  enter: (d) => ({ opacity: 0, x: d * 60 }),
                  center: { opacity: 1, x: 0 },
                  exit: (d) => ({ opacity: 0, x: d * -60 }),
                }}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.3, ease: EASE }}
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.2}
                onDragStart={() => {
                  dragged.current = true
                }}
                onDragEnd={(_, info) => {
                  if (info.offset.x < -60) go(index + 1)
                  else if (info.offset.x > 60) go(index - 1)
                  setTimeout(() => {
                    dragged.current = false
                  }, 0)
                }}
                onClick={() => {
                  if (!dragged.current) openAlbum(ev)
                }}
                className="group absolute inset-0 block h-full w-full cursor-pointer text-left"
                aria-label={`Open ${ev.name}`}
                style={{ touchAction: 'pan-y' }}
              >
                {ev.coverImage || (ev.images && ev.images.length > 0) ? (
                  <img
                    src={cloudinaryUrl((ev.coverImage || ev.images[0].url), 'cover')}
                    alt={ev.name}
                    draggable={false}
                    className="h-full w-full object-cover object-center transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                    loading="lazy"
                    decoding="async"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none'
                    }}
                  />
                ) : (
                  <div className="h-full w-full bg-gray-900/50 flex items-center justify-center">
                    <span className="text-xs text-gray-500">No cover image</span>
                  </div>
                )}
                <div className="absolute inset-0 bg-linear-to-t from-ink via-ink/55 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 flex flex-col gap-4 p-5 sm:p-8 lg:flex-row lg:items-end lg:justify-between lg:p-10">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-mint/15 px-2.5 py-1 text-xs font-semibold text-mint-soft ring-1 ring-mint/30 backdrop-blur">
                        {ev.category}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-fg/80">
                        <CalendarDays className="h-3.5 w-3.5" />
                        {ev.date}
                      </span>
                    </div>
                    <h3 className="mt-3 font-display text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
                      {ev.name}
                    </h3>
                    {ev.summary && (
                      <p className="mt-2 max-w-xl text-sm text-fg/80 sm:text-base">
                        {ev.summary}
                      </p>
                    )}
                  </div>
                  <span className="glass inline-flex shrink-0 items-center gap-2 self-start rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition-[border-color,background-color] duration-150 group-hover:border-mint/40 group-hover:bg-mint/10 lg:self-auto">
                    <Images className="w-4 h-4" />
                    View Gallery & Details
                    <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
                  </span>
                </div>
              </motion.button>
            </AnimatePresence>
          </div>

          <EventsStrip
            events={events.slice(0, visibleCount)}
            activeIndex={index}
            onCardClick={(e, i) => (i === index ? openAlbum(e) : go(i))}
          />
        </div>
        </div>

        <AnimatePresence>
          {openEvent && <EventModal key="event" event={openEvent} onClose={() => setOpenEvent(null)} />}
        </AnimatePresence>
      </section>
    )
}
