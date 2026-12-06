import React from 'react'
import { ArrowUpRight, Mail } from 'lucide-react'
import { Link } from 'react-router-dom'

import { LogoMark } from './Logo.jsx'
import { CONTACT, NAV_LINKS, scrollToId, normalizeWhatsAppNumber } from '../../lib/landing/data.js'

export function ContactFooter() {
  return (
    <footer id="contact" className="relative scroll-mt-24 pt-10 pb-10 sm:pt-16">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="glass relative overflow-hidden rounded-[28px] p-7 sm:p-10 lg:p-14">
          <div className="mesh pointer-events-none absolute inset-0 opacity-80" />
          <div className="relative grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:items-center">
            <div className="min-w-0">
              <h2 className="font-display text-3xl font-bold tracking-[-0.02em] text-fg sm:text-[44px] sm:leading-[1.1]">
                Questions? <span className="text-gradient">Talk to a real person.</span>
              </h2>
              <p className="mt-4 max-w-md text-base leading-relaxed text-muted">
                The Digi Kuppiya student team answers calls weekdays 9 am – 6 pm, and replies to every email within a day.
              </p>
            </div>

            <div className="flex min-w-0 flex-col gap-3">
              {normalizeWhatsAppNumber(CONTACT.phone) && (
                <a
                  href={`https://wa.me/${normalizeWhatsAppNumber(CONTACT.phone)}?text=${encodeURIComponent('Hello, I would like to know more about FCBS Digi Kuppiya')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Contact us on WhatsApp (opens in a new tab)"
                  className="group flex items-center gap-4 rounded-2xl border border-line-strong bg-ink/50 p-4 transition-[border-color,background-color,box-shadow] duration-200 ease-out hover:border-mint/50 hover:bg-mint/[0.06] hover:shadow-[0_0_36px_-10px_rgba(34,211,238,0.5)] sm:p-5"
                >
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-mint/15 ring-1 ring-mint/30">
                    <svg viewBox="0 0 24 24" className="h-5 w-5 text-mint" fill="currentColor" aria-hidden="true">
                      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
                    </svg>
                  </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-medium text-muted">Contact us on WhatsApp</span>
                  <span className="block truncate font-display text-base font-bold text-fg sm:text-lg sm:text-xl">WhatsApp</span>
                </span>
                <ArrowUpRight className="h-5 w-5 shrink-0 text-subtle transition-[color,transform] duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-fg" />
              </a>
              )}
              <a
                href={CONTACT.emailHref}
                className="group flex items-center gap-4 rounded-2xl border border-line-strong bg-ink/50 p-4 transition-[border-color,background-color,box-shadow] duration-200 ease-out hover:border-violet/50 hover:bg-violet/[0.08] hover:shadow-[0_0_36px_-10px_rgba(168,85,247,0.55)] sm:p-5"
              >
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-violet/15 ring-1 ring-violet/30">
                  <Mail className="h-5 w-5 text-violet-soft" />
                </span>
                <span className="min-w-0 flex-1 overflow-hidden">
                  <span className="block text-xs font-medium text-muted">Email us</span>
                  <span className="block break-all font-display text-base font-bold text-fg sm:text-lg sm:text-xl" title={CONTACT.email}>{CONTACT.email}</span>
                </span>
                <ArrowUpRight className="h-5 w-5 shrink-0 text-subtle transition-[color,transform] duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-fg" />
              </a>
            </div>
          </div>
        </div>

        <div className="mt-14 grid gap-10 border-t border-line pt-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-2.5">
              <LogoMark className="h-8 w-8" />
              <span className="font-display text-base font-bold text-fg">FCBS Digi Kuppiya</span>
            </div>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted">
              The FCBS Digi Kuppiya of the Faculty of Communication & Business Studies — built by students, for students.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-fg">Explore</h3>
            <ul className="mt-3 space-y-2">
              {NAV_LINKS.map((l) => (
                <li key={l.id}>
                  <button onClick={() => scrollToId(l.id)} className="text-sm text-muted transition-colors duration-150 hover:text-fg">
                    {l.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-line pt-6 text-xs text-subtle sm:flex-row sm:justify-between">
          <p>© {new Date().getFullYear()} FCBS Digi Kuppiya. All rights reserved.</p>
          <div className="flex gap-5">
            <Link to="/privacy" className="hover:text-fg">
              Privacy
            </Link>
          </div>
        </div>
      </div>
    </footer>
  )
}
