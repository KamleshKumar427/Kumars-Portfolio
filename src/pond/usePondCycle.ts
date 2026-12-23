import { useCallback, useEffect, useRef, useState } from 'react'
import { clockFace, createLight, dayStart, lightAt, onLine, pace, partAt, travel, wrapHour, type Trip } from './daylight'

/** On arrival the sun runs a few hours ahead, so the visitor sees it and
 * the light move together. */
const greeting = { seconds: 4.5, hours: 3.6 }

/** Mid-morning or late evening, so the pond opens in the page's own theme
 * with the light already doing something. */
const openingHour = (dark: boolean) => (dark ? 22.6 : 9.4)

/** One clock drives the sun on its line, the lights and the water. Frame updates stay out
 * of React so a sunrise never restarts the school or the sound. */
export function usePondCycle(active: boolean, arrived: boolean, pageDark: boolean, reduced: boolean) {
  const sky = useRef<HTMLDivElement>(null)
  const hour = useRef(openingHour(pageDark))
  const light = useRef(createLight())
  const backdrop = useRef<HTMLDivElement>(null)
  const trip = useRef<Trip | null>(null)
  const greeted = useRef(0)
  const [choice, setChoice] = useState<'default' | 'playing' | 'paused'>('default')
  const playing = choice === 'playing' || (choice === 'default' && !reduced)

  const show = useCallback(() => {
    const { night } = lightAt(hour.current, light.current)
    if (backdrop.current) backdrop.current.style.opacity = String(night)
    const el = sky.current
    if (!el) return
    const { time, name } = clockFace(hour.current)
    const at = onLine(hour.current) - dayStart
    el.style.setProperty('--at', String(at / 24))
    el.style.setProperty('--high', String(-Math.cos(hour.current * Math.PI / 12)))
    el.style.setProperty('--night', String(night))
    // The moon slips out at the right end of the line and in again at the left.
    el.style.setProperty('--there', String(Math.min(1, 3 * at, 3 * (24 - at))))
    // On a trip the word it is going to lights up at once.
    const part = partAt(trip.current?.to ?? hour.current)
    el.querySelectorAll('.pond-parts button').forEach((word, i) => word.setAttribute('aria-pressed', String(i === part)))
    if (el.dataset.time === time) return
    el.dataset.time = time
    const range = el.querySelector('input')!
    range.value = String(60 * dayStart + 10 * Math.floor(6 * at + 1e-6))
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
    hour.current = Math.min(dayStart + 23.7, Math.max(dayStart + 0.3, at))
    setChoice('paused')
    show()
  }, [show])

  /** Send the sun along the line to another hour, through everything between.
   * Round the clock it may pass midnight, so dawn follows the night. */
  function goTo(to: number, round = false) {
    if (reduced) { hold(to); return }
    hour.current = onLine(hour.current)
    if (round) {
      const ahead = wrapHour(to - hour.current)
      to = hour.current + (ahead <= 13 ? ahead : ahead - 24)
    }
    trip.current = { to, speed: trip.current?.speed ?? (playing ? pace(hour.current) : 0) }
    setChoice('paused')
    show()
  }

  return {
    sky, light, hour, backdrop, playing, hold, goTo,
    togglePlay: () => { trip.current = null; setChoice(playing ? 'paused' : 'playing') },
  }
}
