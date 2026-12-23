import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'
import { clockFace, dayParts, dayStart, onLine } from './daylight'

type Props = {
  sky: RefObject<HTMLDivElement | null>
  hour: RefObject<number>
  playing: boolean
  /** The pond has filled the screen and the koi have introduced themselves. */
  arrived: boolean
  togglePlay: () => void
  hold: (hour: number) => void
  goTo: (hour: number, round?: boolean) => void
}

const hintMs = 12_000
// The sun's way over the pond, one day from left to right, 24 by 2.
const arc = Array.from({ length: 97 }, (_, i) => `${i / 4} ${(1 + Math.cos((dayStart + i / 4) * Math.PI / 12)).toFixed(3)}`).join('L')

/**
 * The sky from before dawn to the end of the night. The sun climbs over the
 * horizon, stands high at noon and sinks again, and the moon carries on below.
 * Press a word, or any place on the line, and the sun travels there. Or drag it.
 */
export function PondSky({ sky, hour, playing, arrived, togglePlay, hold, goTo }: Props) {
  const grip = useRef<{ x: number; hour: number; moved: boolean } | null>(null)
  // Arrows beside the sun, until the visitor has moved it or had time to see them.
  const [hint, setHint] = useState(true)

  useEffect(() => {
    if (!arrived) return
    const id = window.setTimeout(() => setHint(false), hintMs)
    return () => window.clearTimeout(id)
  }, [arrived])

  function travelTo(to: number, round = false) {
    setHint(false)
    goTo(to, round)
  }

  function drag(event: PointerEvent<HTMLElement>) {
    const held = grip.current
    if (!held) return
    const across = event.clientX - held.x
    if (!held.moved && Math.abs(across) < 4) return
    held.moved = true
    setHint(false)
    hold(held.hour + 24 * across / event.currentTarget.clientWidth)
  }

  const label = `${playing ? 'Pause' : 'Play'} the pond’s day`
  return (
    <>
      <div ref={sky} className="pond-sky" data-hint={(arrived && hint) || undefined}>
        <div className="pond-arc" title="Drag the sun"
          onPointerDown={event => {
            if (event.button !== 0) return
            event.currentTarget.setPointerCapture(event.pointerId)
            grip.current = { x: event.clientX, hour: onLine(hour.current), moved: false }
          }}
          onPointerMove={drag}
          onPointerUp={event => {
            const box = event.currentTarget.getBoundingClientRect()
            if (grip.current && !grip.current.moved) travelTo(dayStart + 24 * (event.clientX - box.left) / box.width)
            grip.current = null
          }}
          onPointerCancel={() => { grip.current = null }}>
          <svg viewBox="0 0 24 2" preserveAspectRatio="none" fill="none" aria-hidden="true">
            <path className="pond-horizon" d="M0 1h24" />
            <path className="pond-way" d={`M${arc}`} />
          </svg>
          <span className="pond-sun" aria-hidden="true"><i /><i /></span>
        </div>
        <div className="pond-parts">
          {dayParts.map(part => (
            <button key={part.name} type="button" aria-pressed={false} onClick={() => travelTo(part.hour, true)}>{part.name}</button>
          ))}
        </div>
        <input type="range" className="sr-only" aria-label="Time of day in the pond" min={dayStart * 60} max={dayStart * 60 + 1430} step={10} defaultValue={720}
          aria-valuetext={clockFace(12).time} onChange={event => { setHint(false); hold(Number(event.target.value) / 60) }} />
      </div>
      <button type="button" className="pond-play" aria-label={label} title={label} onClick={togglePlay}>
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          {playing ? <path d="M8 6.5h2.6v11H8zm5.4 0H16v11h-2.6z" /> : <path d="M8.5 6v12l9.5-6z" />}
        </svg>
      </button>
    </>
  )
}
