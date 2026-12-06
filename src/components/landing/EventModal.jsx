import React, { useEffect, useState, useRef, useCallback } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CalendarDays, Check, ChevronLeft, ChevronRight, MapPin, X } from 'lucide-react'

import { cloudinaryUrl } from '../../lib/eventsCloudinary.js'

const EASE = [0.23, 1, 0.32, 1]
let scrollLockCount = 0
let prevOverflowHtml = ''
let prevOverflowBody = ''

export function EventModal({ event, onClose }) {
  const [lightbox, setLightbox] = useState(null)
  const [visibleCount, setVisibleCount] = useState(12)
  const galleryRef = useRef(null)
  const count = event.images ? event.images.length : 0

  // Lazy-load more gallery images on scroll (IntersectionObserver), no new UI.
  const loadMore = useCallback(() => {
    setVisibleCount(prev => Math.min(prev + 12, count))
  }, [count])

  useEffect(() => {
    if (count <= 12) return
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && visibleCount < count) {
            loadMore()
          }
        })
      },
      { threshold: 0.1 }
    )
    const el = galleryRef.current
    if (el) observer.observe(el)
    return () => observer.disconnect()
  }, [count, visibleCount, loadMore])

  // Lock body scroll while the modal (or lightbox) is open; restore on unmount.
  // Use a module-level counter so nested modals (album + lightbox) don't unlock early.
  useEffect(() => {
    const html = document.documentElement
    const body = document.body
    if (scrollLockCount === 0) {
      prevOverflowHtml = html.style.overflow
      prevOverflowBody = body.style.overflow
    }
    scrollLockCount++
    html.style.overflow = 'hidden'
    body.style.overflow = 'hidden'
    return () => {
      scrollLockCount = Math.max(0, scrollLockCount - 1)
      if (scrollLockCount === 0) {
        html.style.overflow = prevOverflowHtml
        body.style.overflow = prevOverflowBody
      }
    }
  }, [])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (lightbox !== null) setLightbox(null)
        else onClose()
      }
      if (lightbox !== null && e.key === 'ArrowRight') setLightbox((lightbox + 1) % count)
      if (lightbox !== null && e.key === 'ArrowLeft') setLightbox((lightbox - 1 + count) % count)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [lightbox, count, onClose])

  const visibleGallery = (event.images || []).slice(0, visibleCount)
  const coverUrl = event.images && event.images.length > 0 ? cloudinaryUrl(event.images[0].url, 'thumb') : ''

  return (
    <motion.div
      className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2, ease: EASE }}
    >
      <div className="absolute inset-0 bg-ink/75 backdrop-blur-md" onClick={onClose} />

      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={event.name}
        initial={{ opacity: 0, y: 24, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 24, scale: 0.96 }}
        transition={{ duration: 0.26, ease: EASE }}
        className="glass relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl bg-ink-2/90 sm:rounded-3xl"
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-10 grid h-9 w-9 place-items-center rounded-full bg-ink/70 text-fg ring-1 ring-line backdrop-blur transition-colors duration-150 hover:bg-ink"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="overflow-y-auto">
          <div className="relative aspect-[16/8] w-full">
            {coverUrl ? (
              <img
                src={coverUrl}
                alt={event.name}
                className="h-full w-full object-cover"
                loading="lazy"
                decoding="async"
              />
            ) : (
              <div className="h-full w-full bg-gray-900/50 flex items-center justify-center">
                <span className="text-xs text-gray-500">No cover image</span>
              </div>
            )}
            <div className="absolute inset-0 bg-linear-to-t from-ink-2 via-ink-2/30 to-transparent" />
          </div>

          <div className="relative -mt-16 px-5 pb-7 sm:-mt-20 sm:px-8 sm:pb-9">
            <span className="rounded-full bg-mint/15 px-2.5 py-1 text-xs font-semibold text-mint-soft ring-1 ring-mint/30">
              {event.category}
            </span>
            <h3 className="mt-3 font-display text-2xl font-extrabold tracking-tight text-white sm:text-4xl">{event.name}</h3>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-4 w-4 text-mint" />
                {event.date}
              </span>
              {event.venue && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-mint" />
                  {event.venue}
                </span>
              )}
            </div>

            {event.description && (
              <div className="mt-7 grid gap-8 md:grid-cols-[1.5fr_1fr]">
                <p className="text-[15px] leading-relaxed text-fg/85">{event.description}</p>
                {event.highlights && event.highlights.length > 0 && (
                  <div>
                    <h4 className="text-sm font-semibold text-fg">Highlights</h4>
                    <ul className="mt-3 space-y-2.5">
                      {event.highlights.map((h) => (
                        <li key={h} className="flex gap-2.5 text-sm text-muted">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                          {h}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {(event.images || []).length > 0 && (
              <>
                <div className="mt-9 flex items-baseline justify-between">
                  <h4 className="font-display text-lg font-bold text-fg">Gallery</h4>
                  <span className="text-xs text-subtle">{count} photos · tap to enlarge</span>
                </div>
                <div
                  ref={galleryRef}
                  className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3"
                >
                  {visibleGallery.map((g, i) => (
                    <button
                      key={g.publicId || g.url || i}
                      onClick={() => setLightbox(i)}
                      className={`group relative overflow-hidden rounded-xl ring-1 ring-line ${i === 0 ? 'col-span-2 aspect-[16/9] sm:col-span-1 sm:aspect-square' : 'aspect-square'}`}
                    >
                      <img
                        src={cloudinaryUrl(g.url, 'thumb')}
                        alt={g.caption || ''}
                        className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-105"
                        loading="lazy"
                        decoding="async"
                      />
                      {g.caption && (
                        <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-ink/90 to-transparent p-2.5 text-left text-xs font-medium text-white opacity-100 transition-opacity duration-200 sm:opacity-0 sm:group-hover:opacity-100">
                          {g.caption}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </motion.div>

      <AnimatePresence>
        {lightbox !== null && (
          <motion.div
            className="fixed inset-0 z-[90] flex flex-col items-center justify-center bg-ink/95 p-4 backdrop-blur-sm sm:p-10"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: EASE }}
          >
            <button
              onClick={() => setLightbox(null)}
              className="absolute top-4 right-4 grid h-10 w-10 place-items-center rounded-full bg-white/10 text-white hover:bg-white/15"
              aria-label="Close photo"
            >
              <X className="h-5 w-5" />
            </button>

            <AnimatePresence mode="wait">
              <motion.img
                key={lightbox}
                src={cloudinaryUrl((event.images || [])[lightbox]?.url, 'full')}
                alt={(event.images || [])[lightbox]?.caption || ''}
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.97 }}
                transition={{ duration: 0.2, ease: EASE }}
                className="max-h-[72vh] max-w-full rounded-2xl object-contain shadow-2xl"
                loading="lazy"
                decoding="async"
              />
            </AnimatePresence>

            <div className="mt-5 flex items-center gap-4">
              <button
                onClick={() => setLightbox((lightbox - 1 + count) % count)}
                className="grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white hover:bg-white/15"
                aria-label="Previous photo"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <div className="min-w-0 text-center">
                <p className="text-sm font-medium text-white">
                  {(event.images || [])[lightbox]?.caption || ''}
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  {lightbox + 1} / {count}
                </p>
              </div>
              <button
                onClick={() => setLightbox((lightbox + 1) % count)}
                className="grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white hover:bg-white/15"
                aria-label="Next photo"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
