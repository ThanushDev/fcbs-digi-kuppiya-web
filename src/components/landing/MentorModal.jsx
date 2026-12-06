import React, { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { Quote, Sparkles, X } from 'lucide-react'

import { departmentLabel } from '../../lib/mentor.js'
import { detectTextLang } from '../../lib/mentorPublic.js'
import { MentorPhotoLarge } from './MentorPhotoLarge.jsx'

const EASE = [0.23, 1, 0.32, 1]
const FOCUSABLE =
  'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])'

// Same pattern as EventModal: a module-level counter keeps nested modals from
// unlocking early, and every previous inline value is restored exactly.
let scrollLockCount = 0
let prevOverflowHtml = ''
let prevOverflowBody = ''

export default function MentorModal({ mentor, onClose, returnFocusRef }) {
  const titleId = useId()
  const panelRef = useRef(null)
  const closeRef = useRef(null)
  const reduceMotion = useReducedMotion()

  const nickname = mentor.nickname ? String(mentor.nickname).trim() : ''
  const nameLang = detectTextLang(mentor.name) || undefined
  const showDepartment = !mentor.isAuthor && Boolean(mentor.department)

  // Lock the page scroll only while this popup is mounted.
  useEffect(() => {
    const html = document.documentElement
    const body = document.body
    if (scrollLockCount === 0) {
      prevOverflowHtml = html.style.overflow
      prevOverflowBody = body.style.overflow
    }
    scrollLockCount += 1
    html.style.overflow = 'hidden'
    body.style.overflow = 'hidden'
    return () => {
      scrollLockCount = Math.max(0, scrollLockCount - 1)
      if (scrollLockCount === 0) {
        html.style.overflow = prevOverflowHtml
        body.style.overflow = prevOverflowBody
      }
    }
  }, [])

  // Move focus into the dialog on mount and return it to the trigger on close.
  useEffect(() => {
    const trigger = returnFocusRef?.current
    closeRef.current?.focus({ preventScroll: true })
    return () => {
      if (trigger && typeof trigger.focus === 'function') {
        trigger.focus({ preventScroll: true })
      }
    }
  }, [returnFocusRef])

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }
      if (event.key !== 'Tab') return

      const nodes = panelRef.current?.querySelectorAll(FOCUSABLE)
      if (!nodes || nodes.length === 0) return
      const first = nodes[0]
      const last = nodes[nodes.length - 1]
      const active = document.activeElement

      if (event.shiftKey && (active === first || !panelRef.current?.contains(active))) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (active === last || !panelRef.current?.contains(active))) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return createPortal(
    <motion.div
      className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center sm:p-6"
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: reduceMotion ? 0 : 0.2, ease: EASE }}
    >
      <div
        data-testid="mentor-modal-backdrop"
        className="absolute inset-0 bg-ink/80 backdrop-blur-md"
        onClick={onClose}
      />

      <motion.div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        initial={reduceMotion ? false : { opacity: 0, y: 18, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: reduceMotion ? 0 : 0.24, ease: EASE }}
        className="glass relative flex max-h-[100dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl bg-ink-2/95 shadow-2xl sm:max-h-[min(90vh,46rem)] sm:rounded-3xl"
      >
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close mentor details"
          className="absolute top-3 right-3 z-20 grid h-10 w-10 place-items-center rounded-full bg-ink/90 text-fg ring-1 ring-white/25 shadow-lg backdrop-blur-md transition-colors duration-150 hover:bg-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint sm:top-4 sm:right-4"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="min-h-0 overflow-y-auto overscroll-contain">
          <div className="grid gap-0 md:grid-cols-[22rem_minmax(0,1fr)]">
            <div className="relative bg-ink/40 md:sticky md:top-0 md:self-start md:border-r md:border-line/50 md:p-4">
              <MentorPhotoLarge mentor={mentor}>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <h2
                    id={titleId}
                    lang={nameLang}
                    className="break-words font-display text-2xl font-bold leading-tight tracking-[-0.01em] text-white sm:text-[28px]"
                  >
                    {mentor.name}
                  </h2>
                  {nickname ? (
                    <span
                      data-testid="mentor-nickname"
                      className="inline-flex max-w-full items-center gap-1 rounded-full border border-white/25 bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-md"
                    >
                      <Quote className="h-3 w-3 shrink-0" />
                      <span className="truncate">{nickname}</span>
                    </span>
                  ) : null}
                </div>
              </MentorPhotoLarge>
            </div>

            <div className="space-y-5 px-5 pt-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:px-7 sm:pt-8 sm:pb-8">
              {mentor.role ? (
                <div className="flex items-center gap-2.5 rounded-2xl border border-line/70 bg-ink/40 px-3 py-2.5">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-cyan/15 text-cyan-soft">
                    <Sparkles className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">Role / Tagline</p>
                    <p className="mt-0.5 break-words text-sm font-medium text-mint-soft">{mentor.role}</p>
                  </div>
                </div>
              ) : null}

              {(mentor.batch || showDepartment) ? (
                <div className={`grid gap-3 ${showDepartment ? 'grid-cols-2' : 'grid-cols-1'}`}>
                  {mentor.batch ? (
                    <div className="rounded-2xl border border-line/70 bg-ink/40 px-3 py-2.5">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">Batch</p>
                      <p className="mt-0.5 break-words text-sm font-semibold text-fg">{mentor.batch}</p>
                    </div>
                  ) : null}
                  {showDepartment ? (
                    <div className="rounded-2xl border border-line/70 bg-ink/40 px-3 py-2.5">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">Department</p>
                      <p className="mt-0.5 break-words text-sm font-semibold uppercase text-fg">
                        {departmentLabel(mentor.department)}
                      </p>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>,
    document.body
  )
}
