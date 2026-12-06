import { useEffect, useRef } from 'react'
import { cloudinaryUrl } from '../../lib/eventsCloudinary.js'

export function EventsStrip({ events, activeIndex, onCardClick }) {
  const ref = useRef(null)
  // Remember the last index we centred on. It starts equal to the mount index
  // so the strip is NOT scrolled at all on initial render (page must stay at top).
  const lastActive = useRef(activeIndex)

  // Center the active thumbnail by scrolling ONLY the strip container
  // horizontally. Never touches window.scrollY. Skipped on initial mount.
  useEffect(() => {
    if (lastActive.current === activeIndex) return
    if (!ref.current || events.length === 0) return
    lastActive.current = activeIndex
    const card = ref.current.children[activeIndex]
    if (!card) return
    const stripRect = ref.current.getBoundingClientRect()
    const cardRect = card.getBoundingClientRect()
    const targetLeft =
      ref.current.scrollLeft +
      (cardRect.left - stripRect.left) -
      (stripRect.width - cardRect.width) / 2
    ref.current.scrollTo({ left: targetLeft, behavior: 'smooth' })
  }, [activeIndex, events.length])

  return (
    <div
      ref={ref}
      id="events-strip"
      data-testid="events-strip"
      className="no-scrollbar min-w-0 mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-padding-5 px-5 sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0"
      style={{ touchAction: 'pan-x' }}
    >
      {events.map((e, i) => {
        const active = i === activeIndex
        const coverUrl =
          e.images && e.images.length > 0 ? cloudinaryUrl(e.images[0].url, 'thumb') : ''
        return (
          <button
            key={e.id}
            onClick={() => onCardClick(e, i)}
            className={`group relative w-[78%] shrink-0 snap-start overflow-hidden rounded-2xl border text-left transition-[border-color,opacity] duration-200 sm:w-auto ${
              active ? 'border-mint/40' : 'border-line opacity-60 hover:opacity-100'
            }`}
          >
            <div className="flex items-center gap-3 p-2.5">
              {coverUrl ? (
                <img
                  src={coverUrl}
                  alt=""
                  draggable={false}
                  className="h-12 w-16 shrink-0 rounded-lg object-cover"
                  loading="lazy"
                  decoding="async"
                />
              ) : (
                <div className="h-12 w-16 shrink-0 rounded-lg bg-gray-900/50 flex items-center justify-center">
                  <span className="text-[10px] text-gray-500">No img</span>
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-fg">{e.name}</p>
                <p className="truncate text-xs text-subtle">{e.category}</p>
              </div>
            </div>
          </button>
        )
      })}
    </div>
  )
}
