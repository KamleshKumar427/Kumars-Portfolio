/**
 * A koi leaving the water. It dips, drives up with its tail, and from the moment
 * its nose is out only gravity steers it. It lands nose first, sinks, levels out
 * and swims on. The whole path follows from the first moment, so a leap can be
 * checked for room before the koi commits to it.
 */
import { MathUtils } from 'three'
import type { Boid, Shade } from './boids'
import type { KoiConfig } from './koiConfig'

const { clamp, lerp, smoothstep } = MathUtils

export type Leap = {
  time: number
  /** Depth and speed it starts from, and the depth where its nose breaks the surface. */
  from: number
  speed: number
  edge: number
  /** Upward and forward speed as it leaves the water, and the speed it swims on with. */
  climb: number
  run: number
  after: number
  /** The way it faces now, and how far it swings round during the run-up. */
  heading: number
  turn: number
  /** Which way it twists in the air, to show its flank to the camera. */
  twist: number
  /** Whether the middle of the body is out of the water, and the push it gives landing. */
  out: boolean
  plunge: number
}

/** Softer than the real thing. At full gravity a jump this size is over in a blink. */
export const gravity = 13
const gather = 0.85
const settle = 0.8
const sink = 0.115
/** Half the width of the water below which a pond is a phone's. */
const narrow = 3

/** `pond` is half the width of the water. A narrow one, on a phone, gets a shorter hop. */
export function planLeap(b: Boid, pond: number, turn: number): Leap {
  const bold = clamp(0.35 + pond / 6, 0.6, 1)
  const edge = 0.30 * b.length
  // Clear the water by about three quarters of its own length.
  const climb = Math.sqrt(2 * gravity * (edge + (0.42 + 0.6 * bold) * b.length))
  return {
    time: 0, from: b.depth, speed: b.vel.length(), edge, climb, run: (0.7 + 0.95 * b.length) * bold, after: b.maxSpeed,
    heading: b.heading, turn, twist: Math.sin(b.heading + turn) > 0 ? -1 : 1, out: false, plunge: 0,
  }
}

export const flight = (leap: Leap) => 2 * leap.climb / gravity
export const leapSeconds = (leap: Leap) => gather + flight(leap) + settle

/** Depth (negative in the air), upward speed, forward speed and heading at one moment. */
export function leapAt({ from, speed, edge, climb, run, after, heading: start, turn }: Leap, time: number) {
  const air = 2 * climb / gravity
  const heading = start + turn * smoothstep(time, 0, 0.9 * gather)
  if (time < gather) {
    // Meet the launch in height and speed. The dip before it comes for free.
    const s = time / gather, swing = climb * gather
    return {
      depth: from * (1 + 2 * s) * (1 - s) ** 2 + edge * s * s * (3 - 2 * s) + swing * s * s * (1 - s),
      rise: (6 * s * (1 - s) * (from - edge) + swing * (3 * s * s - 2 * s)) / gather,
      pace: lerp(speed, run, s * s),
      heading,
    }
  }
  const t = time - gather
  if (t < air) return { depth: edge - climb * t + gravity * t * t / 2, rise: climb - gravity * t, pace: run, heading }
  const slow = Math.exp((air - t) / sink)
  return { depth: edge + climb * sink * (1 - slow), rise: -climb * slow, pace: lerp(after, run, Math.exp((air - t) / 0.28)), heading }
}

/** Nose up on the way out and down on the way in, a twist, and an arched back between. */
export function leapPose(leap: Leap) {
  const { rise } = leapAt(leap, leap.time)
  const t = (leap.time - gather) / flight(leap)
  const airborne = smoothstep(t, -0.05, 0.42) * (1 - smoothstep(t, 0.62, 1.15))
  return { pitch: -Math.atan2(rise, 0.55 * leap.climb), roll: 0.62 * leap.twist * airborne, arch: 0.36 * airborne }
}

/** Carry a leaping koi one step along its path. Nothing steers it until it is done. */
export function stepLeap(b: Boid, dt: number) {
  const leap = b.leap!
  leap.time += dt
  leap.plunge *= Math.exp(-14 * dt)
  const { depth, pace, heading } = leapAt(leap, leap.time)
  // It bends into the swing, like any other turn.
  if (dt > 0) b.yawRate += ((heading - b.heading) / dt - b.yawRate) * (1 - Math.exp(-12 * dt))
  b.heading = heading
  b.depth = depth
  b.vel.set(Math.sin(b.heading) * pace, 0, Math.cos(b.heading) * pace)
  b.pos.addScaledVector(b.vel, dt)
  b.lift *= Math.exp(-9 * dt)
  // Hard strokes to get out, a last shiver in the air.
  b.stroke += ((depth < 0 ? 0.25 : 1) - b.stroke) * (1 - Math.exp(-9 * dt))
  if (leap.time < leapSeconds(leap)) return
  b.leap = null
  // Drift back up to the others, or the koi that have leapt all end up on the bottom.
  b.cruise = 0.25 + 0.6 * Math.random()
  b.wanderAngle = Math.PI / 2 - b.heading
  b.nextRise = Math.max(b.nextRise, 8)
}

/** Height above the water moves a koi up the screen. This is how far, in water. */
const slant = 0.74

/** Whether a leap stays in the water, off the text and clear of the other koi. */
function hasRoom(b: Boid, leap: Leap, boids: Boid[], area: KoiConfig, text: Shade) {
  let { x, z } = b.pos, wasOut = false
  // The pond is an oval. A phone needs its corners too, and they are open water.
  const round = area.swimHalfWidth < narrow ? 5 : 2
  for (let time = 0; time < leapSeconds(leap); time += 0.1) {
    const { depth, pace, heading } = leapAt(leap, time)
    x += Math.sin(heading) * pace * 0.1
    z += Math.cos(heading) * pace * 0.1
    const seen = z - slant * Math.max(0, -depth)
    if (Math.abs(x / area.swimHalfWidth) ** round + Math.abs((seen - area.swimCentre) / area.swimHalfDepth) ** round > 1.08 ** round) return false
    if (Math.hypot((x - text.x) / text.width, (seen - text.z) / text.depth) < 1.05) return false
    if (area.water(x, z) < 0.45) return false
    // Never break the surface through another koi, or come down on its back.
    if (depth < 0 !== wasOut && boids.some(o => o !== b && o.depth < 0.9 && Math.hypot(o.pos.x - x, o.pos.z - z) < 0.38 * (b.length + o.length))) return false
    wasOut = depth < 0
  }
  return true
}

/** A koi with room to leap and the leap it should make, preferring one seen from the side. */
export function pickLeap(boids: Boid[], area: KoiConfig, text: Shade, last: number) {
  let best: { koi: number; leap: Leap } | null = null, most = 0
  boids.forEach((b, koi) => {
    if (koi === last || b.leap || b.target || b.bite || b.lift > 0.1 || Math.abs(b.yawRate) > 0.5) return
    for (const turn of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2]) {
      const side = (0.2 + Math.abs(Math.sin(b.heading + turn))) * (0.5 + Math.random())
      if (side <= most) continue
      const leap = planLeap(b, area.swimHalfWidth, turn)
      if (!hasRoom(b, leap, boids, area, text)) continue
      most = side
      best = { koi, leap }
    }
  })
  return best as { koi: number; leap: Leap } | null
}

/** Seconds from one take-off to the next. A phone has fewer koi and less room. */
function interval(pond: number) {
  if (pond >= narrow) return 2.3 + 0.4 * Math.random()
  return Math.random() < 0.3 ? 3.5 : 6.2 + 4 * Math.random()
}

export const airborne = (leap: Leap) => leap.time < gather + flight(leap)

/** Count down, then send up the next koi with room. The last one may still be
 * gliding down, but only one is ever on its way up or in the air. */
export function stepLeaps(clock: { wait: number; last: number }, boids: Boid[], area: KoiConfig, text: Shade, dt: number) {
  clock.wait -= dt
  if (clock.wait > 0 || boids.some(b => b.leap && airborne(b.leap))) return
  const pick = pickLeap(boids, area, text, clock.last)
  if (!pick) return
  boids[pick.koi].leap = pick.leap
  clock.last = pick.koi
  // Make up a little for time spent looking for room.
  clock.wait = interval(area.swimHalfWidth) + Math.max(-0.6, clock.wait)
}

/** How much of its shadow a koi has lifted off the bed and onto the water. */
export const clearance = (depth: number, length: number) => clamp((-0.26 * length - depth) / (0.3 * length), 0, 1)
