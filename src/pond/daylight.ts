/**
 * One day over the pond. `lightAt(hour)` is the only place that decides what
 * the light looks like, so the bed, the koi, the foam and the sky mirrored on
 * the surface always agree about the time. Loaded with the page, before the
 * 3D scene, so it does without Three.js.
 */
type Key = {
  hour: number
  /** Direct sun, already multiplied by its strength. */
  sun: string; sunlight: number
  /** Soft light from the whole sky. */
  sky: string; skylight: number
  /** The sky as the surface mirrors it: overhead, and near the sun. */
  zenith: string; glow: string
  /** How strongly that mirror shows. The eye opens up as the light goes. */
  mirror: number
  /** Colour of the water itself, over the shelf and down in the channel. */
  shallow: string; deep: string
  foam: string
  mist: number
  night: number
}

const day: Key[] = [
  { hour: 0, sun: '#000000', sunlight: 0, sky: '#5f7fae', skylight: 0.17, zenith: '#33507e', glow: '#5d7ba6', mirror: 15,
    shallow: '#16263a', deep: '#070f1e', foam: '#4d5f78', mist: 0, night: 1 },
  { hour: 4.4, sun: '#000000', sunlight: 0, sky: '#6480b4', skylight: 0.18, zenith: '#38507f', glow: '#6f7fae', mirror: 15,
    shallow: '#18283f', deep: '#081124', foam: '#52637e', mist: 0.25, night: 1 },
  { hour: 5.6, sun: '#ffa594', sunlight: 0.40, sky: '#a4aede', skylight: 0.40, zenith: '#7388c4', glow: '#ffb3b0', mirror: 10,
    shallow: '#4a6480', deep: '#1a3354', foam: '#b9adc4', mist: 0.9, night: 0.42 },
  { hour: 6.8, sun: '#ffc694', sunlight: 1.10, sky: '#c0d2ec', skylight: 0.52, zenith: '#a2c0e2', glow: '#ffd9b8', mirror: 6,
    shallow: '#6aa0a4', deep: '#1c5668', foam: '#f3dcd4', mist: 0.72, night: 0.06 },
  { hour: 9, sun: '#fff0d6', sunlight: 1.42, sky: '#cfe8f2', skylight: 0.52, zenith: '#b9dcec', glow: '#fff4e0', mirror: 2.6,
    shallow: '#5fc0b4', deep: '#045e6c', foam: '#f7f6ec', mist: 0.08, night: 0 },
  { hour: 12, sun: '#fffaf0', sunlight: 1.55, sky: '#d4eef6', skylight: 0.55, zenith: '#b4dcf0', glow: '#fffaf0', mirror: 2,
    shallow: '#5ec8bb', deep: '#02616e', foam: '#fbfbf4', mist: 0, night: 0 },
  { hour: 15.6, sun: '#ffe8bc', sunlight: 1.42, sky: '#d6e6e6', skylight: 0.5, zenith: '#b6d2de', glow: '#ffe6b8', mirror: 2.8,
    shallow: '#68bca8', deep: '#065a66', foam: '#fbf3e0', mist: 0, night: 0 },
  { hour: 17.7, sun: '#ffa347', sunlight: 1.28, sky: '#c3b9c4', skylight: 0.40, zenith: '#7f93c4', glow: '#ffb564', mirror: 7,
    shallow: '#7f9a80', deep: '#174b5c', foam: '#ffd9ac', mist: 0, night: 0.08 },
  { hour: 19, sun: '#ff6a34', sunlight: 0.42, sky: '#8c86b8', skylight: 0.28, zenith: '#4a5290', glow: '#ff8a5e', mirror: 12,
    shallow: '#4a5270', deep: '#152a4c', foam: '#c78f90', mist: 0, night: 0.5 },
  { hour: 20.4, sun: '#4a1c30', sunlight: 0.06, sky: '#6b78b4', skylight: 0.2, zenith: '#3b4a80', glow: '#8a6a92', mirror: 15,
    shallow: '#232f4e', deep: '#0c1630', foam: '#66688a', mist: 0, night: 0.9 },
  { hour: 21.8, sun: '#000000', sunlight: 0, sky: '#5f7fae', skylight: 0.17, zenith: '#33507e', glow: '#5d7ba6', mirror: 15,
    shallow: '#16263a', deep: '#070f1e', foam: '#4d5f78', mist: 0, night: 1 },
]

const colours = ['sun', 'sky', 'zenith', 'glow', 'shallow', 'deep', 'foam'] as const
const amounts = ['mirror', 'mist', 'night'] as const
type Colour = [number, number, number]
type Colours = Record<typeof colours[number], Colour>

/** Linear light from an sRGB hex. */
function linear(hex: string, strength: number) {
  return [1, 3, 5].map(i => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return strength * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  }) as Colour
}

const keys = [...day, { ...day[0], hour: 24 }].map(key => ({
  ...key,
  ...Object.fromEntries(colours.map(name => [name,
    linear(key[name], name === 'sun' ? key.sunlight : name === 'sky' ? key.skylight : 1)])) as Colours,
}))

export function createLight() {
  return {
    ...Object.fromEntries(colours.map(name => [name, [0, 0, 0]])) as Colours,
    /** Sideways travel of the sun's rays for each unit they fall, page axes (y up), pointing to the sun. */
    slope: [0, 0] as [number, number],
    mirror: 0, mist: 0, night: 0,
  }
}
export type PondLight = ReturnType<typeof createLight>

export const wrapHour = (hour: number) => ((hour % 24) + 24) % 24

export function lightAt(hour: number, out: PondLight) {
  const h = wrapHour(hour)
  const next = keys.findIndex(key => key.hour > h)
  const a = keys[next - 1], b = keys[next]
  const x = (h - a.hour) / (b.hour - a.hour)
  const t = x * x * (3 - 2 * x)
  for (const name of colours) for (let i = 0; i < 3; i++) out[name][i] = a[name][i] + (b[name][i] - a[name][i]) * t
  for (const name of amounts) out[name] = a[name] + (b[name] - a[name]) * t
  // Left to right, like the bead on the dial: the sun rises over the deep end,
  // leans over the top of the page at noon and sets behind the pines. Every
  // shadow in the pond follows it round.
  const path = Math.PI * Math.min(1, Math.max(0, (h - 5) / 15))
  out.slope[0] = -0.86 * Math.cos(path)
  out.slope[1] = 0.24 + 0.2 * Math.sin(path)
  return out
}

/** Hours per second. Time lingers at sunrise and sunset, when there is most to see. */
export function pace(hour: number) {
  return 0.5 * (1 + 0.45 * Math.cos((hour / 24) * 4 * Math.PI))
}

export type Trip = { to: number; speed: number }

/** One step toward another hour, for the sun and moon switch. It passes through
 * the whole sky on the way, slowest while the sun crosses the horizon, and can
 * be turned back at any point without a jolt. */
export function travel(trip: Trip, hour: number, seconds: number) {
  const left = trip.to - hour
  const cruise = 1.5 * (1 + 0.5 * Math.cos((hour / 24) * 4 * Math.PI))
  const wanted = Math.sign(left) * Math.min(cruise, 0.12 + 1.1 * Math.abs(left))
  trip.speed += (wanted - trip.speed) * (1 - Math.exp(-2.6 * seconds))
  const next = hour + trip.speed * seconds
  return Math.abs(left) < 0.02 || (trip.to - next) * left <= 0 ? trip.to : next
}

const phases = [[4.6, '夜', 'night'], [8, '暁', 'dawn'], [16.6, '昼', 'day'], [20.2, '夕', 'dusk'], [24, '夜', 'night']] as const
export function clockFace(hour: number) {
  const minutes = Math.floor(wrapHour(hour) * 6) * 10
  const h = Math.floor(minutes / 60)
  const [, kanji, name] = phases.find(([until]) => minutes / 60 < until)!
  return { time: `${String(h).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`, kanji, name }
}
