import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

vi.mock('../lib/eventsCloudinary.js', () => ({
  cloudinaryUrl: vi.fn((u) => u),
}))

import { EventsStrip } from '../components/landing/EventsStrip'

const events = [
  { id: 'e1', name: 'Hanthana Hike', category: 'Sports', images: [{ url: 'https://example.com/a.jpg', publicId: 'a' }] },
  { id: 'e2', name: 'Tech Night', category: 'Tech', images: [{ url: 'https://example.com/b.jpg', publicId: 'b' }] },
  { id: 'e3', name: 'Cultural Fest', category: 'Cultural', images: [{ url: 'https://example.com/c.jpg', publicId: 'c' }] },
]

describe('EventsStrip mobile scroll', () => {
  beforeEach(() => {
    // jsdom does not implement either method; stub them so we can assert.
    Element.prototype.scrollIntoView = vi.fn()
    Element.prototype.scrollTo = vi.fn()
  })

  afterEach(() => {
    delete Element.prototype.scrollIntoView
    delete Element.prototype.scrollTo
  })

  it('strip has scroll classes and touch-action pan-x', () => {
    render(<EventsStrip events={events} activeIndex={0} onCardClick={() => {}} />)
    const strip = screen.getByTestId('events-strip')
    expect(strip).toBeInTheDocument()
    const cls = strip.getAttribute('class') || ''
    expect(cls).toContain('overflow-x-auto')
    expect(cls).toContain('snap-x')
    expect(cls).toContain('no-scrollbar')
    expect(strip.style.touchAction).toBe('pan-x')
  })

  it('clicking a card reports the event and its index', () => {
    const onCardClick = vi.fn()
    render(<EventsStrip events={events} activeIndex={0} onCardClick={onCardClick} />)
    const card = screen.getByText('Hanthana Hike').closest('button')
    fireEvent.click(card)
    expect(onCardClick).toHaveBeenCalledWith(events[0], 0)
  })

  it('does not scroll anything on initial mount', () => {
    render(<EventsStrip events={events} activeIndex={0} onCardClick={() => {}} />)
    expect(Element.prototype.scrollTo).not.toHaveBeenCalled()
    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled()
  })

  it('centres a changed active card by scrolling only the strip container', () => {
    const { rerender } = render(
      <EventsStrip events={events} activeIndex={0} onCardClick={() => {}} />
    )
    rerender(<EventsStrip events={events} activeIndex={1} onCardClick={() => {}} />)

    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled()
    expect(Element.prototype.scrollTo).toHaveBeenCalledTimes(1)
    const [options] = Element.prototype.scrollTo.mock.calls[0]
    expect(options).toMatchObject({ behavior: 'smooth' })
    expect(typeof options.left).toBe('number')
  })
})
