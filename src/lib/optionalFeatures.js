/*
 * Optional feature loader.
 *
 * Ad blockers and privacy extensions often block dev-server URLs containing
 * "analytics". A static import of such a module can abort the whole React
 * module graph and leave a blank screen. This file has a neutral URL and only
 * loads the analytics module dynamically inside try/catch, so a blocked
 * request simply disables reporting.
 */

let analyticsModulePromise = null

function loadAnalyticsModule() {
  if (!analyticsModulePromise) {
    analyticsModulePromise = import('./analytics.js').catch(() => null)
  }
  return analyticsModulePromise
}

async function callAnalytics(method, args) {
  try {
    const module = await loadAnalyticsModule()
    if (!module || typeof module[method] !== 'function') return false
    return await module[method](...args)
  } catch {
    return false
  }
}

export function initAnalytics() {
  return callAnalytics('initAnalytics', [])
}

export function trackPageView(path, title) {
  return callAnalytics('trackPageView', [path, title])
}

export function trackEvent(name, params = {}) {
  return callAnalytics('trackEvent', [name, params])
}
