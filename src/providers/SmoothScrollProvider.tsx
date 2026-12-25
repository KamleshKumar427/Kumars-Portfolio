import { useEffect, type ReactNode } from 'react'
import Lenis from 'lenis'
import { gsap, ScrollTrigger } from '@/lib/gsap'
import { useReducedMotion } from '@/hooks/useReducedMotion'

declare global {
  interface Window {
    __lenis?: Lenis
  }
}

/**
 * Site-wide smooth scroll (Lenis) wired into GSAP's ticker so ScrollTrigger
 * stays in sync. Anchor links (#experience, #lab, …) glide via Lenis. Honors
 * prefers-reduced-motion: when reduced, native scrolling is used.
 */
export function SmoothScrollProvider({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion()

  useEffect(() => {
    if (reduced) return

    const lenis = new Lenis({
      lerp: 0.08, // slow, viscous glide
      wheelMultiplier: 0.9,
      smoothWheel: true,
    })
    window.__lenis = lenis

    lenis.on('scroll', ScrollTrigger.update)
    const onTick = (time: number) => lenis.raf(time * 1000)
    gsap.ticker.add(onTick)
    gsap.ticker.lagSmoothing(0)

    return () => {
      gsap.ticker.remove(onTick)
      lenis.destroy()
      window.__lenis = undefined
    }
  }, [reduced])

  // Smooth in-page anchor navigation (nav links, scroll cues).
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const anchor = (e.target as HTMLElement | null)?.closest('a[href^="#"]') as
        | HTMLAnchorElement
        | null
      if (!anchor) return
      const id = anchor.getAttribute('href')!.slice(1)
      const target = id ? document.getElementById(id) : document.body
      if (!target) return
      e.preventDefault()
      // The address names the section, so it can be shared, and the keyboard
      // carries on from there instead of from the link.
      history.replaceState(history.state, '', id === 'top' ? location.pathname : `#${id}`)
      target.tabIndex = -1
      target.focus({ preventScroll: true })
      // An entry that hasn't faded in yet sits a little low, and can't take
      // the keyboard until it is there.
      const low = Number(gsap.getProperty(target, 'y')) || 0
      const arrive = () => target.focus({ preventScroll: true })
      if (window.__lenis) window.__lenis.scrollTo(target, { offset: -low, onComplete: arrive })
      else target.scrollIntoView({ behavior: 'smooth' })
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [])

  return <>{children}</>
}
