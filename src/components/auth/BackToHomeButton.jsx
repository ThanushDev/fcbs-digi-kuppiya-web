import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

/**
 * Small secondary "Home" link shown inside the top-left of the auth cards.
 * Shared by Login and Register so the style stays in sync.
 */
export function BackToHomeButton({ className = '' }) {
  return (
    <Link
      to="/"
      aria-label="Back to Home"
      className={`inline-flex h-9 items-center gap-1.5 rounded-xl bg-indigo-500/10 px-3 text-xs font-semibold text-indigo-700 transition-colors duration-150 hover:bg-indigo-500/20 hover:text-indigo-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 focus-visible:ring-offset-white ${className}`.trim()}
    >
      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
      Home
    </Link>
  )
}

export default BackToHomeButton
