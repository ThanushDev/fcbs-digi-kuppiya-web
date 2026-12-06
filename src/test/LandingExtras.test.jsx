import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

// Scroll hook
import { useWindowScroll } from '../hooks/useWindowScroll'

function ScrollConsumer() {
  useWindowScroll()
  return <div>ok</div>
}

describe('useWindowScroll', () => {
  it('sets html/body/#root to visible/auto and restores on unmount', () => {
    const root = document.createElement('div')
    root.id = 'root'
    document.body.appendChild(root)
    document.documentElement.style.overflow = 'hidden'
    document.body.style.overflow = 'hidden'
    root.style.overflow = 'hidden'
    root.style.height = '100%'
    const { unmount } = render(<ScrollConsumer />)
    expect(document.documentElement.style.overflow).toBe('visible')
    expect(document.body.style.overflow).toBe('visible')
    expect(root.style.overflow).toBe('visible')
    expect(root.style.height).toBe('auto')
    unmount()
    expect(document.documentElement.style.overflow).toBe('hidden')
    expect(document.body.style.overflow).toBe('hidden')
    root.remove()
  })
})

// Footer
vi.mock('../lib/landing/data.js', () => ({
  CONTACT: { phone: '+94 76 478 1212', phoneHref: 'tel:+94764781212', email: 'a@b.com', emailHref: 'mailto:a@b.com' },
  NAV_LINKS: [],
  scrollToId: vi.fn(),
  normalizeWhatsAppNumber: (raw) => {
    if (!raw) return ''
    let d = String(raw).replace(/[\s\-()]/g, '')
    if (d.startsWith('+')) d = d.slice(1)
    if (/^0\d+$/.test(d)) d = '94' + d.slice(1)
    if (!/^\d+$/.test(d)) return ''
    return d
  },
}))

import { ContactFooter } from '../components/landing/ContactFooter'

describe('ContactFooter', () => {
  it('no phone number in text content', () => {
    const { container } = render(<MemoryRouter><ContactFooter /></MemoryRouter>)
    expect(container.textContent).not.toContain('94764781212')
    expect(container.textContent).not.toContain('+94 76 478 1212')
  })
  it('WhatsApp link has expected href, target, rel', () => {
    render(<MemoryRouter><ContactFooter /></MemoryRouter>)
    const link = screen.getByLabelText(/Contact us on WhatsApp/i)
    expect(link).toHaveAttribute('href', 'https://wa.me/94764781212?text=Hello%2C%20I%20would%20like%20to%20know%20more%20about%20FCBS%20Digi%20Kuppiya')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  })
  it('email row unchanged', () => {
    render(<MemoryRouter><ContactFooter /></MemoryRouter>)
    expect(screen.getByText('a@b.com')).toBeInTheDocument()
  })
})

// MentorsSection
vi.mock('../services/firestore.js', () => ({
  getPublicMentors: vi.fn().mockResolvedValue([
    { id: 'm1', name: 'Mentor One', batch: '22/23', department: 'bms', photo: '', order: 0 },
    { id: 'm2', name: 'Mentor Two', batch: '21/22', department: 'lcs', photo: '', order: 1 },
  ]),
}))

import { MentorsSection } from '../components/landing/MentorsSection'
import { getPublicMentors } from '../services/firestore.js'

describe('MentorsSection', () => {
  it('shows batch and department without a nickname pill', async () => {
    render(<MentorsSection />)
    await new Promise((r) => setTimeout(r, 50))
    expect(screen.getByText('Batch 22/23')).toBeInTheDocument()
    expect(screen.getByText('Batch 21/22')).toBeInTheDocument()
    expect(screen.getByText('BMS')).toBeInTheDocument()
    expect(screen.getByText('LCS')).toBeInTheDocument()
    expect(screen.queryByText('Mo')).toBeNull()
  })

  it('shows the nickname chip and role when the public doc has them', async () => {
    getPublicMentors.mockResolvedValueOnce([
      {
        id: 'author',
        name: 'Mr Thanush Nethsika',
        nickname: 'Thanush',
        role: 'Author of FCBS DIGI KUPPIYA',
        batch: '22/23',
        department: '',
        isAuthor: true,
        photo: '',
        order: 0,
      },
    ])
    render(<MentorsSection />)
    await new Promise((r) => setTimeout(r, 50))
    expect(screen.getByText('Thanush')).toBeInTheDocument()
    expect(screen.getByText('Author of FCBS DIGI KUPPIYA')).toBeInTheDocument()
    expect(screen.getByText('Batch 22/23')).toBeInTheDocument()
    expect(screen.queryByText('BMS')).toBeNull()
    expect(screen.queryByText('LCS')).toBeNull()
  })

  it('grid has four columns at lg', async () => {
    const { container } = render(<MentorsSection />)
    await new Promise((r) => setTimeout(r, 50))
    const ul = container.querySelector('ul')
    expect(ul.className).toContain('lg:grid-cols-4')
  })
})
