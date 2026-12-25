import { useEffect, useRef, useState, type RefObject } from 'react'
import { useIsDark } from '../hooks/useIsDark'
import { useReducedMotion } from '../hooks/useReducedMotion'
import type { DrawingId } from './drawings'
import { OneLine } from './oneLine'

type Place = {
  /** What the canvas covers: its size is watched, and the pointer plucks the line in it. */
  stage: RefObject<HTMLElement | null>
  canvas: RefObject<HTMLCanvasElement | null>
  /** The box the picture itself stands in. */
  box: RefObject<HTMLElement | null>
}

/** Keeps a line drawing on a canvas, in the page's colours and at its size.
 *  `whenSeen` writes it every time the picture's box comes into view; the CSS
 *  can hold one back with `--after`, in seconds. */
export function useOneLine({ stage, canvas, box }: Place, drawing: DrawingId, whenSeen = false) {
  const line = useRef<OneLine | null>(null)
  const [first] = useState(drawing)
  const reduced = useReducedMotion()
  const isDark = useIsDark()

  useEffect(() => {
    const area = stage.current, surface = canvas.current, frame = box.current
    if (!area || !surface || !frame) return
    const drawn = (line.current = new OneLine(surface, frame, first))
    let waiting = whenSeen && !reduced
    const seen = new IntersectionObserver((entries) => {
      const { isIntersecting, intersectionRatio } = entries[entries.length - 1]
      if (!isIntersecting) {
        waiting = true
        drawn.hide()
      } else if (waiting && intersectionRatio > 0.55) {
        waiting = false
        drawn.measure()
        drawn.write(Number(getComputedStyle(surface).getPropertyValue('--after')))
      }
    }, { threshold: [0, 0.6] })
    if (waiting) {
      drawn.hide()
      seen.observe(frame)
    } else if (!reduced) drawn.write()

    let size = ''
    const resize = new ResizeObserver(() => {
      const fresh = `${area.offsetWidth} ${area.offsetHeight}`
      if (size && size !== fresh) drawn.measure()
      size = fresh
    })
    resize.observe(area)
    const move = (event: PointerEvent) => {
      const { left, top } = surface.getBoundingClientRect()
      drawn.pluck(event.clientX - left, event.clientY - top)
    }
    if (!reduced) area.addEventListener('pointermove', move)
    // The theme change (ink/scatter.ts) needs the new colours at once.
    const recolour = () => drawn.colour()
    surface.addEventListener('recolour', recolour)
    return () => {
      seen.disconnect()
      resize.disconnect()
      area.removeEventListener('pointermove', move)
      surface.removeEventListener('recolour', recolour)
      drawn.dispose()
      line.current = null
    }
  }, [stage, canvas, box, first, reduced, whenSeen])

  useEffect(() => { line.current?.show(drawing, reduced) }, [drawing, reduced])
  useEffect(() => { line.current?.colour() }, [isDark])

  return line
}
