import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { gsap, ScrollTrigger } from '@/lib/gsap'

/** Start each page at the top, or at the section its address names
 *  (kamleshkumar.eu/#experience). Renders nothing. */
export function ScrollToTop() {
  const { pathname } = useLocation()

  useEffect(() => {
    window.scrollTo(0, 0)
    if (window.__lenis) window.__lenis.scrollTo(0, { immediate: true })
    ScrollTrigger.refresh()
    const section = document.getElementById(window.location.hash.slice(1))
    if (!section) return
    // A frame later, once the pinned pond has taken its full height.
    const frame = requestAnimationFrame(() => {
      section.scrollIntoView({ behavior: 'instant' })
      // An entry that hasn't faded in yet sits a little low.
      window.scrollBy({ top: -(Number(gsap.getProperty(section, 'y')) || 0), behavior: 'instant' })
    })
    return () => cancelAnimationFrame(frame)
  }, [pathname])

  return null
}
