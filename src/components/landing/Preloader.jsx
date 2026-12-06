import React from 'react'
import { motion } from 'framer-motion'

const EASE = [0.23, 1, 0.32, 1]

export function Preloader() {
  return (
    <motion.div
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-ink"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3, ease: EASE }}
    >
      <div className="mesh pointer-events-none absolute inset-0 opacity-70" />

      <div className="relative">
        <div className="absolute inset-0 -m-6 rounded-full bg-mint/20 blur-2xl" />
        <svg viewBox="0 0 40 40" fill="none" className="relative h-20 w-20">
          <defs>
            <linearGradient id="dk-pre" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
              <stop stopColor="#22D3EE" />
              <stop offset="1" stopColor="#A855F7" />
            </linearGradient>
          </defs>
          <motion.path
            d="M20 2.5 35.2 11.25v17.5L20 37.5 4.8 28.75v-17.5L20 2.5Z"
            stroke="url(#dk-pre)"
            strokeWidth="1.8"
            strokeLinejoin="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.8, ease: EASE }}
          />
          <motion.path
            d="M11.5 24.5 20 16l8.5 8.5"
            stroke="url(#dk-pre)"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.45, delay: 0.55, ease: EASE }}
          />
          <motion.path
            d="M15 29h10"
            stroke="#34D399"
            strokeWidth="2"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.3, delay: 0.9, ease: EASE }}
          />
        </svg>
      </div>

      <motion.div
        className="relative mt-7 text-center"
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.5, ease: EASE }}
      >
        <p className="font-display text-lg font-semibold tracking-tight text-fg">FCBS Digi Kuppiya</p>
        <p className="mt-1 text-xs text-muted">Preparing your study space</p>
      </motion.div>

      <div className="relative mt-6 h-[3px] w-44 overflow-hidden rounded-full bg-white/10">
        <motion.div
          className="bg-brand h-full origin-left rounded-full"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 1.4, ease: [0.65, 0, 0.35, 1] }}
        />
      </div>
    </motion.div>
  )
}
