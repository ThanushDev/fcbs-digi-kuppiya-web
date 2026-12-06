import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

vi.mock('../services/firestore', () => ({
  getSemesters: vi.fn(),
  getBatchPermission: vi.fn(),
  addComment: vi.fn(),
  getMentorsByDepartment: vi.fn(),
  getTimetableSlots: vi.fn(),
}))

vi.mock('../services/firebase', () => ({ db: {} }))

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(),
  getDocs: vi.fn(),
  query: vi.fn(),
  orderBy: vi.fn(),
}))

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({
    userData: { firstName: 'Test', department: 'bms', batch: '22/23' },
  }),
}))

vi.mock('../contexts/AdsContext', () => ({
  useAds: () => ({
    currentAd: null,
    showAdPopup: false,
    tryShowAd: vi.fn(),
    dismissAd: vi.fn(),
    handleAdClick: vi.fn(),
    loading: false,
  }),
}))

vi.mock('../components/timetable/LiveNowCard', () => ({ default: () => null }))
vi.mock('../components/timetable/WeeklyTimetable', () => ({ default: () => null }))

import { getDocs } from 'firebase/firestore'
import * as firestore from '../services/firestore'
import Dashboard from '../pages/student/Dashboard'

const MENTORS = [
  {
    id: 'm1',
    title: 'Ms',
    firstName: 'Dilini',
    lastName: 'Perera',
    nickname: 'Dili',
    role: 'Lecturer',
    fullName: 'Ms Dilini Perera',
    name: 'Ms Dilini Perera',
    batch: '22/23',
    department: 'bms',
    photoUrl: 'https://example.com/dilini.jpg',
  },
  {
    id: 'm2',
    title: 'Mr',
    firstName: 'Kasun',
    lastName: 'Silva',
    fullName: 'Mr Kasun Silva',
    name: 'Mr Kasun Silva',
    batch: '21/22',
    department: 'bms',
    photoUrl: '',
  },
]

describe('student dashboard mentors', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getDocs.mockResolvedValue({ docs: [] })
    firestore.getSemesters.mockResolvedValue([])
    firestore.getBatchPermission.mockResolvedValue(null)
    firestore.getTimetableSlots.mockResolvedValue([])
    firestore.getMentorsByDepartment.mockResolvedValue(MENTORS)
  })

  it('renders photo, full name, batch, and department for each mentor', async () => {
    render(<MemoryRouter><Dashboard /></MemoryRouter>)

    await waitFor(() => expect(screen.getByText('Ms Dilini Perera')).toBeInTheDocument())
    expect(screen.getByText('Mr Kasun Silva')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Ms Dilini Perera' })).toHaveAttribute(
      'src',
      'https://example.com/dilini.jpg'
    )
    expect(screen.getByText('Batch 22/23')).toBeInTheDocument()
    expect(screen.getByText('Batch 21/22')).toBeInTheDocument()
    expect(screen.getAllByText('BMS')).toHaveLength(2)
  })

  it('renders the nickname and role when present and nothing when absent', async () => {
    render(<MemoryRouter><Dashboard /></MemoryRouter>)

    await waitFor(() => expect(screen.getByText('Ms Dilini Perera')).toBeInTheDocument())
    expect(screen.getByText('Dili')).toBeInTheDocument()
    expect(screen.getByText('Lecturer')).toBeInTheDocument()
    // Kasun has no nickname/role, so no chip or role line is rendered for him.
    expect(screen.queryByText('Kasi')).toBeNull()
  })

  it('renders the Author without a department chip', async () => {
    firestore.getMentorsByDepartment.mockResolvedValue([
      {
        id: 'author',
        title: 'Mr',
        firstName: 'Thanush',
        lastName: 'Nethsika',
        nickname: 'Thanush',
        role: 'Author of FCBS DIGI KUPPIYA',
        fullName: 'Mr Thanush Nethsika',
        name: 'Mr Thanush Nethsika',
        batch: '22/23',
        department: '',
        isAuthor: true,
        photoUrl: '',
      },
    ])
    render(<MemoryRouter><Dashboard /></MemoryRouter>)

    await waitFor(() => expect(screen.getByText('Mr Thanush Nethsika')).toBeInTheDocument())
    expect(screen.getByText('Thanush')).toBeInTheDocument()
    expect(screen.getByText('Author of FCBS DIGI KUPPIYA')).toBeInTheDocument()
    expect(screen.getByText('Batch 22/23')).toBeInTheDocument()
    expect(screen.queryByText('BMS')).toBeNull()
    expect(screen.queryByText('LCS')).toBeNull()
  })

  it('uses an initials avatar when a mentor has no photo', async () => {
    render(<MemoryRouter><Dashboard /></MemoryRouter>)

    await waitFor(() => expect(screen.getByText('Mr Kasun Silva')).toBeInTheDocument())
    expect(screen.queryByRole('img', { name: 'Mr Kasun Silva' })).toBeNull()
    expect(screen.getByText('KS')).toBeInTheDocument()
  })
})
