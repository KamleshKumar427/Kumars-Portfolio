import { useCallback, useEffect, useRef, useState } from 'react'
import { clockFace, createLight, lightAt, pace, travel, wrapHour, type Trip } from './daylight'

const NOON = 12
const MIDNIGHT = 24
/** On arrival the sun runs a few hours ahead, so the visitor sees the dial and
 * the light move together. */
const greeting = { seconds: 4.5, hours: 3.6 }

/** Mid-morning or late evening, so the pond opens in the page's own theme
 * with the light already doing something. */
const openingHour = (dark: boolean) => (dark ? 22.6 : 9.4)

/** One clock drives the dial, the lights and the water. Frame updates stay out
 * of React so a sunrise never restarts the school or the sound. */
export function usePondCycle(active: boolean, arrived: boolean, pageDark: boolean, reduced: boolean) {
  const dial = useRef<HTMLDivElement>(null)
  const hour = useRef(openingHour(pageDark))
  const light = useRef(createLight())
  const backdrop = useRef<HTMLDivElement>(null)
  const trip = useRef<Trip | null>(null)
  const greeted = useRef(0)
  const [dark, setDark] = useState(pageDark)
  const [choice, setChoice] = useState<'default' | 'playing' | 'paused'>('default')
  const playing = choice === 'playing' || (choice === 'default' && !reduced)

  const show = useCallback(() => {
    const { night } = lightAt(hour.current, light.current)
    if (backdrop.current) backdrop.current.style.opacity = String(night)
    // On a trip the switch already shows where it is going.
    if (!trip.current) setDark(night >= 0.5)
    const el = dial.current
    if (!el) return
    const { time, kanji, name } = clockFace(hour.current)
    // Noon at the top, midnight at the bottom, sunrise and sunset level.
    el.style.setProperty('--turn', `${(wrapHour(hour.current) - 12) * 15}deg`)
    el.style.setProperty('--night', String(night))
    el.toggleAttribute('data-moving', trip.current !== null)
    if (el.dataset.time === time) return
    el.dataset.time = time
    el.querySelector('[data-clock]')!.textContent = time
    el.querySelector('[data-phase]')!.textContent = kanji
    const range = el.querySelector('input')!
    range.value = String(Number(time.slice(0, 2)) * 60 + Number(time.slice(3)))
    range.setAttribute('aria-valuetext', `${time}, ${name}`)
  }, [])

  // Follow page theme changes until the visitor chooses a local setting.
  useEffect(() => {
    if (choice === 'default') hour.current = openingHour(pageDark)
    show()
  }, [pageDark, choice, show])

  useEffect(() => {
    let frame = 0
    let previous = performance.now()
    function tick(now: number) {
      const dt = Math.min(0.1, Math.max(0, now - previous) / 1000)
      previous = now
      const running = trip.current
      if (running) {
        hour.current = travel(running, hour.current, dt)
        if (hour.current === running.to) trip.current = null
      } else if (playing) {
        let speed = pace(hour.current)
        if (arrived && greeted.current < greeting.seconds) {
          greeted.current += dt
          speed += 2 * greeting.hours / greeting.seconds * Math.sin(Math.PI * Math.min(1, greeted.current / greeting.seconds)) ** 2
        }
        hour.current = wrapHour(hour.current + speed * dt)
      }
      if (running || playing) show()
      frame = requestAnimationFrame(tick)
    }
    function resume() {
      cancelAnimationFrame(frame)
      previous = performance.now()
      if (active && !document.hidden) frame = requestAnimationFrame(tick)
    }
    resume()
    document.addEventListener('visibilitychange', resume)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', resume)
    }
  }, [active, arrived, playing, show])

  /** Hold the pond at one moment, as when the visitor drags the sun. */
  const hold = useCallback((at: number) => {
    trip.current = null
    hour.current = wrapHour(at)
    setChoice('paused')
    show()
  }, [show])

  /** Time runs forward, so night always arrives through a sunset. Pressed again
   * on the way, it turns back to where it came from. */
  function toggleTheme() {
    const on = trip.current
    if (on) {
      trip.current = { to: on.to - 12 * Math.sign(on.to - hour.current), speed: on.speed }
      setDark(!dark)
      return
    }
    hour.current = wrapHour(hour.current)
    let to = dark ? NOON : MIDNIGHT
    if (to <= hour.current) to += 24
    if (reduced) { hold(to); return }
    setChoice('paused')
    setDark(!dark)
    trip.current = { to, speed: playing ? pace(hour.current) : 0 }
  }

  return {
    dial, light, hour, backdrop, playing, dark, hold, toggleTheme,
    togglePlay: () => { trip.current = null; setChoice(playing ? 'paused' : 'playing') },
  }
}
