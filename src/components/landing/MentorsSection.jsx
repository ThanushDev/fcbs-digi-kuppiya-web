import React, { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'

import { getPublicMentors } from '../../services/firestore.js'
import { trackEvent } from '../../lib/optionalFeatures'
import { departmentLabel, normalizeMentor } from '../../lib/mentor.js'
import { MentorAvatar } from './MentorAvatar.jsx'

const MentorModal = lazy(() => import('./MentorModal.jsx'))

const EASE = [0.23, 1, 0.32, 1]

export function MentorsSection() {
  const [mentors, setMentors] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedMentor, setSelectedMentor] = useState(null)
  const triggerRef = useRef(null)

  const openMentor = (mentor, trigger) => {
    triggerRef.current = trigger || null
    trackEvent('mentor_profile_open')
    setSelectedMentor(mentor)
  }

  const closeMentor = () => setSelectedMentor(null)

  useEffect(() => {
    const load = async () => {
      try {
        const all = (await getPublicMentors()).map((mentor) => ({
          ...normalizeMentor(mentor),
          order: mentor.order ?? 0,
        }))
        const filtered = all.filter((m) => m.isAuthor || m.department === 'bms' || m.department === 'lcs' || m.department === 'both')
        const sorted = [...filtered].sort((a, b) => {
          const orderA = a.order ?? 0
          const orderB = b.order ?? 0
          if (orderA !== orderB) return orderA - orderB
          return String(a.name || '').localeCompare(String(b.name || ''))
        })
        setMentors(sorted)
      } catch (error) {
        console.error('Error loading mentors:', error.code || error.message || error)
        setMentors([])
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  if (loading) {
    return (
      <section id="mentors" className="relative scroll-mt-24 py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="font-display text-3xl font-bold tracking-[-0.02em] text-fg sm:text-[44px] sm:leading-[1.1]">
              The people behind <span className="text-gradient">every kuppi.</span>
            </h2>
            <p className="mt-4 text-base leading-relaxed text-muted">
              Driven by seniors who share their time and knowledge to help the next batch succeed.
            </p>
          </div>
          <div className="mt-16 flex justify-center">
            <div className="w-8 h-8 border-4 border-mint/30 border-t-mint rounded-full animate-spin" />
          </div>
        </div>
      </section>
    )
  }

  return (
    <section id="mentors" className="relative scroll-mt-24 py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="font-display text-3xl font-bold tracking-[-0.02em] text-fg sm:text-[44px] sm:leading-[1.1]">
            The people behind <span className="text-gradient">every kuppi.</span>
          </h2>
          <p className="mt-4 text-base leading-relaxed text-muted">
            Driven by seniors who share their time and knowledge to help the next batch succeed.
          </p>
        </div>

        <ul className="mt-16 grid grid-cols-1 min-[380px]:grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 auto-rows-fr items-stretch">
          {mentors.length === 0 ? (
            <li className="glass flex flex-col items-center rounded-3xl px-6 pt-6 pb-6 text-center">
              <p className="text-sm text-muted">No mentors yet. Ask your admin to add mentors from the admin panel.</p>
            </li>
          ) : (
            mentors.map((m, i) => {
              return (
                <motion.li
                  key={m.id || m.name}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-60px' }}
                  transition={{ duration: 0.3, delay: (i % 4) * 0.05, ease: EASE }}
                  role="button"
                  tabIndex={0}
                  aria-haspopup="dialog"
                  onClick={(event) => openMentor(m, event.currentTarget)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      openMentor(m, event.currentTarget)
                    }
                  }}
                  className="glass glass-lift flex h-full cursor-pointer flex-col items-center rounded-3xl px-4 pt-5 pb-4 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
                >
                  <div className="relative">
                    {m.photoUrl ? (
                      <img
                        src={m.photoUrl}
                        alt={m.fullName}
                        className="relative h-24 w-24 rounded-full border-4 border-ink object-cover sm:h-28 sm:w-28"
                      />
                    ) : (
                      <MentorAvatar name={m.fullName} />
                    )}
                  </div>
                  <div className="mt-4 flex w-full flex-col items-center gap-1">
                    <div className="flex min-h-[2.5rem] flex-wrap items-center justify-center gap-1.5">
                      <h3 className="font-display text-base font-bold text-fg line-clamp-2">
                        {m.fullName || 'Unnamed mentor'}
                      </h3>
                      {m.nickname ? (
                        <span className="inline-flex max-w-full items-center rounded-full border border-violet/35 bg-violet/15 px-2 py-0.5 text-[10px] font-semibold text-violet-soft">
                          <span className="truncate">{m.nickname}</span>
                        </span>
                      ) : null}
                    </div>
                    {m.role ? (
                      <p className="w-full truncate text-xs font-medium text-mint-soft" title={m.role}>{m.role}</p>
                    ) : null}
                  </div>
                  <div className="mt-2 flex w-full flex-wrap items-center justify-center gap-1.5">
                    <span className="rounded-full bg-ink/50 px-2.5 py-0.5 text-[11px] font-medium text-muted" title={`Batch ${m.batch}`}>
                      Batch {m.batch || '—'}
                    </span>
                    {!m.isAuthor && m.department ? (
                      <span className="rounded-full bg-ink/50 px-2.5 py-0.5 text-[11px] font-medium text-mint-soft">
                        {departmentLabel(m.department)}
                      </span>
                    ) : null}
                  </div>
                </motion.li>
              )
            })
          )}
        </ul>

        {selectedMentor ? (
          <Suspense fallback={null}>
            <MentorModal
              mentor={selectedMentor}
              onClose={closeMentor}
              returnFocusRef={triggerRef}
            />
          </Suspense>
        ) : null}
      </div>
    </section>
  )
}
