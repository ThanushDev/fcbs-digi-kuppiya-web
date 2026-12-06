import React, { useEffect } from 'react'
import { motion } from 'framer-motion'
import { X } from 'lucide-react'

import { LogoMark } from './Logo.jsx'

const EASE = [0.23, 1, 0.32, 1]

export function AuthModal({ tab, onTab, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // Lock body scroll while the modal is open; restore on unmount/close.
  useEffect(() => {
    const html = document.documentElement
    const body = document.body
    html.style.overflow = 'hidden'
    body.style.overflow = 'hidden'
    return () => {
      html.style.overflow = ''
      html.style.overflowY = ''
      body.style.overflow = ''
      body.style.overflowY = ''
    }
  }, [])

  const isLogin = tab === 'login'

  return (
    <motion.div
      className="fixed inset-0 z-[90] flex items-center justify-center p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2, ease: EASE }}
    >
      <div className="absolute inset-0 bg-ink/75 backdrop-blur-md" onClick={onClose} />

      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={isLogin ? 'Sign in' : 'Create account'}
        initial={{ opacity: 0, y: 16, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.96 }}
        transition={{ duration: 0.24, ease: EASE }}
        className="glass relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-3xl bg-ink-2/85 p-6 shadow-[0_40px_100px_-30px_rgba(0,0,0,0.9)] sm:p-8"
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 grid h-9 w-9 place-items-center rounded-full text-muted transition-colors duration-150 hover:bg-white/5 hover:text-fg"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>

        <LogoMark className="h-10 w-10" />
        <h2 className="mt-5 font-display text-2xl font-bold tracking-tight text-fg">
          {isLogin ? 'Welcome back' : 'Join Digi Kuppiya'}
        </h2>
        <p className="mt-1.5 text-sm text-muted">
          {isLogin ? 'Sign in to pick up where you left off.' : 'Free for every FCBS undergraduate.'}
        </p>

        <div className="relative mt-6 grid grid-cols-2 rounded-xl border border-line bg-ink/60 p-1">
          {['login', 'register'].map((t) => (
            <button
              key={t}
              onClick={() => onTab(t)}
              className={`relative z-10 rounded-lg py-2 text-sm font-semibold transition-colors duration-150 ${tab === t ? 'text-ink' : 'text-muted hover:text-fg'}`}
            >
              {tab === t && (
                <motion.span
                  layoutId="auth-tab"
                  className="bg-brand absolute inset-0 -z-10 rounded-lg"
                  transition={{ duration: 0.22, ease: EASE }}
                />
              )}
              {t === 'login' ? 'Login' : 'Register'}
            </button>
          ))}
        </div>

        <form className="mt-6 flex flex-col gap-4" onSubmit={(e) => e.preventDefault()}>
          {!isLogin && <Field label="Full name" placeholder="Sanduni Perera" />}
          <Field label="University email" type="email" placeholder="sanduni@fcbs.ac.lk" />
          {!isLogin && <Field label="Student registration no." placeholder="FCBS/2022/0417" />}
          <Field label="Password" type="password" placeholder={isLogin ? 'Your password' : 'At least 8 characters'} />

          {isLogin && (
            <div className="-mt-1 flex justify-end">
              <a href="#" className="text-xs font-medium text-mint-soft hover:text-mint">
                Forgot password?
              </a>
            </div>
          )}

          <button
            type="submit"
            className="bg-brand mt-1 rounded-xl py-3 text-[15px] font-semibold transition-[transform,filter] hover:brightness-105 duration-150 active:scale-[0.98]"
          >
            {isLogin ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-muted">
          {isLogin ? 'New to Digi Kuppiya? ' : 'Already have an account? '}
          <button onClick={() => onTab(isLogin ? 'register' : 'login')} className="font-semibold text-mint-soft hover:text-mint">
            {isLogin ? 'Create an account' : 'Sign in'}
          </button>
        </p>
      </motion.div>
    </motion.div>
  )
}

function Field({ label, type = 'text', placeholder }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-muted">{label}</span>
      <input
        type={type}
        placeholder={placeholder}
        className="rounded-xl border border-line bg-ink/60 px-3.5 py-3 text-sm text-fg outline-none placeholder:text-subtle transition-[border-color,box-shadow] duration-150 focus:border-mint/60 focus:shadow-[0_0_0_3px_rgba(34,211,238,0.15)]"
      />
    </label>
  )
}
