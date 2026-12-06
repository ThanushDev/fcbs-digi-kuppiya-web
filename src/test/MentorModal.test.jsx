import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'

vi.mock('../services/firestore.js', () => ({
  getPublicMentors: vi.fn(),
}))

import { getPublicMentors } from '../services/firestore.js'
import { MentorsSection } from '../components/landing/MentorsSection'

const FULL = {
  id: 'full',
  name: 'Dr. Ruwan Jayasekara',
  nickname: 'Ruw',
  role: 'Lecturer',
  batch: '22/23',
  department: 'bms',
  photo: 'https://res.cloudinary.com/demo/image/upload/v1/mentor.jpg',
}

const SPARSE = {
  id: 'sparse',
  name: 'දිලිනි පෙරේරා',
  batch: '21/22',
  department: 'lcs',
  photo: '',
}

function stubMatchMedia() {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }))
  )
}

async function renderSection() {
  getPublicMentors.mockResolvedValue([FULL, SPARSE])
  const utils = render(<MentorsSection />)
  await screen.findByText(FULL.name)
  return utils
}

async function openFull() {
  const card = screen.getByRole('button', { name: new RegExp(FULL.name) })
  fireEvent.click(card)
  const dialog = await screen.findByRole('dialog')
  return { card, dialog }
}

function overflowSnapshot(root) {
  return {
    html: document.documentElement.style.overflow,
    body: document.body.style.overflow,
    rootOverflow: root.style.overflow,
    rootHeight: root.style.height,
  }
}

describe('landing mentor popup', () => {
  let root

  beforeEach(() => {
    vi.clearAllMocks()
    stubMatchMedia()
    root = document.createElement('div')
    root.id = 'root'
    document.body.appendChild(root)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    root.remove()
  })

  it('opens from a card and shows the details and large photo', async () => {
    await renderSection()
    const { dialog } = await openFull()

    expect(dialog).toHaveAttribute('aria-modal', 'true')
    const labelledBy = dialog.getAttribute('aria-labelledby')
    expect(labelledBy).toBeTruthy()
    expect(document.getElementById(labelledBy)).toHaveTextContent(FULL.name)

    expect(within(dialog).getByRole('heading', { name: FULL.name })).toBeInTheDocument()
    expect(within(dialog).getByText(FULL.batch)).toBeInTheDocument()
    expect(within(dialog).getByText('BMS')).toBeInTheDocument()
    expect(within(dialog).getByTestId('mentor-nickname')).toHaveTextContent(FULL.nickname)
    expect(within(dialog).getByText(FULL.role)).toBeInTheDocument()
    expect(within(dialog).queryByText('About')).toBeNull()
    expect(within(dialog).queryByText('Quote')).toBeNull()
    expect(within(dialog).queryByText('Achievements')).toBeNull()

    const image = within(dialog).getByRole('img', { name: FULL.name })
    expect(image.getAttribute('src')).toBe(
      'https://res.cloudinary.com/demo/image/upload/c_limit,w_1000,f_auto,q_auto/v1/mentor.jpg'
    )
    expect(image.getAttribute('decoding')).toBe('async')

    const photoFrame = within(dialog).getByTestId('mentor-photo-large-frame')
    expect(photoFrame.className).toContain('aspect-[4/5]')
    expect(photoFrame.className).toContain('rounded-3xl')
    expect(photoFrame.className).not.toContain('rounded-full')
    expect(within(dialog).queryByTestId('mentor-avatar')).toBeNull()
  })

  it('keeps the small round avatar on the cards, not in the popup', async () => {
    await renderSection()
    // Only the sparse card falls back to the small initials avatar.
    const cardAvatars = screen.getAllByTestId('mentor-avatar')
    expect(cardAvatars).toHaveLength(1)
    cardAvatars.forEach((avatar) => expect(avatar.className).toContain('rounded-full'))

    const { dialog } = await openFull()
    expect(within(dialog).getByTestId('mentor-photo-large')).toBeInTheDocument()
    expect(within(dialog).queryByTestId('mentor-avatar')).toBeNull()
  })

  it('opens with Enter and with Space', async () => {
    await renderSection()
    const card = screen.getByRole('button', { name: new RegExp(FULL.name) })

    fireEvent.keyDown(card, { key: 'Enter' })
    let dialog = await screen.findByRole('dialog')
    expect(dialog).toBeInTheDocument()
    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    fireEvent.keyDown(card, { key: ' ' })
    dialog = await screen.findByRole('dialog')
    expect(dialog).toBeInTheDocument()
  })

  it('closes with Escape and returns focus to the card', async () => {
    await renderSection()
    const { card, dialog } = await openFull()

    const closeButton = within(dialog).getByRole('button', { name: /close mentor details/i })
    expect(closeButton).toHaveFocus()

    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(card).toHaveFocus()
  })

  it('closes with the X button and returns focus', async () => {
    await renderSection()
    const { card, dialog } = await openFull()

    fireEvent.click(within(dialog).getByRole('button', { name: /close mentor details/i }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(card).toHaveFocus()
  })

  it('closes when the backdrop is clicked', async () => {
    await renderSection()
    await openFull()

    fireEvent.click(screen.getByTestId('mentor-modal-backdrop'))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('hides empty blocks and shows large initials when there is no photo', async () => {
    await renderSection()
    const card = screen.getByRole('button', { name: new RegExp(SPARSE.name) })
    fireEvent.click(card)
    const dialog = await screen.findByRole('dialog')

    expect(within(dialog).queryByRole('img')).toBeNull()
    expect(within(dialog).queryByTestId('mentor-avatar')).toBeNull()
    expect(within(dialog).getByTestId('mentor-photo-large')).toBeInTheDocument()
    expect(within(dialog).getByTestId('mentor-photo-large-initials')).toHaveTextContent('දප')
    expect(within(dialog).queryByText('About')).toBeNull()
    expect(within(dialog).queryByText('Quote')).toBeNull()
    expect(within(dialog).queryByText('Achievements')).toBeNull()
    expect(within(dialog).queryByText('Role / subject')).toBeNull()
    expect(dialog.textContent).toContain('දප')
    expect(within(dialog).getByText(SPARSE.batch)).toBeInTheDocument()
    expect(within(dialog).getByText('LCS')).toBeInTheDocument()
    expect(within(dialog).queryByTestId('mentor-nickname')).toBeNull()
    expect(within(dialog).queryByText('Role / Tagline')).toBeNull()
  })

  it('shows the nickname chip on the card and in the popup, and hides it when absent', async () => {
    await renderSection()

    const fullCard = screen.getByRole('button', { name: new RegExp(FULL.name) })
    expect(within(fullCard).getByText(FULL.nickname)).toBeInTheDocument()
    expect(within(fullCard).getByText(FULL.role)).toBeInTheDocument()

    const sparseCard = screen.getByRole('button', { name: new RegExp(SPARSE.name) })
    expect(within(sparseCard).queryByText('Ruw')).toBeNull()

    fireEvent.click(fullCard)
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByTestId('mentor-nickname')).toHaveTextContent(FULL.nickname)
  })

  it('marks the Author and does not render a department for it', async () => {
    getPublicMentors.mockResolvedValue([
      {
        id: 'author',
        name: 'Mr Thanush Nethsika',
        nickname: 'Thanush',
        role: 'Author of FCBS DIGI KUPPIYA',
        batch: '22/23',
        department: '',
        isAuthor: true,
        photo: '',
      },
    ])
    render(<MentorsSection />)
    await screen.findByText('Mr Thanush Nethsika')

    const card = screen.getByRole('button', { name: /Mr Thanush Nethsika/ })
    expect(within(card).getByText('Thanush')).toBeInTheDocument()
    expect(within(card).getByText('Batch 22/23')).toBeInTheDocument()

    fireEvent.click(card)
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).queryByText('Department')).toBeNull()
    expect(within(dialog).queryByText('BMS')).toBeNull()
    expect(within(dialog).getByTestId('mentor-nickname')).toHaveTextContent('Thanush')
  })

  it('keeps Tab focus inside the dialog', async () => {
    await renderSection()
    const { dialog } = await openFull()
    const closeButton = within(dialog).getByRole('button', { name: /close mentor details/i })
    closeButton.focus()

    fireEvent.keyDown(document.activeElement, { key: 'Tab' })
    expect(dialog.contains(document.activeElement)).toBe(true)

    fireEvent.keyDown(document.activeElement, { key: 'Tab', shiftKey: true })
    expect(dialog.contains(document.activeElement)).toBe(true)
  })

  it('locks scroll while open and restores html/body/#root exactly', async () => {
    await renderSection()

    document.documentElement.style.overflow = 'visible'
    document.body.style.overflow = 'visible'
    root.style.overflow = 'visible'
    root.style.height = 'auto'
    const before = overflowSnapshot(root)

    await openFull()
    expect(document.documentElement.style.overflow).toBe('hidden')
    expect(document.body.style.overflow).toBe('hidden')
    expect(root.style.overflow).toBe('visible')
    expect(root.style.height).toBe('auto')

    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(overflowSnapshot(root)).toEqual(before)
  })
})
