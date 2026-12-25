import { useEffect, useState } from 'react'

/**
 * When tabs may move on by themselves (the Projects tabs and the hero's
 * drawings), so a visitor who never touches them still sees them all. A bar on
 * the active tab fills, and the tab's owner shows the next one when it's full.
 * It waits whenever someone could be reading or deciding: while the section is
 * mostly off screen, while the pointer is over whatever carries `hold`, while
 * the browser tab is hidden.
 * Hovering a tab opens it; clicking, or moving the keyboard focus into `hold`,
 * is a choice, so the tabs stop moving on their own after that. Otherwise what
 * has the focus would be taken away. Reduced motion: no auto-advance at all.
 */
export function useTabAutoplay(sectionRef: React.RefObject<HTMLElement | null>) {
  const [inView, setInView] = useState(false)
  const [hovering, setHovering] = useState(false)
  const [stopped, setStopped] = useState(false)
  const [reduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    const onVis = () => setVisible(document.visibilityState === 'visible')
    document.addEventListener('visibilitychange', onVis)
    const el = sectionRef.current
    const io = el ? new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.35 }) : null
    if (el && io) io.observe(el)
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      io?.disconnect()
    }
  }, [sectionRef])

  const enabled = !stopped && !reduced
  const running = enabled && inView && !hovering && visible
  const hold = {
    onPointerEnter: (e: React.PointerEvent) => e.pointerType === 'mouse' && setHovering(true),
    onPointerLeave: (e: React.PointerEvent) => e.pointerType === 'mouse' && setHovering(false),
    onFocus: () => setStopped(true),
  }
  return { enabled, running, hold, stop: () => setStopped(true) }
}
