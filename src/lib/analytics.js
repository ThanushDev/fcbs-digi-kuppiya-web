import { app, firebaseConfig } from '../services/firebase'
import { sanitizeParams, sanitizePath, sanitizeTitle } from './routePrivacy'

export { sanitizePath, sanitizeTitle } from './routePrivacy'

/*
 * Safe, lazy GA4 (Firebase Analytics) wrapper.
 *
 * - No `firebase/analytics` import at module scope: the SDK is loaded with a
 *   dynamic import after the page is idle, so it becomes its own chunk.
 * - Every public function is a no-op when analytics is unavailable, blocked or
 *   misconfigured; nothing here is allowed to throw into the app.
 * - The shared promise keeps initialization to exactly one attempt (React
 *   StrictMode double-invokes effects, which is fine).
 *
 * This module itself is only imported dynamically (through optionalFeatures)
 * so a client extension blocking URLs containing "analytics" cannot stop the
 * React tree from rendering.
 */

let analyticsPromise = null
let scheduledInitPromise = null
let analyticsSdk = null

function clean(value) {
  return String(value ?? '')
    .trim()
    .replace(/^['"]+|['"]+$/g, '')
    .trim()
}

function getMeasurementId() {
  // Use an explicitly empty config value to disable analytics; only fall back
  // to the raw env var when the config object does not expose the key at all.
  return clean(firebaseConfig?.measurementId ?? import.meta.env.VITE_FIREBASE_MEASUREMENT_ID)
}

function analyticsInDevEnabled() {
  return clean(import.meta.env.VITE_ANALYTICS_IN_DEV).toLowerCase() === 'true'
}

function isLocalHostname() {
  if (typeof window === 'undefined') return false
  const host = String(window.location?.hostname || '').toLowerCase()
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '[::1]' ||
    host.endsWith('.localhost')
  )
}

function isDevelopmentRuntime() {
  return Boolean(import.meta.env.DEV) || isLocalHostname()
}

function debugModeRequested() {
  if (typeof window === 'undefined') return false
  try {
    const value = new URLSearchParams(window.location.search).get('debug_mode')
    return value === '1' || value === 'true'
  } catch {
    return false
  }
}

function devInfo(message) {
  if (!isDevelopmentRuntime()) return
  try {
    console.info(`[analytics] ${message}`)
  } catch {
    // console may be unavailable or locked down.
  }
}

function whenIdle(callback) {
  if (typeof window === 'undefined') {
    callback()
    return () => {}
  }

  if (typeof window.requestIdleCallback === 'function') {
    const handle = window.requestIdleCallback(callback, { timeout: 3000 })
    return () => {
      try {
        window.cancelIdleCallback?.(handle)
      } catch {
        // Ignore page-lifetime cleanup failures.
      }
    }
  }

  if (document?.readyState === 'complete') {
    const handle = window.setTimeout(callback, 0)
    return () => window.clearTimeout(handle)
  }

  const onLoad = () => callback()
  window.addEventListener('load', onLoad, { once: true })
  return () => window.removeEventListener('load', onLoad)
}

async function initializeAnalyticsInstance() {
  if (typeof window === 'undefined') return false

  const measurementId = getMeasurementId()
  if (!measurementId) {
    devInfo('disabled - VITE_FIREBASE_MEASUREMENT_ID is not configured.')
    return false
  }

  if (isDevelopmentRuntime() && !analyticsInDevEnabled()) {
    devInfo(
      'disabled on localhost/development - set VITE_ANALYTICS_IN_DEV=true to send test data.'
    )
    return false
  }

  try {
    const sdk = await import('firebase/analytics')
    analyticsSdk = sdk

    let supported = false
    try {
      supported = await sdk.isSupported()
    } catch {
      supported = false
    }

    if (!supported) {
      devInfo('disabled - this browser does not support Firebase Analytics.')
      return false
    }

    const config = { send_page_view: false }
    if (debugModeRequested()) config.debug_mode = true

    let instance = null
    try {
      if (typeof sdk.initializeAnalytics === 'function') {
        instance = sdk.initializeAnalytics(app, { config })
      }
    } catch {
      instance = null
    }

    // Fall back to getAnalytics on SDK builds without initializeAnalytics, or
    // if configuring it failed. Both may throw when blocked by a client.
    if (!instance) instance = sdk.getAnalytics(app)

    try {
      sdk.setAnalyticsCollectionEnabled?.(instance, true)
    } catch {
      // Collection defaults to enabled; never break the app for this.
    }

    devInfo(`enabled${debugModeRequested() ? ' (debug mode)' : ''}.`)
    return instance
  } catch (error) {
    const detail = error?.message ? `: ${error.message}` : ''
    devInfo(`disabled - analytics could not be initialized${detail}`)
    return false
  }
}

/**
 * Initialize analytics once. Safe to call repeatedly; returns the shared
 * promise that resolves to the analytics instance or `false`.
 */
export function initAnalytics() {
  if (!analyticsPromise) {
    analyticsPromise = initializeAnalyticsInstance().catch(() => false)
  }
  return analyticsPromise
}

/**
 * Start lazy initialization after the page is idle. Calling this first means
 * the Firebase Analytics SDK chunk is never part of the initial paint.
 */
export function scheduleAnalyticsInit() {
  if (analyticsPromise) return analyticsPromise
  if (scheduledInitPromise) return scheduledInitPromise

  scheduledInitPromise = new Promise((resolve) => {
    whenIdle(() => {
      initAnalytics().then(resolve, () => resolve(false))
    })
  })

  return scheduledInitPromise
}

async function ensureAnalytics() {
  if (analyticsPromise) return analyticsPromise
  return scheduleAnalyticsInit()
}

/**
 * Send an SPA page_view. The AnalyticsTracker calls this for each route
 * change; automatic page views are disabled during initialization so the
 * first route is not counted twice.
 */
export async function trackPageView(path, title) {
  const instance = await ensureAnalytics()
  if (!instance || !analyticsSdk) return false

  try {
    analyticsSdk.logEvent(instance, 'page_view', {
      page_path: sanitizePath(path),
      page_title: sanitizeTitle(
        title || (typeof document !== 'undefined' ? document.title : '') || 'FCBS Digi Kuppiya'
      ),
    })
    return true
  } catch {
    return false
  }
}

/** Send a small GA4 event. No-ops when analytics is unavailable. */
export async function trackEvent(name, params = {}) {
  const eventName = clean(name)
  if (!eventName || !/^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(eventName)) return false

  const instance = await ensureAnalytics()
  if (!instance || !analyticsSdk) return false

  try {
    analyticsSdk.logEvent(instance, eventName, sanitizeParams(params))
    return true
  } catch {
    return false
  }
}

export default {
  initAnalytics,
  scheduleAnalyticsInit,
  trackPageView,
  trackEvent,
}
