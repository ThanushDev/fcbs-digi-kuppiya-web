import React, { useEffect, useState } from 'react'
import { useWindowScroll } from '../../hooks/useWindowScroll.js'
import { AnimatePresence, MotionConfig } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { scrollToId } from '../../lib/landing/data.js'

import { Preloader } from '../../components/landing/Preloader.jsx'
import { Navbar } from '../../components/landing/Navbar.jsx'
import { Hero } from '../../components/landing/Hero.jsx'
import { ToolsSection } from '../../components/landing/ToolsSection.jsx'
import { EventsSection } from '../../components/landing/EventsSection.jsx'
import { MentorsSection } from '../../components/landing/MentorsSection.jsx'
import { ContactFooter } from '../../components/landing/ContactFooter.jsx'
import { AuthModal } from '../../components/landing/AuthModal.jsx'

export default function Home() {
  const navigate = useNavigate()

  const [loading, setLoading] = useState(true)
  const [auth, setAuth] = useState(null)

  useWindowScroll()

  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 1700)
    return () => clearTimeout(t)
  }, [])

  // Deep links such as /#events or /#tools scroll to the target once the intro
  // has finished. A plain "/" has no hash, so the page stays at the very top.
  useEffect(() => {
    if (loading) return
    const id = window.location.hash.replace('#', '')
    if (id) scrollToId(id)
  }, [loading])

  const onAuth = (tab) => {
    if (tab === 'login') {
      navigate('/login')
    } else {
      navigate('/register')
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      {/* Safety net: clip any residual horizontal overflow inside this wrapper
          (not on html/body, so scrolling + position:sticky keep working). */}
      <div className="relative min-h-screen w-full overflow-y-auto overflow-x-clip bg-ink font-sans text-fg">
        <AnimatePresence>{loading && <Preloader key="preloader" />}</AnimatePresence>

        <Navbar onAuth={onAuth} />
        <main>
          <Hero onAuth={onAuth} introDelay={loading ? 1.75 : 0} />
          <ToolsSection />
          <EventsSection />
          <MentorsSection />
        </main>
        <ContactFooter />

        <AnimatePresence>
          {auth && <AuthModal key="auth" tab={auth} onTab={setAuth} onClose={() => setAuth(null)} />}
        </AnimatePresence>
      </div>
    </MotionConfig>
  )
}
