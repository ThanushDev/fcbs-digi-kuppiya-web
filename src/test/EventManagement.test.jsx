import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

vi.mock('../services/firestore', () => ({
  getEvents: vi.fn(),
  onEventsLive: vi.fn((cb) => { cb([]); return () => {} }),
}))

vi.mock('../lib/eventsCloudinary', () => ({
  getSignedUpload: vi.fn(),
  getCloudinaryStatus: vi.fn(),
  uploadToCloudinary: vi.fn(),
  deleteCloudinaryImages: vi.fn(),
  cloudinaryUrl: (u) => u,
}))

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({
    userData: { role: 'admin' },
    user: { getIdToken: async () => 'token' },
    loading: false,
  }),
}))

const showToast = vi.fn()
vi.mock('../contexts/ToastContext', () => ({
  useToast: () => ({ showToast }),
}))

import EventManagement from '../pages/admin/EventManagement'
import * as eventsCloudinary from '../lib/eventsCloudinary'

describe('EventManagement', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    eventsCloudinary.getCloudinaryStatus.mockResolvedValue({ configured: true, missing: [] })
  })

  it('renders without throwing and shows the form', async () => {
    render(<MemoryRouter><EventManagement /></MemoryRouter>)
    await waitFor(() => expect(screen.getByText(/Event Management/i)).toBeInTheDocument())
    expect(screen.getByRole('button', { name: /Add Event/i })).toBeInTheDocument()
  })

  it('shows the right banner for 401', async () => {
    const err = new Error('Unauthorized')
    err.status = 401
    eventsCloudinary.getCloudinaryStatus.mockRejectedValue(err)
    render(<MemoryRouter><EventManagement /></MemoryRouter>)
    await waitFor(() => expect(screen.getByText(/Authorization failed/i)).toBeInTheDocument())
  })

  it('shows the right banner for not-configured', async () => {
    eventsCloudinary.getCloudinaryStatus.mockResolvedValue({ configured: false, missing: ['CLOUDINARY_EVENTS_API_KEY'] })
    render(<MemoryRouter><EventManagement /></MemoryRouter>)
    await waitFor(() => expect(screen.getByText(/Cloudinary not configured/i)).toBeInTheDocument())
  })

  it('banner differs for invalid_token vs firebase_admin_not_configured', async () => {
    const err1 = new Error('invalid_token')
    err1.status = 401
    eventsCloudinary.getCloudinaryStatus.mockRejectedValue(err1)
    const { unmount } = render(<MemoryRouter><EventManagement /></MemoryRouter>)
    await waitFor(() => expect(screen.getByText(/Authorization failed/i)).toBeInTheDocument())
    unmount()

    const err2 = new Error('firebase_admin_not_configured')
    err2.status = 500
    eventsCloudinary.getCloudinaryStatus.mockRejectedValue(err2)
    render(<MemoryRouter><EventManagement /></MemoryRouter>)
    await waitFor(() => expect(screen.getByText(/Firebase Admin is not configured/i)).toBeInTheDocument())
  })
})
