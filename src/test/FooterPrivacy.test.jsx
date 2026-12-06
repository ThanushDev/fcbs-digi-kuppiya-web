import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'

// framer-motion drag gestures are not fully supported in jsdom; mock motion as
// plain elements. (Works in a real browser, verified via Playwright.)
vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }) => <div {...props}>{children}</div>,
    button: ({ children, ...props }) => <button {...props}>{children}</button>,
  },
  AnimatePresence: ({ children }) => <>{children}</>,
}))

vi.mock('../contexts/AuthContext', () => {
  let user = null
  let userData = null
  return {
    __setUser: (u, d) => { user = u; userData = d },
    useAuth: () => ({ user, userData, loading: false }),
    AuthProvider: ({ children }) => children,
  }
})
vi.mock('../contexts/ToastContext', () => ({ useToast: () => ({ showToast: vi.fn() }), ToastProvider: ({ children }) => children }))
vi.mock('../services/firestore', () => ({
  getPublicMentors: vi.fn().mockResolvedValue([]),
  getPublicEvents: vi.fn().mockResolvedValue([]),
}))
vi.mock('../components/landing/EventModal.jsx', () => ({ EventModal: () => null }))
import { __setUser } from '../contexts/AuthContext'
import { ContactFooter } from '../components/landing/ContactFooter'
import PublicPrivacy from '../pages/public/Privacy'
import PrivacyPolicy from '../pages/student/PrivacyPolicy'
import { sections } from '../content/privacy'

describe('ContactFooter', () => {
  beforeEach(() => {
    vi.useRealTimers()
  })

  it('has no removed campus/terms links', () => {
    const { container } = render(<MemoryRouter><ContactFooter /></MemoryRouter>)
    const text = container.textContent
    expect(text).not.toContain('Campus links')
    expect(text).not.toContain('Faculty LMS')
    expect(text).not.toContain('Exam Timetables')
    expect(text).not.toContain('Library Portal')
    expect(text).not.toContain('Student Welfare Unit')
    expect(text).not.toContain('Terms')
    expect(text).not.toContain('Student code')
  })

  it('shows the Privacy link pointing to /privacy in the same tab', () => {
    render(<MemoryRouter initialEntries={['/']}><ContactFooter /></MemoryRouter>)
    const link = screen.getByRole('link', { name: /Privacy/i })
    expect(link).toBeInTheDocument()
    expect(link.getAttribute('href')).toBe('/privacy')
    expect(link.getAttribute('target')).not.toBe('_blank')
  })

  it('shows a dynamic copyright year (2026)', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-06-15T00:00:00Z').getTime())
    render(<MemoryRouter><ContactFooter /></MemoryRouter>)
    expect(screen.getByText(/© 2026 FCBS Digi Kuppiya/)).toBeInTheDocument()
  })

  it('shows a dynamic copyright year (2027)', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2027-03-01T00:00:00Z').getTime())
    render(<MemoryRouter><ContactFooter /></MemoryRouter>)
    expect(screen.getByText(/© 2027 FCBS Digi Kuppiya/)).toBeInTheDocument()
    vi.useRealTimers()
  })
})

describe('/privacy public route', () => {
  beforeEach(() => {
    __setUser(null, null)
  })

  it('renders for a logged-out user without redirecting to login', async () => {
    render(
      <MemoryRouter initialEntries={['/privacy']}>
        <Routes>
          <Route path="/privacy" element={<PublicPrivacy />} />
        </Routes>
      </MemoryRouter>
    )
    await new Promise((r) => setTimeout(r, 50))
    expect(screen.queryByText(/redirect to login/i)).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Privacy Policy/i })).toBeInTheDocument()
    expect(screen.getByText(/Information We Collect/i)).toBeInTheDocument()
    expect(screen.getByText(/Sri Lanka PDPA Compliance Statement/i)).toBeInTheDocument()
  })

  it('renders for a logged-in user without redirecting', async () => {
    __setUser({ role: 'student' }, { role: 'student', firstName: 'Ada' })
    render(
      <MemoryRouter initialEntries={['/privacy']}>
        <Routes>
          <Route path="/privacy" element={<PublicPrivacy />} />
        </Routes>
      </MemoryRouter>
    )
    await new Promise((r) => setTimeout(r, 50))
    expect(screen.getByRole('heading', { name: /Privacy Policy/i })).toBeInTheDocument()
    expect(screen.getByText(/Information We Collect/i)).toBeInTheDocument()
  })

  it('footer Privacy link points to /privacy', async () => {
    render(
      <MemoryRouter initialEntries={['/privacy']}>
        <Routes>
          <Route path="/privacy" element={<PublicPrivacy />} />
        </Routes>
      </MemoryRouter>
    )
    await new Promise((r) => setTimeout(r, 50))
    const link = screen.getByRole('link', { name: /Privacy/i })
    expect(link.getAttribute('href')).toBe('/privacy')
  })
})

describe('Existing account PrivacyPolicy uses shared content', () => {
  it('renders the same shared sections content', () => {
    render(<MemoryRouter><PrivacyPolicy /></MemoryRouter>)
    expect(screen.getByText(/Information We Collect/i)).toBeInTheDocument()
    expect(screen.getAllByText(/Face Verification/i).length).toBeGreaterThan(0)
    expect(screen.getByText(/No Third-Party Sharing or Sale/i)).toBeInTheDocument()
    expect(sections.some((s) => s.title === 'Information We Collect')).toBe(true)
  })
})
