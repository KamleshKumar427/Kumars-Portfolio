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
  /** How much of the pond the sun still finds between the trees. */
  reach: number
}

// The rock and the water keep their own colour all day. Warmth belongs to the
// sun alone, and only where it reaches: tint the sky, the water or the foam and
// the hour turns into a colour filter.
const day: Key[] = [
  { hour: 0, sun: '#000000', sunlight: 0, sky: '#5f7fae', skylight: 0.17, zenith: '#33507e', glow: '#5d7ba6', mirror: 15,
    shallow: '#16263a', deep: '#070f1e', foam: '#4d5f78', mist: 0, night: 1, reach: 0 },
  { hour: 4.4, sun: '#000000', sunlight: 0, sky: '#6480b4', skylight: 0.18, zenith: '#38507f', glow: '#6f7fae', mirror: 15,
    shallow: '#18283f', deep: '#081124', foam: '#52637e', mist: 0.25, night: 1, reach: 0 },
  { hour: 5, sun: '#000000', sunlight: 0, sky: '#93b0c6', skylight: 0.31, zenith: '#6a92b0', glow: '#b4c6d0', mirror: 9.5,
    shallow: '#356272', deep: '#0f3246', foam: '#93a5b2', mist: 0.32, night: 0.46, reach: 0.1 },
  { hour: 6.1, sun: '#ffc182', sunlight: 1.25, sky: '#b0cbdc', skylight: 0.40, zenith: '#94b9d0', glow: '#ebe5d6', mirror: 6.2,
    shallow: '#4f9095', deep: '#0e4c5c', foam: '#dcdfdc', mist: 0.42, night: 0.1, reach: 0.4 },
  { hour: 7.2, sun: '#ffdca8', sunlight: 1.42, sky: '#c2dbe8', skylight: 0.48, zenith: '#a9cfde', glow: '#f3ecdc', mirror: 4.2,
    shallow: '#5aaaa5', deep: '#095a66', foam: '#f0efe6', mist: 0.3, night: 0.01, reach: 0.72 },
  { hour: 9, sun: '#fff0d6', sunlight: 1.42, sky: '#cfe8f2', skylight: 0.52, zenith: '#b9dcec', glow: '#fff4e0', mirror: 2.6,
    shallow: '#5fc0b4', deep: '#045e6c', foam: '#f7f6ec', mist: 0.08, night: 0, reach: 1 },
  { hour: 12, sun: '#fffaf0', sunlight: 1.55, sky: '#d4eef6', skylight: 0.55, zenith: '#b4dcf0', glow: '#fffaf0', mirror: 2,
    shallow: '#5ec8bb', deep: '#02616e', foam: '#fbfbf4', mist: 0, night: 0, reach: 1 },
  { hour: 14.5, sun: '#fff6e4', sunlight: 1.50, sky: '#d4ebf3', skylight: 0.54, zenith: '#b4d9ec', glow: '#fff6e6', mirror: 2.2,
    shallow: '#5fc5b7', deep: '#035f6c', foam: '#fbfaf1', mist: 0, night: 0, reach: 1 },
  { hour: 16.3, sun: '#ffe6bd', sunlight: 1.45, sky: '#cbdfee', skylight: 0.48, zenith: '#a9cbe2', glow: '#f6ecd8', mirror: 3.4,
    shallow: '#5db4a9', deep: '#065463', foam: '#faf0dc', mist: 0, night: 0, reach: 0.8 },
  { hour: 17.3, sun: '#ffc57c', sunlight: 1.75, sky: '#b2cde0', skylight: 0.40, zenith: '#8fb6d0', glow: '#e9e0c6', mirror: 4.6,
    shallow: '#4b9590', deep: '#0a4656', foam: '#f3e0c2', mist: 0, night: 0, reach: 0.6 },
  { hour: 18.1, sun: '#ffae5e', sunlight: 1.36, sky: '#9cb9d0', skylight: 0.32, zenith: '#739cba', glow: '#d3cdb4', mirror: 6,
    shallow: '#387278', deep: '#0b3848', foam: '#d9c4a6', mist: 0, night: 0.05, reach: 0.44 },
  { hour: 18.9, sun: '#ff8a48', sunlight: 0.10, sky: '#8caac0', skylight: 0.285, zenith: '#5b84a2', glow: '#9db0b8', mirror: 9,
    shallow: '#2a5764', deep: '#0b2c3c', foam: '#8797a2', mist: 0, night: 0.3, reach: 0.06 },
  { hour: 19.8, sun: '#000000', sunlight: 0, sky: '#7794b2', skylight: 0.225, zenith: '#44688a', glow: '#6e8ca6', mirror: 12.5,
    shallow: '#1d3d50', deep: '#091f30', foam: '#61748a', mist: 0, night: 0.7, reach: 0 },
  { hour: 21.2, sun: '#000000', sunlight: 0, sky: '#5f7fae', skylight: 0.17, zenith: '#33507e', glow: '#5d7ba6', mirror: 15,
    shallow: '#16263a', deep: '#070f1e', foam: '#4d5f78', mist: 0, night: 1, reach: 0 },
]

const colours = ['sun', 'sky', 'zenith', 'glow', 'shallow', 'deep', 'foam'] as const
const amounts = ['mirror', 'mist', 'night', 'reach'] as const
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
    /** The sun or the moon mirrored in the pond: how far across it is, how high
     * it stands, and how clearly each of the two shows. */
    orb: { x: 0, high: 0, sun: 0, moon: 0 },
    mirror: 0, mist: 0, night: 0, reach: 0,
  }
}
export type PondLight = ReturnType<typeof createLight>

export const wrapHour = (hour: number) => ((hour % 24) + 24) % 24

/** The hours at which one leaves the water and the other comes in. */
const sunUp = 5.1, moonUp = 18.8

/** Where the reflection lies, from the top left corner. It rides a shallow arc
 * that keeps clear of the title: beside it on a wide pond, under it on a phone. */
export function orbPlace({ x, high }: PondLight['orb'], aspect: number) {
  return aspect > 0.8 ? { left: 0.08 + 0.81 * x, top: 0.52 - 0.24 * high } : { left: 0.13 + 0.74 * x, top: 0.52 - 0.16 * high }
}

/** The hour it is when the one now in the water is pulled to this place. It
 * stays in the water: the other one only comes once this one has gone. */
export function orbHour(hour: number, left: number, aspect: number) {
  const wide = aspect > 0.8, h = wrapHour(hour), isDay = h >= sunUp && h < moonUp
  const x = Math.min(0.97, Math.max(0.03, (left - (wide ? 0.08 : 0.13)) / (wide ? 0.81 : 0.74)))
  return { hour: wrapHour(isDay ? sunUp + x * (moonUp - sunUp) : moonUp + x * (24 - moonUp + sunUp)), leaving: x === 0.97 }
}

export function lightAt(hour: number, out: PondLight) {
  const h = wrapHour(hour)
  const next = keys.findIndex(key => key.hour > h)
  const a = keys[next - 1], b = keys[next]
  const x = (h - a.hour) / (b.hour - a.hour)
  const t = x * x * (3 - 2 * x)
  for (const name of colours) for (let i = 0; i < 3; i++) out[name][i] = a[name][i] + (b[name][i] - a[name][i]) * t
  for (const name of amounts) out[name] = a[name] + (b[name] - a[name]) * t
  // Left to right, like its reflection: the sun rises over the deep end,
  // leans over the top of the page at noon and sets behind the pines. Every
  // shadow in the pond follows it round.
  // It is up from about six to six.
  const path = Math.PI * (h < 9 ? Math.max(0, h - 5.8) / 12 : h < 12 ? (h - 5) / 15 : Math.min(1, 7 / 15 + (h - 12) * 8 / 93))
  out.slope[0] = -0.86 * Math.cos(path)
  out.slope[1] = 0.24 + 0.2 * Math.sin(path)
  const isDay = h >= sunUp && h < moonUp
  const since = isDay ? h - sunUp : wrapHour(h - moonUp), stays = isDay ? moonUp - sunUp : 24 - moonUp + sunUp
  const seen = Math.min(1, since / 0.7, (stays - since) / 0.7)
  out.orb.x = since / stays
  out.orb.high = Math.sin(Math.PI * out.orb.x)
  out.orb.sun = isDay ? seen : 0
  out.orb.moon = isDay ? 0 : seen
  return out
}

/** Hours per second. Time lingers at sunrise and sunset, when there is most to see. */
export function pace(hour: number) {
  return 0.5 * (1 + 0.45 * Math.cos((hour / 24) * 4 * Math.PI))
}

export type Trip = { to: number; speed: number }

/** One step toward another hour, when the sun is sent down or called up. It passes
 * through the whole sky on the way, slowest while the sun crosses the horizon, and can
 * be turned back at any point without a jolt. */
export function travel(trip: Trip, hour: number, seconds: number) {
  const left = trip.to - hour
  const cruise = 1.5 * (1 + 0.5 * Math.cos((hour / 24) * 4 * Math.PI))
  const wanted = Math.sign(left) * Math.min(cruise, 0.12 + 1.1 * Math.abs(left))
  trip.speed += (wanted - trip.speed) * (1 - Math.exp(-2.6 * seconds))
  const next = hour + trip.speed * seconds
  return Math.abs(left) < 0.02 || (trip.to - next) * left <= 0 ? trip.to : next
}

const phases = [[5, 'Night'], [7, 'Dawn'], [11.5, 'Morning'], [13, 'Noon'], [17, 'Afternoon'], [18.5, 'Sunset'], [20.5, 'Evening'], [24, 'Night']] as const
export function clockFace(hour: number) {
  // The nudge keeps 18:20 from rounding down to 18:10, where the arrow keys got stuck.
  const minutes = Math.floor(wrapHour(hour) * 6 + 1e-6) * 10
  const h = Math.floor(minutes / 60)
  const [, name] = phases.find(([until]) => minutes / 60 < until)!
  return { time: `${String(h).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`, name }
}
