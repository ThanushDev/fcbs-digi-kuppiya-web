import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'

const authState = vi.hoisted(() => ({
  current: { user: null, userData: null, loading: false, isAdmin: false },
}))

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => authState.current,
  AuthProvider: ({ children }) => children,
}))

vi.mock('../contexts/ToastContext', () => ({
  useToast: () => ({ showToast: vi.fn() }),
  ToastProvider: ({ children }) => children,
}))

vi.mock('../services/auth', () => ({
  loginUser: vi.fn(),
  resetPassword: vi.fn(),
  registerUser: vi.fn(),
}))

vi.mock('../hooks/useFaceVerification', () => ({
  default: () => ({
    status: 'idle',
    progress: 0,
    result: null,
    analyze: vi.fn(),
    reset: vi.fn(),
  }),
}))

vi.mock('../services/firebase', () => ({ db: {}, auth: {} }))

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(),
  getDocs: vi.fn().mockResolvedValue({ docs: [] }),
  query: vi.fn(),
  where: vi.fn(),
}))

vi.mock('../services/heroSlogans', () => ({
  getHeroSlogansOnce: vi.fn().mockResolvedValue(null),
}))

import Login from '../pages/auth/Login'
import Register from '../pages/auth/Register'
import { Hero } from '../components/landing/Hero'
import { Navbar } from '../components/landing/Navbar'

function AuthPageHarness({ page, initialEntries }) {
  return (
    <MemoryRouter initialEntries={initialEntries}>
      <Routes>
        <Route path="/login" element={page} />
        <Route path="/register" element={page} />
        <Route path="/" element={<div>Landing page</div>} />
      </Routes>
    </MemoryRouter>
  )
}

function LandingHarness({ children }) {
  return (
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={children} />
        <Route path="/login" element={<div>Login route</div>} />
      </Routes>
    </MemoryRouter>
  )
}

function renderHero() {
  return render(
    <LandingHarness>
      <Hero onAuth={vi.fn()} />
    </LandingHarness>
  )
}

function renderNavbar() {
  return render(
    <LandingHarness>
      <Navbar onAuth={vi.fn()} />
    </LandingHarness>
  )
}

function expectMatchingPair() {
  const createButtons = screen.getAllByRole('button', { name: 'Create Account' })
  const loginLinks = screen.getAllByRole('link', { name: 'Already have an account?' })

  expect(createButtons.length).toBeGreaterThan(0)
  expect(loginLinks).toHaveLength(createButtons.length)
  loginLinks.forEach((link, index) => {
    expect(link).toHaveAttribute('href', '/login')
    expect(link.className).toBe(createButtons[index].className)
  })
}

beforeEach(() => {
  authState.current = { user: null, userData: null, loading: false, isAdmin: false }
})

describe('Home link on auth pages', () => {
  it('Login page renders an in-card "Home" link pointing to "/"', () => {
    render(<AuthPageHarness page={<Login />} initialEntries={['/login']} />)

    const link = screen.getByRole('link', { name: 'Back to Home' })
    expect(link).toHaveAttribute('href', '/')
    expect(link).toHaveTextContent('Home')
    expect(link).not.toHaveTextContent('Back to Home')
    expect(link.closest('.bg-white\\/80')).not.toBeNull()
  })

  it('Register page renders an in-card "Home" link pointing to "/"', () => {
    render(<AuthPageHarness page={<Register />} initialEntries={['/register']} />)

    const link = screen.getByRole('link', { name: 'Back to Home' })
    expect(link).toHaveAttribute('href', '/')
    expect(link).toHaveTextContent('Home')
    expect(link).not.toHaveTextContent('Back to Home')
    expect(link.closest('.bg-white\\/80')).not.toBeNull()
  })

  it('navigates from Login to the landing page', () => {
    render(<AuthPageHarness page={<Login />} initialEntries={['/login']} />)

    fireEvent.click(screen.getByRole('link', { name: 'Back to Home' }))

    expect(screen.getByText('Landing page')).toBeInTheDocument()
  })

  it('navigates from Register to the landing page', () => {
    render(<AuthPageHarness page={<Register />} initialEntries={['/register']} />)

    fireEvent.click(screen.getByRole('link', { name: 'Back to Home' }))

    expect(screen.getByText('Landing page')).toBeInTheDocument()
  })
})

describe('Landing "Create Account" / "Already have an account?" pair', () => {
  it('renders the matching pair in the hero and keeps Explore Tools', () => {
    renderHero()

    expectMatchingPair()
    expect(screen.getByRole('button', { name: 'Explore Tools' })).toBeInTheDocument()
  })

  it('navigates to the login route from the hero pair', () => {
    renderHero()

    fireEvent.click(screen.getByRole('link', { name: 'Already have an account?' }))

    expect(screen.getByText('Login route')).toBeInTheDocument()
  })

  it('pairs the desktop navbar Create Account button', () => {
    renderNavbar()

    expectMatchingPair()
  })

  it('pairs the mobile navbar Create Account button', () => {
    renderNavbar()

    // Both desktop and mobile toggles call the same handler.
    fireEvent.click(screen.getAllByRole('button', { name: 'Toggle menu' })[0])

    // Desktop pair + mobile pair.
    expect(screen.getAllByRole('button', { name: 'Create Account' })).toHaveLength(2)
    expectMatchingPair()
  })

  it('keeps the pair visible while auth is loading (no flicker)', () => {
    authState.current = { user: null, userData: null, loading: true, isAdmin: false }
    renderHero()

    expectMatchingPair()
  })

  it('hides the pair for logged-in users', () => {
    authState.current = {
      user: { uid: 'u1' },
      userData: { role: 'student' },
      loading: false,
      isAdmin: false,
    }
    renderHero()

    expect(screen.queryByRole('button', { name: 'Create Account' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Already have an account?' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Explore Tools' })).toBeInTheDocument()
  })
})
