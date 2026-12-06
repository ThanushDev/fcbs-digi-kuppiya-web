import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

const toast = vi.hoisted(() => ({ showToast: vi.fn() }))

vi.mock('../contexts/ToastContext', () => ({
  useToast: () => ({ showToast: toast.showToast }),
}))

vi.mock('../services/heroSlogans', () => ({
  getHeroSlogansOnce: vi.fn(),
  saveHeroInterval: vi.fn(),
  addHeroSlogans: vi.fn(),
  updateHeroSlogan: vi.fn(),
  toggleHeroSlogan: vi.fn(),
  deleteHeroSlogan: vi.fn(),
  heroSloganErrorMessage: vi.fn((error) => {
    if (error?.code === 'permission-denied') {
      return 'Permission denied. Only admins can change hero slogans.'
    }
    return error?.message || 'Something went wrong. Please try again.'
  }),
}))

import {
  addHeroSlogans,
  deleteHeroSlogan,
  getHeroSlogansOnce,
  saveHeroInterval,
  toggleHeroSlogan,
  updateHeroSlogan,
} from '../services/heroSlogans'
import HeroSloganManager from '../pages/admin/HeroSloganManager'
import {
  HERO_SLOGANS_CACHE_KEY,
  HERO_SLOGANS_HEIGHT_KEY,
  SLOGAN_TEXT_CLASS,
} from '../lib/heroSlogans'

const S1 = { id: 's1', text: 'Hello world', lang: 'en', active: true, createdAt: '2026-01-01' }
const S2 = { id: 's2', text: 'උගත් අපේ අනාගතය', lang: 'si', active: false, createdAt: '2026-01-02' }
const BASE = { intervalSeconds: 5, slogans: [S1, S2] }

async function renderPage(data = BASE, waitForText = '1 active of 2') {
  getHeroSlogansOnce.mockResolvedValue(data)
  render(<HeroSloganManager />)
  await screen.findByText(waitForText)
}

describe('HeroSloganManager', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    sessionStorage.clear()
    window.confirm = vi.fn(() => true)
  })

  it('renders the loaded slogans and the active count', async () => {
    await renderPage()
    expect(screen.getByText('1 active of 2')).toBeInTheDocument()
    expect(screen.getAllByText(S1.text).length).toBeGreaterThan(0)
    expect(screen.getByText(S2.text)).toBeInTheDocument()
    expect(screen.getByText('Inactive')).toBeInTheDocument()
  })

  it('shows the loading state', () => {
    getHeroSlogansOnce.mockReturnValue(new Promise(() => {}))
    render(<HeroSloganManager />)
    expect(screen.getByText(/Loading hero slogans/)).toBeInTheDocument()
  })

  it('shows the empty state', async () => {
    getHeroSlogansOnce.mockResolvedValue(null)
    render(<HeroSloganManager />)
    expect(
      await screen.findByText('No slogans yet. The hero shows no slogan until you add one.')
    ).toBeInTheDocument()
    expect(screen.getByText('No active slogans to preview.')).toBeInTheDocument()
  })

  it('rejects intervals 1 and 61, then saves a valid interval', async () => {
    await renderPage()
    const input = screen.getByLabelText('Rotation interval seconds')

    fireEvent.change(input, { target: { value: '1' } })
    fireEvent.click(screen.getByRole('button', { name: /^Save$/ }))
    expect(saveHeroInterval).not.toHaveBeenCalled()
    expect(toast.showToast).toHaveBeenCalledWith(
      expect.stringMatching(/between 2 and 60/),
      'error'
    )

    fireEvent.change(input, { target: { value: '61' } })
    fireEvent.click(screen.getByRole('button', { name: /^Save$/ }))
    expect(saveHeroInterval).not.toHaveBeenCalled()

    saveHeroInterval.mockResolvedValue({ ...BASE, intervalSeconds: 10 })
    fireEvent.change(input, { target: { value: '10' } })
    fireEvent.click(screen.getByRole('button', { name: /^Save$/ }))

    await waitFor(() => expect(saveHeroInterval).toHaveBeenCalledWith(10))
    expect(toast.showToast).toHaveBeenCalledWith('Rotation interval saved.', 'success')
  })

  it('adds a slogan with auto-detected language', async () => {
    await renderPage()
    fireEvent.change(screen.getByLabelText('New slogan text'), {
      target: { value: 'A new slogan' },
    })
    addHeroSlogans.mockResolvedValue({
      intervalSeconds: 5,
      slogans: [...BASE.slogans, { id: 's3', text: 'A new slogan', lang: 'en', active: true }],
    })

    fireEvent.click(screen.getByRole('button', { name: /^Add$/ }))

    await waitFor(() =>
      expect(addHeroSlogans).toHaveBeenCalledWith([{ text: 'A new slogan', lang: 'en' }])
    )
    expect((await screen.findAllByText('A new slogan')).length).toBeGreaterThan(0)
    expect(toast.showToast).toHaveBeenCalledWith('Slogan added.', 'success')
  })

  it('bulk adds valid lines and skips empty, duplicate and too-long lines', async () => {
    await renderPage()
    const raw = ['Hello', '', 'උගත්', 'Hello', 'x'.repeat(141)].join('\n')
    fireEvent.change(screen.getByLabelText('Bulk slogans'), { target: { value: raw } })

    expect(screen.getByText(/2 will be added/)).toBeInTheDocument()
    expect(screen.getByText(/3 skipped/)).toBeInTheDocument()

    addHeroSlogans.mockResolvedValue({
      intervalSeconds: 5,
      slogans: [
        ...BASE.slogans,
        { id: 's3', text: 'Hello', lang: 'en', active: true },
        { id: 's4', text: 'උගත්', lang: 'si', active: true },
      ],
    })

    fireEvent.click(screen.getByRole('button', { name: /Add 2 slogan/ }))

    await waitFor(() => expect(addHeroSlogans).toHaveBeenCalledTimes(1))
    const payload = addHeroSlogans.mock.calls[0][0]
    expect(payload).toHaveLength(2)
    expect(payload[0]).toMatchObject({ text: 'Hello', lang: 'en' })
    expect(payload[1]).toMatchObject({ text: 'උගත්', lang: 'si' })
  })

  it('edits a slogan inline', async () => {
    await renderPage()
    fireEvent.click(screen.getByRole('button', { name: `Edit ${S1.text}` }))

    const editor = screen.getByLabelText('Edit slogan text')
    expect(editor.value).toBe(S1.text)
    fireEvent.change(editor, { target: { value: 'Updated slogan' } })

    updateHeroSlogan.mockResolvedValue({
      intervalSeconds: 5,
      slogans: [{ ...S1, text: 'Updated slogan' }, S2],
    })
    fireEvent.click(screen.getByRole('button', { name: /^Save changes$/ }))

    await waitFor(() =>
      expect(updateHeroSlogan).toHaveBeenCalledWith('s1', {
        text: 'Updated slogan',
        lang: 'en',
      })
    )
    expect((await screen.findAllByText('Updated slogan')).length).toBeGreaterThan(0)
  })

  it('toggles a slogan active/inactive', async () => {
    await renderPage()
    toggleHeroSlogan.mockResolvedValue({
      intervalSeconds: 5,
      slogans: [{ ...S1, active: false }, S2],
    })

    fireEvent.click(screen.getByRole('button', { name: 'Deactivate' }))

    await waitFor(() => expect(toggleHeroSlogan).toHaveBeenCalledWith('s1'))
    expect(await screen.findByText('0 active of 2')).toBeInTheDocument()
  })

  it('deletes a slogan after confirmation', async () => {
    await renderPage()
    deleteHeroSlogan.mockResolvedValue({ intervalSeconds: 5, slogans: [S2] })

    fireEvent.click(screen.getByRole('button', { name: `Delete ${S1.text}` }))

    expect(window.confirm).toHaveBeenCalled()
    await waitFor(() => expect(deleteHeroSlogan).toHaveBeenCalledWith('s1'))
    await waitFor(() => expect(screen.queryByText(S1.text)).toBeNull())
  })

  it('shows a visible inline error when a delete fails', async () => {
    await renderPage()
    deleteHeroSlogan.mockRejectedValue({ code: 'permission-denied' })

    fireEvent.click(screen.getByRole('button', { name: `Delete ${S1.text}` }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(`Could not delete "${S1.text}"`)
    expect(alert).toHaveTextContent(/Permission denied/)
    expect(toast.showToast).toHaveBeenCalledWith(
      'Permission denied. Only admins can change hero slogans.',
      'error'
    )
    // The slogan was not removed locally on failure.
    expect(screen.getAllByText(S1.text).length).toBeGreaterThan(0)
  })

  it('clears the local landing cache from the admin action', async () => {
    sessionStorage.setItem(HERO_SLOGANS_CACHE_KEY, '{"data":{"slogans":[]}}')
    sessionStorage.setItem(HERO_SLOGANS_HEIGHT_KEY, '120')
    await renderPage()

    fireEvent.click(screen.getByRole('button', { name: /Clear landing cache/i }))

    expect(sessionStorage.getItem(HERO_SLOGANS_CACHE_KEY)).toBeNull()
    expect(sessionStorage.getItem(HERO_SLOGANS_HEIGHT_KEY)).toBeNull()
    expect(toast.showToast).toHaveBeenCalledWith(
      expect.stringMatching(/Landing cache cleared/i),
      'success'
    )
  })

  it('previews slogans with the same shared responsive style as the landing page', async () => {
    await renderPage()

    const preview = screen
      .getAllByText(S1.text)
      .find((element) => element.className.includes('slogan-text'))

    expect(preview).toBeTruthy()
    expect(preview.className).toContain(SLOGAN_TEXT_CLASS)
    expect(preview.className).toContain('max-w-[48ch]')
  })

  it('shows the soft cap message and disables adding at 300 slogans', async () => {
    const many = Array.from({ length: 300 }, (_, index) => ({
      id: `m${index}`,
      text: `Slogan ${index}`,
      lang: 'en',
      active: true,
      createdAt: '2026-01-01',
    }))
    getHeroSlogansOnce.mockResolvedValue({ intervalSeconds: 5, slogans: many })
    render(<HeroSloganManager />)

    await screen.findByText('300 active of 300')
    expect(screen.getByText(/Soft cap reached: 300 slogans/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Add$/ })).toBeDisabled()
  }, 15000)

  it('shows a readable permission-denied message', async () => {
    await renderPage()
    fireEvent.change(screen.getByLabelText('New slogan text'), {
      target: { value: 'Denied slogan' },
    })
    addHeroSlogans.mockRejectedValue({ code: 'permission-denied' })

    fireEvent.click(screen.getByRole('button', { name: /^Add$/ }))

    await waitFor(() =>
      expect(toast.showToast).toHaveBeenCalledWith(
        'Permission denied. Only admins can change hero slogans.',
        'error'
      )
    )
  })
})
