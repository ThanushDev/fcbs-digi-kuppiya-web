import React from 'react'

const COLORS = [
  'bg-cyan/20 text-cyan-soft',
  'bg-mint/20 text-mint-soft',
  'bg-violet/20 text-violet-soft',
  'bg-magenta/20 text-magenta',
]

function initialsOf(name) {
  return String(name || '')
    .split(' ')
    .map((part) => part.charAt(0))
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

/** Gradient-ring initials avatar, shared by the cards and the popup. */
export function MentorAvatar({ name = '', variant = 'card' }) {
  const initials = initialsOf(name)
  const outerSize =
    variant === 'lg' ? 'h-32 w-32 sm:h-40 sm:w-40' : 'h-24 w-24 sm:h-28 sm:w-28'
  const innerSize =
    variant === 'lg' ? 'h-20 w-20 text-2xl sm:h-24 sm:w-24 sm:text-3xl' : 'text-xs'

  let hash = 0
  for (let i = 0; i < name.length; i += 1) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash)
  }
  const colorClass = COLORS[Math.abs(hash) % COLORS.length]

  return (
    <div
      data-testid="mentor-avatar"
      data-variant={variant}
      className={`relative ${outerSize} flex shrink-0 items-center justify-center rounded-full border-4 border-ink`}
    >
      <div className="absolute -inset-[3px] rounded-full bg-[conic-gradient(from_140deg,#22D3EE,#A855F7,#E879F9,#22D3EE)] opacity-90" />
      <div className="absolute -inset-3 rounded-full bg-mint/15 blur-xl" />
      <div
        className={`relative z-10 flex items-center justify-center rounded-full font-display font-bold ${colorClass} ${innerSize}`}
      >
        {initials}
      </div>
    </div>
  )
}

export default MentorAvatar
