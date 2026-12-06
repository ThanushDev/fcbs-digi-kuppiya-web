import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

vi.mock('../services/firestore', () => ({
  getPublicMentors: vi.fn(),
  getPublicEvents: vi.fn(),
  getMentors: vi.fn(),
  getEvents: vi.fn(),
}))

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({ user: null, userData: null, loading: false }),
  AuthProvider: ({ children }) => children,
}))

vi.mock('../contexts/ToastContext', () => ({
  useToast: () => ({ showToast: vi.fn() }),
  ToastProvider: ({ children }) => children,
}))

import Home from '../pages/landing/Home'
import * as firestore from '../services/firestore'

describe('Home (landing)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    firestore.getPublicMentors.mockResolvedValue([
      { id: 'm1', name: 'Mentor One', batch: '22/23', department: 'bms', photo: '', order: 0 },
      { id: 'm2', name: 'Mentor Two', batch: '21/22', department: 'lcs', photo: '', order: 1 },
    ])
    firestore.getPublicEvents.mockResolvedValue([])
  })

  it('renders mentors from mocked publicMentors collection', async () => {
    render(<MemoryRouter><Home /></MemoryRouter>)
    await waitFor(() => expect(screen.getByText('Mentor One')).toBeInTheDocument(), { timeout: 4000 })
    expect(screen.getByText('Mentor Two')).toBeInTheDocument()
  }, 10000)

  it('shows batch and department on each mentor card', async () => {
    render(<MemoryRouter><Home /></MemoryRouter>)
    await waitFor(() => expect(screen.getByText('Mentor Two')).toBeInTheDocument(), { timeout: 4000 })
    expect(screen.getByText('Batch 21/22')).toBeInTheDocument()
    expect(screen.getAllByText('BMS')).toHaveLength(1)
    expect(screen.getAllByText('LCS')).toHaveLength(1)
  }, 10000)

  it('does not throw when the collection is empty', async () => {
    firestore.getPublicMentors.mockResolvedValue([])
    render(<MemoryRouter><Home /></MemoryRouter>)
    await waitFor(() => expect(screen.getByText(/No mentors yet/i)).toBeInTheDocument(), { timeout: 4000 })
  }, 10000)
})
