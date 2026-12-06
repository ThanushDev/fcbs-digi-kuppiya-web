import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'

/**
 * Shared "Create Account" + "Already have an account?" pair.
 *
 * Both buttons receive the exact same class string so the pair always stays in
 * sync with the Create Account styling at the call site.
 *
 * - Logged out / auth loading -> render the pair (same as today, no flicker).
 * - Logged in                 -> render nothing; keep the rest of the page as-is.
 */
export function AuthCtaButtons({
  createClassName,
  containerClassName = '',
  onRegister,
  withArrow = false,
}) {
  const auth = useAuth() || {}
  const { user, loading } = auth

  if (!loading && user) return null

  return (
    <div className={containerClassName}>
      <button type="button" onClick={onRegister} className={createClassName}>
        Create Account
        {withArrow && (
          <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
        )}
      </button>
      <Link to="/login" className={createClassName}>
        Login Here
      </Link>
    </div>
  )
}

export default AuthCtaButtons
