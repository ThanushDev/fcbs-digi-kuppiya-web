import React, { useEffect } from 'react'
import { useWindowScroll } from '../../hooks/useWindowScroll.js'
import { useNavigate } from 'react-router-dom'
import { Navbar } from './Navbar.jsx'
import { ContactFooter } from './ContactFooter.jsx'

export function PublicToolLayout({ title, children }) {
  const navigate = useNavigate()
  useWindowScroll()
  useEffect(() => {
    if (title) document.title = title + ' — FCBS Digi Kuppiya'
    let meta = document.querySelector('meta[name="description"]')
    if (!meta) { meta = document.createElement('meta'); meta.name = 'description'; document.head.appendChild(meta) }
    meta.content = title ? title + ' — free student tool by FCBS Digi Kuppiya.' : 'FCBS Digi Kuppiya'
  }, [title])
  return (
    <div className="min-h-screen overflow-x-clip bg-ink text-fg font-sans">
      <Navbar onAuth={(tab) => (tab === 'login' ? navigate('/login') : navigate('/register'))} />
      <main className="mx-auto max-w-7xl px-5 pt-24 pb-10 sm:px-8">
        <button
          onClick={() => { navigate('/'); setTimeout(() => { document.getElementById('tools')?.scrollIntoView({ behavior: 'smooth' }) }, 100) }}
          className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-muted hover:text-fg"
        >
          ← Back to Tools
        </button>
        {title && <h1 className="mb-6 font-display text-2xl font-bold text-fg sm:text-3xl">{title}</h1>}
        {children}
      </main>
      <ContactFooter />
    </div>
  )
}
export default PublicToolLayout
