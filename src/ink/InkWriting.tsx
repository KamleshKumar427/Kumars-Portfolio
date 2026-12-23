import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useIsDark } from '../hooks/useIsDark'
import { useReducedMotion } from '../hooks/useReducedMotion'
import type { InkGrains, InkState } from './grains'

type Props = {
  as?: 'h1' | 'h2'
  className: string
  /** The kanji the ink gathers into before it writes the line. */
  from: string
  /** Write as soon as the page opens, not when the heading scrolls in. */
  now?: boolean
  /** The line. Words in <em> are written in the seal red. */
  children: ReactNode
}

/**
 * A heading written by grains of ink. The real text is always in the page, for
 * reading, copying, search and screen readers. The grains stand in for it only
 * while they move, then hand back to the crisp letters and stop drawing.
 *
 * The canvas fills the nearest positioned ancestor. If the ink isn't ready by
 * the time the heading is on screen, or there is no WebGL, or the visitor
 * prefers less motion, the heading is simply there.
 */
export function InkWriting({ as: Tag = 'h2', className, from, now = false, children }: Props) {
  const heading = useRef<HTMLHeadingElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const ink = useRef<InkGrains | null>(null)
  const reduced = useReducedMotion()
  const [state, setState] = useState<'plain' | 'waiting' | InkState>(now && !reduced ? 'waiting' : 'plain')
  const isDark = useIsDark()

  useEffect(() => {
    const el = heading.current, surface = canvas.current, stage = surface?.parentElement?.closest<HTMLElement>('.ink-stage')
    if (reduced || !el || !surface || !stage) return
    let gone = false
    let started = false
    let resize: ResizeObserver | undefined
    const inSight = () => el.getBoundingClientRect().top < window.innerHeight - 120

    const begin = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || started || !ink.current) return
      started = true
      ink.current.write()
    }, { rootMargin: '0px 0px -120px 0px' })

    const prepare = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      prepare.disconnect()
      import('./grains').then(({ InkGrains }) => {
        if (gone) return
        ink.current = new InkGrains(surface, el, from, setState)
        // Never take away a heading someone may already be reading.
        started = now || inSight()
        if (now) ink.current.write()
        else setState(started ? 'resting' : 'waiting')
        begin.observe(el)
        let size = ''
        resize = new ResizeObserver(() => {
          const fresh = `${stage.offsetWidth} ${stage.offsetHeight}`
          if (size && size !== fresh) ink.current?.measure()
          size = fresh
        })
        resize.observe(stage)
      }).catch(() => setState('plain'))
    }, { rootMargin: '120% 0px' })
    prepare.observe(el)

    const point = (event: PointerEvent) => {
      const box = surface.getBoundingClientRect()
      return [event.clientX - box.left, event.clientY - box.top] as const
    }
    const move = (event: PointerEvent) => { if (started && event.pointerType !== 'touch') ink.current?.stir(...point(event)) }
    const tap = (event: MouseEvent) => {
      if (started && !(event.target as Element).closest('a, button')) ink.current?.drop(...point(event as PointerEvent))
    }
    stage.addEventListener('pointermove', move)
    stage.addEventListener('click', tap)
    return () => {
      gone = true
      prepare.disconnect()
      begin.disconnect()
      resize?.disconnect()
      stage.removeEventListener('pointermove', move)
      stage.removeEventListener('click', tap)
      ink.current?.dispose()
      ink.current = null
      setState('plain')
    }
  }, [reduced, from, now])

  useEffect(() => { ink.current?.colour() }, [isDark])

  return (
    <>
      <canvas ref={canvas} className="ink-grains" data-ink={state} aria-hidden="true" />
      <Tag ref={heading} className={`${className} ink-writing`} data-ink={state}>{children}</Tag>
    </>
  )
}
