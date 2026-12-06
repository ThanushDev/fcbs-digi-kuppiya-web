import React from 'react'
import logoSrc from '../../assets/logo.png'

/** Real FCBS Digi Kuppiya logo. */
export function LogoMark({ className = 'h-9 w-9' }) {
  return (
    <img
      src={logoSrc}
      alt="FCBS Digi Kuppiya logo"
      className={`${className} object-contain`}
      aria-hidden="true"
    />
  )
}
