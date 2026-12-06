export const NAV_LINKS = [
  { id: 'tools', label: 'Student Tools' },
  { id: 'events', label: 'Campus Events' },
  { id: 'mentors', label: 'Mentors' },
  { id: 'contact', label: 'Contact' },
]

export function scrollToId(id) {
  const el = document.getElementById(id)
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

export function normalizeWhatsAppNumber(raw) {
  if (!raw) return ''
  let digits = String(raw).replace(/[\s\-()]/g, '')
  if (digits.startsWith('+')) digits = digits.slice(1)
  if (/^0\d+$/.test(digits)) {
    digits = '94' + digits.slice(1)
  }
  if (!/^\d+$/.test(digits)) return ''
  return digits
}

export const CONTACT = {
  phone: '+94 76 478 1212',
  phoneHref: 'tel:+94764781212',
  email: 'fcbsdigikuppiya@gmail.com',
  emailHref: 'mailto:fcbsdigikuppiya@gmail.com',
}
