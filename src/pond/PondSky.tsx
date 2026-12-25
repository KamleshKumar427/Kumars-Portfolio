import { useEffect, useRef, useState, type RefObject } from 'react'
import { clockFace, orbHour } from './daylight'

type Props = {
  orb: RefObject<HTMLDivElement | null>
  hour: RefObject<number>
  /** The pond has filled the screen and the koi have introduced themselves. */
  arrived: boolean
  /** There is no live water to mirror the sun, so it has to be drawn here. */
  drawn: boolean
  hold: (hour: number) => void
  turn: () => void
}

const hintMs = 12_000

/**
 * The handle on the sun that lies mirrored in the pond, and on the moon at
 * night. The water shader paints both; this is what a hand can take hold of.
 * Pull it across and the day goes with it. Press it and it sets by itself.
 */
export function PondSky({ orb, hour, arrived, drawn, hold, turn }: Props) {
  const grip = useRef<{ x: number; left: number; moved: boolean; leaving: boolean } | null>(null)
  // Arrows and a word beside it, until it has been moved or there was time to read them.
  const [hint, setHint] = useState(true)

  useEffect(() => {
    if (!arrived) return
    const id = window.setTimeout(() => setHint(false), hintMs)
    return () => window.clearTimeout(id)
  }, [arrived])

  function letGo() {
    const held = grip.current
    grip.current = null
    orb.current!.toggleAttribute('data-held', false)
    return held
  }

  function send() {
    setHint(false)
    turn()
  }

  return (
    <div ref={orb} className="pond-orb" data-hint={(arrived && hint) || undefined} data-drawn={drawn || undefined}>
      <button type="button" aria-label="Turn day into night, or night into day"
        onPointerDown={event => {
          if (event.button !== 0) return
          event.currentTarget.setPointerCapture(event.pointerId)
          const el = orb.current!
          grip.current = { x: event.clientX, left: el.offsetLeft, moved: false, leaving: false }
        }}
        onPointerMove={event => {
          const held = grip.current
          if (!held) return
          const across = event.clientX - held.x
          if (!held.moved && Math.abs(across) < 4) return
          held.moved = true
          orb.current!.toggleAttribute('data-held', true)
          setHint(false)
          const { clientWidth, clientHeight } = orb.current!.offsetParent!
          const to = orbHour(hour.current, (held.left + across) / clientWidth, clientWidth / clientHeight)
          held.leaving = to.leaving
          hold(to.hour)
        }}
        onPointerUp={() => {
          const held = letGo()
          // Let go at the far side and it slips out of the water, as the day would.
          if (held && (!held.moved || held.leaving)) send()
        }}
        onPointerCancel={letGo}
        // Only the keyboard and assistive tools: a pointer has been answered above.
        onClick={event => { if (event.detail === 0) send() }} />
      <span className="pond-orb-word" aria-hidden="true"><span /><time /></span>
      <input type="range" className="sr-only" aria-label="Time of day in the pond" min={0} max={1430} step={10} defaultValue={720}
        aria-valuetext={clockFace(12).time} onChange={event => { setHint(false); hold(Number(event.target.value) / 60) }} />
    </div>
  )
}
