import { describe, it, expect, vi } from 'vitest'

// Simulate a privacy extension blocking the analytics module request.
vi.mock('../lib/analytics', () => {
  throw new Error('net::ERR_BLOCKED_BY_CLIENT')
})

import { initAnalytics, trackEvent, trackPageView } from '../lib/optionalFeatures'

describe('optionalFeatures with a blocked analytics module', () => {
  it('never throws and returns safe no-op results', async () => {
    await expect(initAnalytics()).resolves.toBe(false)
    await expect(trackPageView('/dashboard', 'Dashboard')).resolves.toBe(false)
    await expect(trackEvent('login', { method: 'password' })).resolves.toBe(false)
  })
})
