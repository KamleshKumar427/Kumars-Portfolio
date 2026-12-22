import { useEffect, useRef, useState } from 'react'

const crossingMs = 24_000
const holdMs = 2_000
const switchMs = 1_200
const ease = (x: number) => x * x * (3 - 2 * x)

function crossing(from: number, to = 1 - from, manual = false) {
  return { from, to, manual, elapsed: 0 }
}

/** One clock drives the dial, the lights and the water. Keep frame updates
 * out of React so a sunrise never restarts the school or the sound. */
export function usePondCycle(active: boolean, pageDark: boolean, reduced: boolean) {
  const night = useRef(Number(pageDark))
  const ring = useRef<SVGCircleElement>(null)
  const backdrop = useRef<HTMLDivElement>(null)
  const leg = useRef(crossing(Number(pageDark)))
  const [dark, setDark] = useState(pageDark)
  const [mode, setMode] = useState<'default' | 'auto' | 'paused' | 'day' | 'night'>('default')
  const playing = mode === 'auto' || (mode === 'default' && !reduced)
  const selectedDark = mode === 'night' || (mode !== 'day' && dark)

  // Follow page theme changes until the visitor chooses a local setting.
  useEffect(() => {
    if (mode === 'default') leg.current = crossing(Number(pageDark))
  }, [pageDark, mode])

  useEffect(() => {
    let frame = 0
    let previous = performance.now()

    function tick(now: number) {
      const current = leg.current
      const { from, to, manual } = current
      const running = active && !document.hidden && (playing || (manual && mode !== 'paused'))
      const duration = manual ? switchMs : crossingMs
      if (running) current.elapsed = Math.min(duration, current.elapsed + Math.max(0, now - previous))
      previous = now
      // Give both full daylight and the pine reflections time to settle.
      const hold = manual ? 0 : holdMs
      const t = Math.min(1, Math.max(0, (current.elapsed - hold) / (duration - 2 * hold)))
      const value = from + (to - from) * ease(t)
      // Only the overlay needs a binary theme for text contrast.
      if ((value >= 0.5) !== (night.current >= 0.5)) setDark(value >= 0.5)
      night.current = value
      if (backdrop.current) backdrop.current.style.opacity = String(value)
      ring.current?.setAttribute('stroke-dashoffset', String(manual ? 0 : 1 - current.elapsed / duration))
      if (!running) return
      if (current.elapsed === duration) {
        if (!playing) return
        leg.current = crossing(to)
      }
      frame = requestAnimationFrame(tick)
    }

    function resume() {
      cancelAnimationFrame(frame)
      previous = performance.now()
      tick(previous)
    }
    resume()
    document.addEventListener('visibilitychange', resume)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', resume)
    }
  }, [active, mode, playing, pageDark, reduced])

  function toggleTheme() {
    const target = Number(!selectedDark)
    leg.current = crossing(night.current, target, true)
    if (reduced) leg.current.elapsed = switchMs
    setMode(target ? 'night' : 'day')
  }

  return {
    night, ring, backdrop, playing, dark, selectedDark, toggleTheme,
    togglePlay: () => setMode(playing ? 'paused' : 'auto'),
  }
}
