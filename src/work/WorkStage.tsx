import { useEffect, useLayoutEffect, useRef } from 'react'
import { gsap } from '@/lib/gsap'
import type { Scene } from './scenes'

/** How long a finished scene stays before the next one. */
const HOLD = 1.6

type Props = { scene: Scene; playing: boolean; /** returns true to be asked again shortly */ onDone: () => boolean }

/** Where a job's points are acted out, straight on the page. Decorative: the
 *  point says it all. Give it key={run}, so each play is a fresh one. */
export function WorkStage({ scene, playing, onDone }: Props) {
  const svg = useRef<SVGSVGElement>(null)
  const line = useRef<gsap.core.Timeline>(null)
  const done = useRef(onDone)
  useEffect(() => {
    done.current = onDone
  })

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        paused: true,
        onComplete: () => {
          if (done.current()) tl.play(tl.duration() - 0.5)
        },
      })
      scene.play(tl)
      tl.to({}, { duration: HOLD })
      line.current = tl
    }, svg)
    return () => ctx.revert()
  }, [scene])

  // Leaving the screen rewinds, so the scene starts over on every visit.
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) line.current?.progress(1, true)
    else if (playing) line.current?.play()
    else line.current?.pause(0)
  }, [scene, playing])

  return (
    <div className="work-stage" aria-hidden="true">
      <svg ref={svg} viewBox="9 4 282 214">
        {scene.art}
      </svg>
    </div>
  )
}
