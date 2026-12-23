import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'
import { clockFace } from './daylight'

type Props = {
  dial: RefObject<HTMLDivElement | null>
  hour: RefObject<number>
  playing: boolean
  dark: boolean
  /** The pond has filled the screen at least once. */
  arrived: boolean
  togglePlay: () => void
  hold: (hour: number) => void
}

const hintMs = 16_000

/**
 * A clock for one whole day. The line across it is the horizon: the sun comes
 * up on the left at six, stands over the pond at noon and goes down on the
 * right, and the moon passes underneath. Drag it to another hour. A press
 * without a drag stops or starts time.
 */
export function PondDial({ dial, hour, playing, dark, arrived, togglePlay, hold }: Props) {
  const grip = useRef<{ angle: number; hour: number; moved: boolean } | null>(null)
  const skipClick = useRef(false)
  // The note beside the dial goes once the visitor has turned it, or had time to read it.
  const [hint, setHint] = useState(true)

  useEffect(() => {
    if (!arrived) return
    const id = window.setTimeout(() => setHint(false), hintMs)
    return () => window.clearTimeout(id)
  }, [arrived])

  function angleAt(event: PointerEvent<HTMLElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    return Math.atan2(event.clientX - box.left - box.width / 2, box.top + box.height / 2 - event.clientY)
  }

  function drag(event: PointerEvent<HTMLButtonElement>) {
    const held = grip.current
    if (!held) return
    const angle = angleAt(event)
    const turn = Math.atan2(Math.sin(angle - held.angle), Math.cos(angle - held.angle))
    if (!held.moved && Math.abs(turn) < 0.1) return
    if (!held.moved) setHint(false)
    held.moved = true
    held.angle = angle
    held.hour += turn * 12 / Math.PI
    hold(held.hour)
  }

  const label = `${playing ? 'Pause' : 'Play'} the pond’s day`
  return (
    <div ref={dial} className="pond-dial" data-hint={(arrived && hint) || undefined} data-playing={playing || undefined}>
      <button type="button" aria-label={label} title={`${label}, or drag the ${dark ? 'moon' : 'sun'}`}
        onPointerDown={event => {
          event.currentTarget.setPointerCapture(event.pointerId)
          grip.current = { angle: angleAt(event), hour: hour.current, moved: false }
        }}
        onPointerMove={drag}
        onPointerUp={() => { skipClick.current = grip.current?.moved ?? false; grip.current = null }}
        onPointerCancel={() => { grip.current = null }}
        onClick={() => { if (!skipClick.current) togglePlay(); skipClick.current = false }}>
        <span className="pond-face" aria-hidden="true">
          <b data-clock />
          <span data-phase />
          <svg viewBox="0 0 12 12" fill="currentColor">
            {playing ? <path d="M2.5 1.5h2.4v9H2.5zm4.6 0h2.4v9H7.1z" /> : <path d="M2.8 1.2v9.6L10.6 6z" />}
          </svg>
        </span>
        <svg className="pond-orbit" viewBox="0 0 96 96" fill="none" aria-hidden="true">
          {/* A mark for every half hour of daylight, a star for every hour of night. */}
          <path className="pond-day-marks" pathLength="24" d="M7 48A41 41 0 0 1 89 48" />
          <path className="pond-night-marks" pathLength="12" d="M89 48A41 41 0 0 1 7 48" />
          <path className="pond-horizon" d="M17 48h62" />
          <g className="pond-bead"><g transform="translate(0 -4)">
            <g className="pond-nudge">
              <path transform="rotate(-29 48 48)" d="M50 6.6 45.6 11l4.4 4.4" />
              <path transform="rotate(29 48 48)" d="M46 6.6 50.4 11 46 15.4" />
            </g>
            <circle className="pond-knob" cx="48" cy="11" r="10.4" />
            <g className="pond-bead-sun">
              <circle cx="48" cy="11" r="3.7" />
              <path d="M48 3.6v1.6m0 11.6v1.6M40.6 11h1.6m11.6 0h1.6M42.8 5.8l1.1 1.1m8.2 8.2 1.1 1.1m0-10.4-1.1 1.1m-8.2 8.2-1.1 1.1" />
            </g>
            <path className="pond-bead-moon" d="M53.6 13.1A6.1 6.1 0 0 1 45.9 5.4a6.1 6.1 0 1 0 7.7 7.7Z" />
          </g></g>
        </svg>
      </button>
      <span className="pond-hint" aria-hidden="true">Drag the {dark ? 'moon' : 'sun'}</span>
      <input type="range" className="sr-only" aria-label="Time of day in the pond" min={0} max={1430} step={10} defaultValue={0}
        aria-valuetext={clockFace(0).time} onChange={event => { setHint(false); hold(Number(event.target.value) / 60) }} />
    </div>
  )
}
