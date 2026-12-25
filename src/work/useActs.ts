import { useEffect, useRef, useState } from 'react'

/** Which point the stage is acting out. When the points come into view it
 *  plays each once, in order; pointing at one plays that one. Starts over on
 *  every visit. `show` goes on whatever holds the points, each marked
 *  data-act; `count` is how many of them can be seen. Where `stacked` matches,
 *  the stage is pinned above the points and plays the one being scrolled past. */
export function useActs(count: number, stacked: string) {
  const show = useRef<HTMLDivElement>(null)
  const [act, setAct] = useState({ at: 0, run: 0 })
  const [playing, setPlaying] = useState(false)
  const under = useRef(-1) // the point under the pointer
  const running = useRef(0) // the point whose scene hasn't finished
  const seenCount = useRef(count)
  useEffect(() => {
    seenCount.current = count
  }, [count])

  const play = (at: number) => {
    running.current = at
    setAct(({ run }) => ({ at, run: run + 1 }))
  }

  useEffect(() => {
    const el = show.current!
    const points = [...el.querySelectorAll('[data-act]')]
    // In Experience the row's link lies over the points, so the row listens.
    const area = el.closest<HTMLElement>('.work-row') ?? el
    const pinned = window.matchMedia(stacked)

    const seen = new IntersectionObserver(
      ([e]) => {
        if (e.intersectionRect.height >= Math.min(260, e.boundingClientRect.height * 0.6)) setPlaying(true)
        else if (!e.isIntersecting) {
          setPlaying(false)
          if (!pinned.matches) play(0)
        }
      },
      { threshold: Array.from({ length: 21 }, (_, i) => i / 20) },
    )
    seen.observe(el)

    // A line just below the middle of the screen: the last point above it is
    // being read. The root is everything above the line, so no flick can skip it.
    const read = new IntersectionObserver(
      () => {
        if (!pinned.matches) return
        const reached = points.filter((p) => p.getBoundingClientRect().top < window.innerHeight * 0.59)
        const at = Math.min(Math.max(reached.length, 1), seenCount.current) - 1
        setAct((act) => (act.at === at ? act : { at, run: act.run + 1 }))
      },
      { rootMargin: '99999px 0px -41% 0px' },
    )
    points.forEach((p) => read.observe(p))

    let wait = 0
    const point = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      clearTimeout(wait)
      wait = window.setTimeout(() => {
        const stack = e.type === 'pointerleave' ? [] : document.elementsFromPoint(e.clientX, e.clientY)
        const i = points.findIndex((p) => stack.includes(p))
        if (i >= 0 && i !== under.current && i !== running.current) play(i)
        under.current = i
      }, 90)
    }
    area.addEventListener('pointermove', point)
    area.addEventListener('pointerleave', point)
    return () => {
      seen.disconnect()
      read.disconnect()
      clearTimeout(wait)
      area.removeEventListener('pointermove', point)
      area.removeEventListener('pointerleave', point)
    }
  }, [stacked])

  /** On to the next point, once it is on screen. True while waiting for that. */
  const next = () => {
    running.current = -1
    const at = act.at + 1
    if (at >= count || under.current >= 0 || window.matchMedia(stacked).matches) return false
    const point = show.current!.querySelectorAll('[data-act]')[at]
    if (point.getBoundingClientRect().bottom > window.innerHeight) return true
    play(at)
    return false
  }
  return { show, act, playing, next, play }
}
