import React from 'react'

import { mentorPhotoUrl } from '../../lib/mentorCloudinary.js'

function initialsOf(name) {
  return String(name || '')
    .split(' ')
    .map((part) => part.charAt(0))
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

const PLACEHOLDER_BG =
  'bg-[radial-gradient(circle_at_28%_18%,rgba(34,211,238,0.38),transparent_55%),radial-gradient(circle_at_78%_28%,rgba(168,85,247,0.42),transparent_58%),linear-gradient(160deg,#0b1220,#171d2e)]'

/**
 * Large popup photo, styled after the dashboard mentor popup: a portrait
 * rounded rectangle, object-cover, bottom gradient and overlaid name area.
 * The small round MentorAvatar stays on the cards only.
 */
export function MentorPhotoLarge({ mentor, children }) {
  const photo = mentorPhotoUrl(mentor.photoUrl || mentor.photo)
  const initials = initialsOf(mentor.name)

  return (
    <div
      data-testid="mentor-photo-large"
      className="relative mx-auto w-full max-w-[24rem] overflow-hidden px-3 pt-3 pb-1 md:max-w-none md:px-0 md:pt-0 md:pb-0"
    >
      {/* Tilted brand-gradient backdrop. The wrapper clips its rotation so it
          can never add horizontal overflow to the popup. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-5 inset-y-4 rotate-3 rounded-[2rem] bg-[linear-gradient(135deg,#22D3EE_0%,#A855F7_55%,#E879F9_100%)] opacity-30 blur-md sm:inset-x-3 sm:inset-y-3"
      />

      <div
        data-testid="mentor-photo-large-frame"
        className={`relative isolate aspect-[4/5] max-h-[45dvh] w-full overflow-hidden rounded-3xl border border-line/70 shadow-2xl md:max-h-none ${PLACEHOLDER_BG}`}
      >
        {photo ? (
          <img
            src={photo}
            alt={mentor.name}
            className="absolute inset-0 h-full w-full object-cover object-[center_20%]"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <span
              data-testid="mentor-photo-large-initials"
              className="select-none px-4 text-center font-display text-6xl font-bold leading-none tracking-tight text-fg/90 sm:text-7xl"
            >
              {initials || '?'}
            </span>
          </div>
        )}

        {/* Same bottom gradient as the dashboard popup; the caller passes the
            name/nickname overlay as children so aria-labelledby stays intact. */}
        <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-ink via-ink/80 to-transparent px-4 pt-16 pb-4 sm:px-5 sm:pt-20 sm:pb-5">
          {children}
        </div>
      </div>
    </div>
  )
}

export default MentorPhotoLarge
