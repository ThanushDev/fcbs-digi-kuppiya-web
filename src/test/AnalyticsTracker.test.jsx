import { StrictMode } from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom'

const analyticsMocks = vi.hoisted(() => ({
  trackPageView: vi.fn(),
}))

vi.mock('../lib/optionalFeatures', () => ({
  trackPageView: analyticsMocks.trackPageView,
  trackEvent: vi.fn(),
  initAnalytics: vi.fn(),
}))

import { AnalyticsTracker } from '../components/routing/PageViewReporter'

function Navigator() {
  const navigate = useNavigate()
  const location = useLocation()

  return (
    <div>
      <div data-testid="path">{`${location.pathname}${location.search}`}</div>
      <button onClick={() => navigate('/dashboard')}>dashboard</button>
      <button onClick={() => navigate('/admin')}>admin</button>
      <button onClick={() => navigate('/admin/users')}>admin users</button>
      <button
        onClick={() =>
          navigate('/dashboard/subjects/42?email=student%40example.com&tab=grades')
        }
      >
        sensitive
      </button>
    </div>
  )
}

function renderTracker(initialEntries = ['/']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <AnalyticsTracker />
      <Navigator />
    </MemoryRouter>
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  document.title = ''
})

describe('AnalyticsTracker', () => {
  it('tracks the initial page and each route change exactly once', async () => {
    renderTracker()

    expect(analyticsMocks.trackPageView).toHaveBeenCalledTimes(1)
    expect(analyticsMocks.trackPageView).toHaveBeenNthCalledWith(
      1,
      '/',
      'FCBS Digi Kuppiya'
    )

    fireEvent.click(screen.getByRole('button', { name: 'dashboard' }))
    await waitFor(() => expect(analyticsMocks.trackPageView).toHaveBeenCalledTimes(2))

    fireEvent.click(screen.getByRole('button', { name: 'admin' }))
    await waitFor(() =>
      expect(screen.getByTestId('path')).toHaveTextContent('/admin')
    )

    // Admin navigation must not add a page view.
    expect(analyticsMocks.trackPageView).toHaveBeenCalledTimes(2)

    fireEvent.click(screen.getByRole('button', { name: 'dashboard' }))
    await waitFor(() => expect(analyticsMocks.trackPageView).toHaveBeenCalledTimes(3))
    expect(analyticsMocks.trackPageView).toHaveBeenLastCalledWith(
      '/dashboard',
      'FCBS Digi Kuppiya'
    )
  })

  it('does not track admin routes, including a direct admin load', async () => {
    renderTracker(['/admin/users'])

    expect(analyticsMocks.trackPageView).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'admin' }))
    await waitFor(() =>
      expect(screen.getByTestId('path')).toHaveTextContent('/admin')
    )

    expect(analyticsMocks.trackPageView).not.toHaveBeenCalled()
  })

  it('sanitizes ids and sensitive query parameters', async () => {
    renderTracker()

    fireEvent.click(screen.getByRole('button', { name: 'sensitive' }))

    await waitFor(() =>
      expect(analyticsMocks.trackPageView).toHaveBeenLastCalledWith(
        '/dashboard/subjects/:id?tab=grades',
        'FCBS Digi Kuppiya'
      )
    )
  })

  it('sanitizes the document title', async () => {
    document.title = 'Profile student@example.com'

    renderTracker(['/profile'])

    expect(analyticsMocks.trackPageView).toHaveBeenCalledWith(
      '/profile',
      'Profile [redacted]'
    )
  })

  it('does not double-track the initial route under StrictMode', async () => {
    render(
      <StrictMode>
        <MemoryRouter initialEntries={['/']}>
          <AnalyticsTracker />
          <Navigator />
        </MemoryRouter>
      </StrictMode>
    )

    expect(analyticsMocks.trackPageView).toHaveBeenCalledTimes(1)
  })
})
