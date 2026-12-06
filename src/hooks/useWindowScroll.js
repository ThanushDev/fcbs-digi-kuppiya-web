import { useEffect } from 'react'

// Shared scroll fix for landing-style pages.
// The global base CSS sets height:100% and overflow:hidden on html, body and #root.
// This hook overrides all three for the route's lifetime and restores on unmount.
export function useWindowScroll() {
  useEffect(() => {
    const html = document.documentElement
    const body = document.body
    const root = document.getElementById('root')
    const prevHtmlOverflow = html.style.overflow
    const prevBodyOverflow = body.style.overflow
    const prevRootOverflow = root ? root.style.overflow : ''
    const prevRootHeight = root ? root.style.height : ''
    html.style.overflow = 'visible'
    body.style.overflow = 'visible'
    if (root) {
      root.style.overflow = 'visible'
      root.style.height = 'auto'
    }
    return () => {
      html.style.overflow = prevHtmlOverflow
      body.style.overflow = prevBodyOverflow
      if (root) {
        root.style.overflow = prevRootOverflow
        root.style.height = prevRootHeight
      }
    }
  }, [])
}
export default useWindowScroll
