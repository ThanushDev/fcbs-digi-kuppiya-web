import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

vi.mock('../services/firestore', () => ({
  getMentors: vi.fn(),
  addMentor: vi.fn(),
  updateMentor: vi.fn(),
  deleteMentor: vi.fn(),
  markMentorAsAuthor: vi.fn(),
  addPublicMentor: vi.fn(),
  updatePublicMentor: vi.fn(),
  deletePublicMentor: vi.fn(),
  getPublicMentors: vi.fn(),
  sanitizeMentor: (m, i) => ({
    name: [m.title, m.firstName, m.lastName].filter(Boolean).join(' '),
    nickname: m.nickname || '',
    role: m.role || '',
    batch: m.batch || '',
    department: m.isAuthor ? '' : (m.department || ''),
    photo: m.photoUrl || '',
    isAuthor: Boolean(m.isAuthor),
    order: i,
  }),
}))

vi.mock('../services/auth', () => ({
  uploadImageToCloudinaryAsset: vi.fn(),
}))

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({ userData: { role: 'super_admin' } }),
}))

vi.mock('../contexts/ToastContext', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}))

import MentorManager from '../pages/admin/MentorManager'
import * as firestore from '../services/firestore'
import { uploadImageToCloudinaryAsset } from '../services/auth'

const CANONICAL = {
  id: 'm1',
  title: 'Ms',
  firstName: 'Dilini',
  lastName: 'Perera',
  nickname: 'Dili',
  role: 'Lecturer',
  batch: '22/23',
  department: 'bms',
  photoUrl: 'https://example.com/dilini.jpg',
  isAuthor: false,
}

const AUTHOR = {
  id: 'author',
  title: 'Mr',
  firstName: 'Thanush',
  lastName: 'Nethsika',
  nickname: 'Thanush',
  role: 'Author of FCBS DIGI KUPPIYA',
  batch: '22/23',
  department: '',
  photoUrl: 'https://example.com/author.jpg',
  isAuthor: true,
  isAuthorLocked: true,
}

function renderPage() {
  return render(<MemoryRouter><MentorManager /></MemoryRouter>)
}

function fillForm({
  title = 'Ms',
  firstName = 'Kasun',
  lastName = 'Perera',
  nickname = '',
  batch = '22/23',
  department = 'bms',
  role = '',
} = {}) {
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: title } })
  fireEvent.change(screen.getByLabelText('First Name'), { target: { value: firstName } })
  fireEvent.change(screen.getByLabelText('Last Name'), { target: { value: lastName } })
  fireEvent.change(screen.getByLabelText('Nickname'), { target: { value: nickname } })
  fireEvent.change(screen.getByLabelText('Batch'), { target: { value: batch } })
  if (department !== null) {
    const departmentField = screen.queryByLabelText('Department')
    if (departmentField) {
      fireEvent.change(departmentField, { target: { value: department } })
    }
  }
  if (role) fireEvent.change(screen.getByLabelText('Role / Tagline'), { target: { value: role } })
}

async function uploadPhoto() {
  fireEvent.click(screen.getByRole('button', { name: /Verify Face First/i }))
  fireEvent.change(screen.getByLabelText('Profile Image *'), {
    target: { files: [new File(['photo'], 'photo.png', { type: 'image/png' })] },
  })
  await waitFor(() =>
    expect(uploadImageToCloudinaryAsset).toHaveBeenCalledWith(expect.any(File))
  )
  expect(await screen.findByAltText('Preview')).toBeInTheDocument()
}

async function replacePhoto() {
  fireEvent.change(screen.getByLabelText('Profile Image *'), {
    target: { files: [new File(['photo'], 'new-photo.png', { type: 'image/png' })] },
  })
  await waitFor(() =>
    expect(uploadImageToCloudinaryAsset).toHaveBeenCalledWith(expect.any(File))
  )
  expect(await screen.findByAltText('Preview')).toBeInTheDocument()
}

describe('MentorManager', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    firestore.getMentors.mockResolvedValue([CANONICAL])
    firestore.getPublicMentors.mockResolvedValue([
      {
        id: 'm1',
        name: 'Ms Dilini Perera',
        nickname: 'Dili',
        role: 'Lecturer',
        batch: '22/23',
        department: 'bms',
        photo: CANONICAL.photoUrl,
        isAuthor: false,
        order: 0,
      },
    ])
    firestore.addMentor.mockResolvedValue({ id: 'new-mentor' })
    firestore.updateMentor.mockResolvedValue({})
    firestore.deleteMentor.mockResolvedValue({})
    firestore.markMentorAsAuthor.mockResolvedValue({ updated: true })
    firestore.addPublicMentor.mockResolvedValue({})
    firestore.updatePublicMentor.mockResolvedValue({})
    firestore.deletePublicMentor.mockResolvedValue({})
    uploadImageToCloudinaryAsset.mockResolvedValue({
      url: 'https://example.com/uploaded.jpg',
      publicId: 'mentors/uploaded',
    })
  })

  it('renders the Nickname and Role fields but no Bio/Quote/Achievements fields', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText(/All Mentors/)).toBeInTheDocument())

    expect(screen.getByLabelText('Title')).toBeInTheDocument()
    expect(screen.getByLabelText('First Name')).toBeInTheDocument()
    expect(screen.getByLabelText('Last Name')).toBeInTheDocument()
    expect(screen.getByLabelText('Nickname')).toBeInTheDocument()
    expect(screen.getByLabelText('Batch')).toBeInTheDocument()
    expect(screen.getByLabelText('Department')).toBeInTheDocument()
    expect(screen.getByLabelText('Role / Tagline')).toBeInTheDocument()
    expect(screen.getByLabelText('Profile Image *')).toBeInTheDocument()

    expect(screen.queryByLabelText(/bio/i)).toBeNull()
    expect(screen.queryByLabelText(/about/i)).toBeNull()
    expect(screen.queryByLabelText(/quote/i)).toBeNull()
    expect(screen.queryByLabelText(/achievements/i)).toBeNull()
  })

  it('renders the list with full name, nickname, role, batch, and department', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('Ms Dilini Perera')).toBeInTheDocument())
    expect(screen.getByText('Dili')).toBeInTheDocument()
    expect(screen.getByText('Lecturer')).toBeInTheDocument()
    expect(screen.getByText('Batch 22/23')).toBeInTheDocument()
    // One option in the Department select plus the list chip.
    expect(screen.getAllByText('BMS')).toHaveLength(2)
  })

  it('renders legacy documents that only have a single name', async () => {
    firestore.getMentors.mockResolvedValue([
      { id: 'legacy', name: 'Mr. Kasun Perera', batch: '21/22', department: 'lcs' },
    ])
    renderPage()
    await waitFor(() => expect(screen.getByText('Mr. Kasun Perera')).toBeInTheDocument())
    expect(screen.getByText('Batch 21/22')).toBeInTheDocument()
    // One option in the Department select plus the list chip.
    expect(screen.getAllByText('LCS')).toHaveLength(2)
  })

  it('does not render a nickname chip or department chip when they are absent', async () => {
    firestore.getMentors.mockResolvedValue([
      {
        id: 'author',
        title: 'Mr',
        firstName: 'Thanush',
        lastName: 'Nethsika',
        role: 'Author of FCBS DIGI KUPPIYA',
        batch: '22/23',
        department: '',
        photoUrl: '',
      },
    ])
    renderPage()
    await waitFor(() => expect(screen.getByText('Mr Thanush Nethsika')).toBeInTheDocument())
    const details = screen.getByText('Mr Thanush Nethsika').closest('.min-w-0')
    expect(within(details).queryByText('Dili')).toBeNull()
    expect(within(details).queryByText('BMS')).toBeNull()
    expect(within(details).queryByText('LCS')).toBeNull()
    expect(within(details).getByText('Batch 22/23')).toBeInTheDocument()
    expect(within(details).getByText('Author of FCBS DIGI KUPPIYA')).toBeInTheDocument()
  })

  it('shows validation messages when required fields are missing', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText(/All Mentors/)).toBeInTheDocument())

    fireEvent.click(screen.getByRole('button', { name: /Add Mentor/i }))

    expect(await screen.findByText('First name is required')).toBeInTheDocument()
    expect(screen.getByText('Last name is required')).toBeInTheDocument()
    expect(screen.getByText('Select a batch')).toBeInTheDocument()
    expect(screen.getByText('Select a department')).toBeInTheDocument()
    expect(screen.getByText('Upload a profile photo')).toBeInTheDocument()
    expect(firestore.addMentor).not.toHaveBeenCalled()
  })

  it('saves the canonical payload including nickname and role', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText(/All Mentors/)).toBeInTheDocument())

    fillForm({ title: 'Mr', firstName: '  Kasun  ', lastName: '  Perera  ', nickname: ' Kasi ', role: 'Lecturer' })
    await uploadPhoto()

    fireEvent.click(screen.getByRole('button', { name: /Add Mentor/i }))

    await waitFor(() =>
      expect(firestore.addMentor).toHaveBeenCalledWith({
        title: 'Mr',
        firstName: 'Kasun',
        lastName: 'Perera',
        nickname: 'Kasi',
        role: 'Lecturer',
        batch: '22/23',
        department: 'bms',
        photoUrl: 'https://example.com/uploaded.jpg',
        photoPublicId: 'mentors/uploaded',
      })
    )
    const payload = firestore.addMentor.mock.calls[0][0]
    for (const key of ['bio', 'about', 'description', 'quote', 'achievements', 'name']) {
      expect(payload).not.toHaveProperty(key)
    }
  })

  it('blocks creating a second Author from the form', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText(/All Mentors/)).toBeInTheDocument())

    fillForm({
      title: 'Mr',
      firstName: 'Thanush',
      lastName: 'Nethsika',
      nickname: 'Thanush',
      role: 'Author of FCBS DIGI KUPPIYA',
    })
    await uploadPhoto()

    expect(screen.getByText('An Author already exists. Only the existing Author can use an Author role.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Add Mentor/i }))

    expect(await screen.findByText('An Author already exists. Only the existing Author can use an Author role.')).toBeInTheDocument()
    expect(firestore.addMentor).not.toHaveBeenCalled()
  })

  it('disables every Author detail field and leaves the photo control enabled', async () => {
    firestore.getMentors.mockResolvedValue([AUTHOR])
    renderPage()
    await waitFor(() => expect(screen.getByText('Mr Thanush Nethsika')).toBeInTheDocument())

    fireEvent.click(screen.getByTitle('Edit'))

    expect(screen.getByText('Author details are locked. Only the photo can be changed.')).toBeInTheDocument()
    expect(screen.getByLabelText('Title')).toBeDisabled()
    expect(screen.getByLabelText('First Name')).toBeDisabled()
    expect(screen.getByLabelText('Last Name')).toBeDisabled()
    expect(screen.getByLabelText('Nickname')).toBeDisabled()
    expect(screen.getByLabelText('Batch')).toBeDisabled()
    expect(screen.getByLabelText('Role / Tagline')).toBeDisabled()
    expect(screen.queryByLabelText('Department')).toBeNull()
    expect(screen.getByLabelText('Profile Image *')).not.toBeDisabled()
  })

  it('saves only photo fields when editing the Author', async () => {
    firestore.getMentors.mockResolvedValue([AUTHOR])
    renderPage()
    await waitFor(() => expect(screen.getByText('Mr Thanush Nethsika')).toBeInTheDocument())

    fireEvent.click(screen.getByTitle('Edit'))
    await replacePhoto()
    fireEvent.click(screen.getByRole('button', { name: /Update Photo/i }))

    await waitFor(() =>
      expect(firestore.updateMentor).toHaveBeenCalledWith(AUTHOR.id, {
        photoUrl: 'https://example.com/uploaded.jpg',
        photoPublicId: 'mentors/uploaded',
      })
    )
    const payload = firestore.updateMentor.mock.calls[0][1]
    for (const key of ['title', 'firstName', 'lastName', 'nickname', 'batch', 'department', 'role', 'isAuthor']) {
      expect(payload).not.toHaveProperty(key)
    }
  })

  it('disables delete for the Author', async () => {
    firestore.getMentors.mockResolvedValue([AUTHOR])
    renderPage()
    await waitFor(() => expect(screen.getByText('Mr Thanush Nethsika')).toBeInTheDocument())

    const deleteButton = screen.getByLabelText('Delete (The Author cannot be deleted)')
    expect(deleteButton).toBeDisabled()
    expect(deleteButton).toHaveAttribute('title', 'The Author cannot be deleted')
    expect(firestore.deleteMentor).not.toHaveBeenCalled()
  })

  it('offers the one-time lock action for a legacy Author without isAuthor', async () => {
    firestore.getMentors.mockResolvedValue([
      { ...AUTHOR, isAuthor: false, isAuthorLocked: false },
    ])
    renderPage()
    await waitFor(() => expect(screen.getByText('Mr Thanush Nethsika')).toBeInTheDocument())

    fireEvent.click(screen.getByRole('button', { name: /Lock Author/i }))
    await waitFor(() => expect(firestore.markMentorAsAuthor).toHaveBeenCalledWith(AUTHOR.id))
  })

  it('updates the Author photo in the list and in the public projection', async () => {
    firestore.getMentors.mockResolvedValue([AUTHOR])
    firestore.getPublicMentors.mockResolvedValue([
      {
        id: AUTHOR.id,
        name: 'Mr Thanush Nethsika',
        nickname: 'Thanush',
        role: AUTHOR.role,
        batch: AUTHOR.batch,
        department: '',
        photo: AUTHOR.photoUrl,
        isAuthor: true,
        order: 0,
      },
    ])
    firestore.updateMentor.mockImplementation(async (id, payload) => {
      firestore.getMentors.mockResolvedValue([{ ...AUTHOR, ...payload }])
    })

    renderPage()
    await waitFor(() => expect(screen.getByText('Mr Thanush Nethsika')).toBeInTheDocument())

    fireEvent.click(screen.getByTitle('Edit'))
    await replacePhoto()
    fireEvent.click(screen.getByRole('button', { name: /Update Photo/i }))

    await waitFor(() =>
      expect(firestore.updatePublicMentor).toHaveBeenCalledWith(
        AUTHOR.id,
        expect.objectContaining({
          name: 'Mr Thanush Nethsika',
          nickname: 'Thanush',
          role: AUTHOR.role,
          photo: 'https://example.com/uploaded.jpg',
          isAuthor: true,
        })
      )
    )
    await waitFor(() =>
      expect(screen.getByRole('img', { name: 'Mr Thanush Nethsika' })).toHaveAttribute(
        'src',
        'https://example.com/uploaded.jpg'
      )
    )
  })

  it('keeps normal mentors editable and deletable', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true)
    renderPage()
    await waitFor(() => expect(screen.getByText('Ms Dilini Perera')).toBeInTheDocument())

    fireEvent.click(screen.getByTitle('Edit'))
    expect(screen.getByLabelText('First Name')).not.toBeDisabled()
    expect(screen.getByLabelText('Role / Tagline')).not.toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    fireEvent.click(screen.getByLabelText('Delete mentor'))
    await waitFor(() => expect(firestore.deleteMentor).toHaveBeenCalledWith(CANONICAL.id))
    confirmSpy.mockRestore()
  })

  it('shows a newly added mentor with full details in the admin list', async () => {
    firestore.addMentor.mockImplementation(async (payload) => {
      const created = { id: 'new-mentor', ...payload }
      firestore.getMentors.mockResolvedValue([CANONICAL, created])
      return { id: 'new-mentor' }
    })

    renderPage()
    await waitFor(() => expect(screen.getByText(/All Mentors/)).toBeInTheDocument())

    fillForm({
      title: 'Mr',
      firstName: 'Kasun',
      lastName: 'Perera',
      nickname: 'Kasi',
      department: 'lcs',
      role: 'Tutor',
    })
    await uploadPhoto()
    fireEvent.click(screen.getByRole('button', { name: /Add Mentor/i }))

    await waitFor(() => expect(screen.getByText('Mr Kasun Perera')).toBeInTheDocument())
    const details = screen.getByText('Mr Kasun Perera').closest('.min-w-0')
    expect(within(details).getByText('Kasi')).toBeInTheDocument()
    expect(within(details).getByText('Tutor')).toBeInTheDocument()
    expect(within(details).getByText('Batch 22/23')).toBeInTheDocument()
    expect(within(details).getByText('LCS')).toBeInTheDocument()
  })

  it('preloads the saved mentor when editing', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('Ms Dilini Perera')).toBeInTheDocument())

    fireEvent.click(screen.getByTitle('Edit'))

    expect(screen.getByLabelText('Title')).toHaveValue('Ms')
    expect(screen.getByLabelText('First Name')).toHaveValue('Dilini')
    expect(screen.getByLabelText('Last Name')).toHaveValue('Perera')
    expect(screen.getByLabelText('Nickname')).toHaveValue('Dili')
    expect(screen.getByLabelText('Role / Tagline')).toHaveValue('Lecturer')
    expect(screen.getByLabelText('Batch')).toHaveValue('22/23')
    expect(screen.getByLabelText('Department')).toHaveValue('bms')
    expect(screen.getByText('Current image')).toBeInTheDocument()
  })

  it('shows the Sync public mentors button', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByRole('button', { name: /Sync public mentors/i })).toBeInTheDocument())
  })

  it('shows an error card with Retry when the read rejects', async () => {
    firestore.getMentors.mockRejectedValueOnce(Object.assign(new Error('boom'), { code: 'permission-denied' }))
    renderPage()
    await waitFor(() => expect(screen.getByText(/Failed to load mentors/i)).toBeInTheDocument())
    expect(screen.getByRole('button', { name: /Retry/i })).toBeInTheDocument()
  })

  it('list still shows when the public sync rejects', async () => {
    firestore.getPublicMentors.mockRejectedValue(new Error('sync fail'))
    renderPage()
    await waitFor(() => expect(screen.getByText('Ms Dilini Perera')).toBeInTheDocument())
  })
})
