import { useEffect, useRef } from 'react'

type Props = {
  /** The section it lives over. */
  within?: string
  className?: string
  /** How much of the way it moves each frame. 1 stays exactly under the pointer. */
  glide?: number
}

/**
 * A soft sumi ink-dab cursor, active only while the pointer is over the hero.
 * Follows the pointer with a whisper of lag (like a brush gliding), shrinks on
 * press, and hides the native cursor. Fine pointers only — touch/coarse devices
 * keep their normal behaviour untouched. The koi pond uses it to hold food.
 */
export function InkCursor({ within = 'hero', className = 'ink-cursor', glide = 0.5 }: Props) {
  const dabRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const hero = document.getElementById(within)
    const dab = dabRef.current
    if (!hero || !dab) return
    if (!window.matchMedia('(pointer: fine)').matches) return

    hero.classList.add('ink-cursor-on')

    let targetX = -100
    let targetY = -100
    let x = -100
    let y = -100
    let visible = false
    let raf = 0

    const loop = () => {
      // ease toward the pointer — small factor = subtle inky glide
      x += (targetX - x) * glide
      y += (targetY - y) * glide
      dab.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`
      raf = requestAnimationFrame(loop)
    }

    const onMove = (e: PointerEvent) => {
      targetX = e.clientX
      targetY = e.clientY
      dab.classList.toggle('is-over-control', Boolean((e.target as Element).closest('button, a, input, .pond-controls')))
      if (!visible) {
        visible = true
        // jump the dab to the pointer on first appearance (no glide-in from corner)
        x = targetX
        y = targetY
        dab.classList.add('is-visible')
      }
    }
    const onLeave = () => {
      visible = false
      dab.classList.remove('is-visible')
    }
    const onDown = () => dab.classList.add('is-pressed')
    const onUp = () => dab.classList.remove('is-pressed')

    hero.addEventListener('pointermove', onMove, { passive: true })
    hero.addEventListener('pointerleave', onLeave)
    hero.addEventListener('pointerdown', onDown, { passive: true })
    window.addEventListener('pointerup', onUp, { passive: true })
    raf = requestAnimationFrame(loop)

    return () => {
      hero.classList.remove('ink-cursor-on')
      hero.removeEventListener('pointermove', onMove)
      hero.removeEventListener('pointerleave', onLeave)
      hero.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onUp)
      cancelAnimationFrame(raf)
    }
  }, [within, glide])

  return <div ref={dabRef} className={className} aria-hidden="true" />
}
