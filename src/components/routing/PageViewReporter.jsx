import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'

import { sanitizePath, sanitizeTitle } from '../../lib/routePrivacy'
import { trackPageView } from '../../lib/optionalFeatures'

function isAdminPath(pathname) {
  return pathname === '/admin' || pathname.startsWith('/admin/')
}

/**
 * SPA page-view reporter.
 *
 * IMPORTANT: this file lives at a neutral path (no "analytics" in the URL) and
 * imports reporting through optionalFeatures, which loads the analytics module
 * dynamically. Ad-blocked analytics therefore cannot break React rendering.
 *
 * It tracks one page_view per non-admin navigation, sanitizes the URL/title
 * first, and skips the duplicate effect run caused by React StrictMode.
 */
export function AnalyticsTracker() {
  const location = useLocation()
  const lastTrackedKey = useRef(null)

  useEffect(() => {
    const { pathname, search, key } = location

    // Admin panel routes are intentionally excluded from analytics.
    if (isAdminPath(pathname)) return

    const locationKey = key || `${pathname}${search}`
    if (lastTrackedKey.current === locationKey) return
    lastTrackedKey.current = locationKey

    const title = typeof document !== 'undefined' ? document.title : ''
    trackPageView(sanitizePath(`${pathname}${search}`), sanitizeTitle(title))
  }, [location])

  return null
}

export default AnalyticsTracker
