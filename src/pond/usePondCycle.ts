import { useCallback, useEffect, useRef, useState } from 'react'
import { clockFace, createLight, lightAt, orbPlace, pace, travel, wrapHour, type Trip } from './daylight'

/** On arrival the sun runs a few hours ahead, so the visitor sees it and
 * the light move together. */
const greeting = { seconds: 4.5, hours: 3.6 }

/** Mid-morning or late evening, so the pond opens in the page's own theme
 * with the light already doing something. */
const openingHour = (dark: boolean) => (dark ? 22.6 : 9.4)

/** One clock drives the sun, the lights and the water. Frame updates stay out
 * of React so a sunrise never restarts the school or the sound. */
export function usePondCycle(active: boolean, arrived: boolean, pageDark: boolean, reduced: boolean) {
  const orb = useRef<HTMLDivElement>(null)
  const hour = useRef(openingHour(pageDark))
  const light = useRef(createLight())
  const backdrop = useRef<HTMLDivElement>(null)
  const trip = useRef<Trip | null>(null)
  const greeted = useRef(0)
  const [choice, setChoice] = useState<'default' | 'playing' | 'paused'>('default')
  const playing = choice === 'playing' || (choice === 'default' && !reduced)

  const show = useCallback(() => {
    const { night, orb: { sun, moon } } = lightAt(hour.current, light.current)
    if (backdrop.current) backdrop.current.style.opacity = String(night)
    const el = orb.current, pond = el?.offsetParent
    if (!el || !pond) return
    const { time, name } = clockFace(hour.current)
    const { left, top } = orbPlace(light.current.orb, pond.clientWidth / pond.clientHeight)
    el.style.setProperty('--left', `${100 * left}%`)
    el.style.setProperty('--top', `${100 * top}%`)
    el.style.setProperty('--sun', String(sun))
    el.style.setProperty('--moon', String(moon))
    el.toggleAttribute('data-moon', moon > 0)
    el.querySelector('.pond-orb-word > span')!.textContent = `Drag the ${moon > 0 ? 'moon' : 'sun'}`
    el.toggleAttribute('data-sent', Boolean(trip.current))
    if (el.dataset.time === time) return
    el.dataset.time = time
    el.querySelector('time')!.textContent = `${time} ${name}`
    const range = el.querySelector('input')!
    range.value = String(10 * Math.floor(6 * wrapHour(hour.current) + 1e-6))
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

  /** Send the sun down and wait for the moon, or the other way round, through
   * every hour between. */
  function turn() {
    const to = openingHour(light.current.orb.moon === 0)
    if (reduced) { hold(to); return }
    hour.current = wrapHour(hour.current)
    trip.current = { to: hour.current + wrapHour(to - hour.current), speed: trip.current?.speed ?? (playing ? pace(hour.current) : 0) }
    setChoice('paused')
    show()
  }

  return {
    orb, light, hour, backdrop, playing, hold, turn,
    togglePlay: () => { trip.current = null; setChoice(playing ? 'paused' : 'playing') },
  }
}
