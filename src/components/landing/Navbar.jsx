import React, { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Menu, X } from 'lucide-react'

import { LogoMark } from './Logo.jsx'
import { NAV_LINKS, scrollToId } from '../../lib/landing/data.js'

const EASE = [0.23, 1, 0.32, 1]

export function Navbar({ onAuth }) {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const go = (id) => {
    setOpen(false)
    scrollToId(id)
  }

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-5">
      <nav
        className={`mx-auto flex max-w-7xl items-center justify-between gap-4 rounded-2xl px-3 py-2.5 transition-[background-color,border-color,box-shadow] duration-200 ease-out sm:px-4 ${
          scrolled || open ? 'glass shadow-[0_10px_40px_-12px_rgba(0,0,0,0.6)]' : 'border border-transparent'
        }`}
      >
        <button onClick={() => go('top')} className="flex min-w-0 items-center gap-2.5 text-left">
          <LogoMark className="h-8 w-8 shrink-0" />
          <span className="truncate font-display text-[15px] font-bold tracking-tight text-fg sm:text-base">FCBS Digi Kuppiya</span>
          <span className="hidden shrink-0 rounded-full border border-mint/30 bg-mint/10 px-2 py-0.5 text-[11px] font-medium text-mint-soft xl:inline-block">
            Project by 22/23 FCBS
          </span>
        </button>

        <ul className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((l) => (
            <li key={l.id}>
              <button
                onClick={() => go(l.id)}
                className="whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium text-muted transition-colors duration-150 hover:bg-white/5 hover:text-fg"
              >
                {l.label}
              </button>
            </li>
          ))}
        </ul>

        <div className="hidden shrink-0 items-center gap-2 md:flex">
          <button
            onClick={() => onAuth('login')}
            className="whitespace-nowrap rounded-xl border border-line-strong px-4 py-2 text-sm font-semibold text-fg transition-[background-color,border-color] duration-150 hover:border-white/30 hover:bg-white/5"
          >
            Sign In
          </button>
          <button
            onClick={() => onAuth('register')}
            className="bg-brand whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold transition-[transform,filter] hover:brightness-105 duration-150 active:scale-[0.97]"
          >
            Create Account
          </button>
          <button
            onClick={() => setOpen((v) => !v)}
            className="ml-1 rounded-lg p-2 text-fg hover:bg-white/5 lg:hidden"
            aria-label="Toggle menu"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        <button
          onClick={() => setOpen((v) => !v)}
          className="rounded-lg p-2 text-fg hover:bg-white/5 md:hidden"
          aria-label="Toggle menu"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.2, ease: EASE }}
            className="glass mx-auto mt-2 max-w-7xl origin-top rounded-2xl p-3 lg:hidden"
          >
            <ul className="flex flex-col">
              {NAV_LINKS.map((l) => (
                <li key={l.id}>
                  <button
                    onClick={() => go(l.id)}
                    className="w-full rounded-xl px-3 py-3 text-left text-[15px] font-medium text-fg hover:bg-white/5"
                  >
                    {l.label}
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-2 grid grid-cols-2 gap-2 border-t border-line pt-3 md:hidden">
              <button
                onClick={() => {
                  setOpen(false)
                  onAuth('login')
                }}
                className="rounded-xl border border-line-strong py-3 text-sm font-semibold text-fg"
              >
                Sign In
              </button>
              <button
                onClick={() => {
                  setOpen(false)
                  onAuth('register')
                }}
                className="bg-brand rounded-xl py-3 text-sm font-semibold"
              >
                Create Account
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
