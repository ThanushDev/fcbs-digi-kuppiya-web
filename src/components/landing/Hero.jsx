import React from 'react'
import { motion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'

import { scrollToId } from '../../lib/landing/data.js'
import { HeroSlogan } from './HeroSlogan.jsx'
import { HERO_HEADING_CLASS } from '../../lib/heroSlogans.js'

const EASE = [0.23, 1, 0.32, 1]

export function Hero({ onAuth, introDelay = 0 }) {
  const rise = (delay) => ({
    initial: { opacity: 0, y: 16 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.3, delay: introDelay + delay, ease: EASE },
  })

  return (
    <section id="top" className="relative isolate overflow-hidden pt-40 pb-28 sm:pt-48 sm:pb-36 lg:pt-56 lg:pb-44">
      <div className="mesh pointer-events-none absolute inset-0 -z-10" />
      <div className="grid-fade pointer-events-none absolute inset-0 -z-10" />

      <div className="mx-auto flex max-w-4xl flex-col items-center px-5 text-center sm:px-8">
        <motion.h1
          {...rise(0)}
          className={HERO_HEADING_CLASS}
        >
          <HeroSlogan />
        </motion.h1>

        <motion.p {...rise(0.06)} className="mt-7 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
          Lecture notes, past papers, GPA tracking and an AI study companion - everything your degree needs, in one calm place.
        </motion.p>

        <motion.div {...rise(0.12)} className="mt-10 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <button
            onClick={() => onAuth('register')}
            className="bg-brand group inline-flex items-center justify-center gap-2 rounded-xl px-7 py-3.5 text-[15px] font-semibold transition-[transform,filter] duration-150 hover:brightness-105 active:scale-[0.97]"
          >
            Create Account
            <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
          </button>
          <button
            onClick={() => scrollToId('tools')}
            className="glass inline-flex items-center justify-center rounded-xl px-7 py-3.5 text-[15px] font-semibold text-fg transition-[border-color,background-color] duration-150 hover:border-white/20"
          >
            Explore Tools
          </button>
        </motion.div>
      </div>
    </section>
  )
}
