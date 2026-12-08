import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const firebaseAnalytics = vi.hoisted(() => ({
  getAnalytics: vi.fn(),
  initializeAnalytics: vi.fn(),
  isSupported: vi.fn(),
  logEvent: vi.fn(),
  setAnalyticsCollectionEnabled: vi.fn(),
  setUserId: vi.fn(),
}))

vi.mock('firebase/analytics', () => firebaseAnalytics)

const firebaseState = vi.hoisted(() => ({
  app: { name: '[DEFAULT]' },
  firebaseConfig: { measurementId: 'G-TEST123' },
}))

vi.mock('../services/firebase', () => firebaseState)

async function loadAnalytics() {
  vi.resetModules()
  return import('../lib/analytics')
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.unstubAllEnvs()
  vi.stubEnv('VITE_ANALYTICS_IN_DEV', 'true')

  firebaseState.firebaseConfig.measurementId = ' G-TEST123 '
  firebaseAnalytics.isSupported.mockResolvedValue(true)
  firebaseAnalytics.initializeAnalytics.mockReturnValue({ id: 'analytics' })
  firebaseAnalytics.getAnalytics.mockReturnValue({ id: 'analytics-fallback' })
  firebaseAnalytics.logEvent.mockImplementation(() => {})
  firebaseAnalytics.setAnalyticsCollectionEnabled.mockImplementation(() => {})

  vi.spyOn(console, 'info').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

describe('analytics initialization', () => {
  it('does not initialize when the measurement id is empty', async () => {
    firebaseState.firebaseConfig.measurementId = '   '

    const { initAnalytics } = await loadAnalytics()

    await expect(initAnalytics()).resolves.toBe(false)
    expect(firebaseAnalytics.isSupported).not.toHaveBeenCalled()
    expect(firebaseAnalytics.initializeAnalytics).not.toHaveBeenCalled()
    expect(firebaseAnalytics.getAnalytics).not.toHaveBeenCalled()
  })

  it('does not initialize when the browser is unsupported', async () => {
    firebaseAnalytics.isSupported.mockResolvedValue(false)

    const { initAnalytics } = await loadAnalytics()

    await expect(initAnalytics()).resolves.toBe(false)
    expect(firebaseAnalytics.initializeAnalytics).not.toHaveBeenCalled()
    expect(firebaseAnalytics.getAnalytics).not.toHaveBeenCalled()
  })

  it('does not crash when getAnalytics throws', async () => {
    firebaseAnalytics.initializeAnalytics.mockReturnValueOnce(null)
    firebaseAnalytics.getAnalytics.mockImplementationOnce(() => {
      throw new Error('ERR_BLOCKED_BY_CLIENT')
    })

    const { initAnalytics } = await loadAnalytics()

    await expect(initAnalytics()).resolves.toBe(false)
  })

  it('initializes only once and shares the same promise', async () => {
    const { initAnalytics } = await loadAnalytics()

    const first = initAnalytics()
    const second = initAnalytics()

    expect(first).toBe(second)
    await expect(first).resolves.toEqual({ id: 'analytics' })
    expect(firebaseAnalytics.initializeAnalytics).toHaveBeenCalledTimes(1)
    expect(firebaseAnalytics.initializeAnalytics).toHaveBeenCalledWith(
      firebaseState.app,
      { config: { send_page_view: false } }
    )
  })

  it('does not initialize in development unless VITE_ANALYTICS_IN_DEV is true', async () => {
    vi.stubEnv('VITE_ANALYTICS_IN_DEV', 'false')

    const { initAnalytics } = await loadAnalytics()

    await expect(initAnalytics()).resolves.toBe(false)
    expect(firebaseAnalytics.isSupported).not.toHaveBeenCalled()
  })

  it('initializes in development when VITE_ANALYTICS_IN_DEV is true', async () => {
    vi.stubEnv('VITE_ANALYTICS_IN_DEV', 'true')

    const { initAnalytics } = await loadAnalytics()

    await expect(initAnalytics()).resolves.toEqual({ id: 'analytics' })
    expect(firebaseAnalytics.isSupported).toHaveBeenCalledTimes(1)
  })

  it('supports the debug_mode URL flag', async () => {
    const previous = window.location.search
    window.history.replaceState({}, '', '/?debug_mode=1')

    try {
      const { initAnalytics } = await loadAnalytics()
      await initAnalytics()

      expect(firebaseAnalytics.initializeAnalytics).toHaveBeenCalledWith(
        firebaseState.app,
        { config: { send_page_view: false, debug_mode: true } }
      )
    } finally {
      window.history.replaceState({}, '', `/${previous}`)
    }
  })
})

describe('tracking when disabled', () => {
  it('makes trackPageView and trackEvent no-ops', async () => {
    firebaseState.firebaseConfig.measurementId = ''

    const { initAnalytics, trackPageView, trackEvent } = await loadAnalytics()
    await initAnalytics()

    await expect(trackPageView('/dashboard', 'Dashboard')).resolves.toBe(false)
    await expect(trackEvent('login', { method: 'password' })).resolves.toBe(false)
    expect(firebaseAnalytics.logEvent).not.toHaveBeenCalled()
  })
})

describe('tracking when enabled', () => {
  it('sends a sanitized page_view', async () => {
    const { initAnalytics, trackPageView } = await loadAnalytics()
    const instance = await initAnalytics()

    await expect(
      trackPageView(
        '/dashboard/subjects/42?email=student%40example.com&tab=grades',
        'Student student@example.com'
      )
    ).resolves.toBe(true)

    expect(firebaseAnalytics.logEvent).toHaveBeenCalledWith(instance, 'page_view', {
      page_path: '/dashboard/subjects/:id?tab=grades',
      page_title: 'Student [redacted]',
    })
  })

  it('drops sensitive event parameters but keeps safe method/id values', async () => {
    const { initAnalytics, trackEvent } = await loadAnalytics()
    const instance = await initAnalytics()

    await trackEvent('login', {
      method: 'password',
      email: 'student@example.com',
      user_name: 'Student Name',
    })
    await trackEvent('view_event_album', { event_id: 'abcdefghij1234567890' })

    expect(firebaseAnalytics.logEvent).toHaveBeenNthCalledWith(1, instance, 'login', {
      method: 'password',
    })
    expect(firebaseAnalytics.logEvent).toHaveBeenNthCalledWith(
      2,
      instance,
      'view_event_album',
      { event_id: 'abcdefghij1234567890' }
    )
  })

  it('does not send invalid GA4 event names', async () => {
    const { initAnalytics, trackEvent } = await loadAnalytics()
    await initAnalytics()

    await expect(trackEvent('bad event name')).resolves.toBe(false)
    expect(firebaseAnalytics.logEvent).not.toHaveBeenCalled()
  })
})
