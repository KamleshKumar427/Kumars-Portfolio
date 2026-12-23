/**
 * ════════════════════════════════════════════════════════════════
 *  BOIDS · emergent koi schooling (CPU, 2D on the water plane).
 *
 *  Each fish sums weighted steering forces, clamps to maxForce, then
 *  integrates. Behavior is driven by weights only — no keyframed tracks:
 *    · separation — avoid crowding neighbours (→ nudging at the food)
 *    · cohesion   — drift toward the local group centre (loose school)
 *    · alignment  — match neighbours' heading (believable schooling)
 *    · wander     — smoothly-steered randomness (dominant when idle)
 *    · seek+arrive— accelerate toward food, ease in on arrival (when fed)
 *    · bounds     — soft containment inside the pond circle
 *
 *  Per-fish randomized maxSpeed/phase keeps it alive & slightly chaotic.
 *  n ≤ 8 → the O(n²) neighbour loop is free; this stays at 60fps.
 * ════════════════════════════════════════════════════════════════
 */
import * as THREE from 'three'
import type { KoiConfig } from './koiConfig'
import { nearestGrain, type Pellet } from './feeding'
import { stepLeap, type Leap } from './leap'
import { waterAt } from './water/bedShape'

export type Boid = {
  pos: THREE.Vector3
  vel: THREE.Vector3
  heading: number
  yawRate: number
  maxSpeed: number
  phase: number
  bobPhase: number
  wanderAngle: number
  size: number
  length: number
  reach: number
  lift: number
  /** Distance below the surface, and where this fish means to be. */
  depth: number
  cruise: number
  /** Koi kick, then glide. 1 at full stroke, 0 while coasting. */
  gait: number
  stroke: number
  emerged: boolean
  nextRise: number
  target: Pellet | null
  bite: Pellet | null
  progress: number
  leap: Leap | null
}

const MAX_FORCE = 1.4
const MIN_SPEED = 0.12

// Leave the immediate approach clear for the nearest few snouts. The
// others still swim over but wait a little deeper outside the cluster.
function feedingRoom(b: Boid, boids: Boid[], target: Pellet, distance: number) {
  let ahead = 0
  for (const other of boids) {
    if (other === b) continue
    const gap = Math.hypot(other.pos.x - target.pos.x, other.pos.z - target.pos.z) - other.reach
    if (gap < 0.6 && (other.bite || gap < distance)) ahead++
  }
  return ahead < 3
}

// Module-scope scratch vectors — zero per-frame allocations.
const sep = new THREE.Vector3()
const coh = new THREE.Vector3()
const ali = new THREE.Vector3()
const wan = new THREE.Vector3()
const bnd = new THREE.Vector3()
const bank = new THREE.Vector3()
const seek = new THREE.Vector3()
const acc = new THREE.Vector3()
const diff = new THREE.Vector3()
const center = new THREE.Vector3()

function limit(v: THREE.Vector3, max: number) {
  const len = v.length()
  if (len > max && len > 0) v.multiplyScalar(max / len)
}

// The still and the live school open in this same arrangement. Steering,
// tail beats and swimming speeds diverge naturally once the scene is visible.
const openingSchool = [
  { x: 0.38, z: -0.68, heading: -1.18, size: 1.06 },
  { x: -0.56, z: 0.23, heading: 0.93, size: 0.98 },
  { x: 0.52, z: 0.18, heading: -2.34, size: 1.10 },
  { x: -0.18, z: 0.53, heading: 1.84, size: 0.92 },
  { x: -0.62, z: -0.10, heading: 1.12, size: 0.90 },
  { x: 0.05, z: -0.11, heading: -0.55, size: 1.02 },
  { x: 0.78, z: -0.20, heading: -1.90, size: 1.00 },
  { x: -0.12, z: -0.62, heading: 0.60, size: 1.04 },
]

/** Where the visitor's hand rests over the water, and how inviting it is. */
export type Lure = { x: number; z: number; pull: number }

/** The water under the opening text. Koi swim round it unless food lands there. */
export type Shade = { x: number; z: number; width: number; depth: number }

export function createBoids(cfg: KoiConfig): Boid[] {
  const boids: Boid[] = []
  for (let i = 0; i < cfg.fishCount; i++) {
    const start = openingSchool[i % openingSchool.length]
    boids.push({
      pos: new THREE.Vector3(start.x * cfg.swimHalfWidth, 0, cfg.swimCentre + start.z * cfg.swimHalfDepth),
      heading: start.heading,
      yawRate: 0,
      vel: new THREE.Vector3(Math.sin(start.heading), 0, Math.cos(start.heading)).multiplyScalar(
        cfg.swimSpeed * 0.5,
      ),
      maxSpeed: cfg.swimSpeed * (0.82 + Math.random() * 0.36),
      phase: Math.random() * Math.PI * 2,
      bobPhase: Math.random() * Math.PI * 2,
      wanderAngle: Math.PI / 2 - start.heading,
      size: start.size,
      length: 0,
      reach: 0,
      lift: 0,
      depth: 0.2 + 0.36 * (i % 4),
      cruise: 0.2 + 0.36 * (i % 4),
      gait: i * 1.7,
      stroke: 0.5,
      emerged: false,
      nextRise: 1.2 + i * 2.8,
      target: null,
      bite: null,
      progress: 0,
      leap: null,
    })
  }
  return boids
}

const place = new THREE.Vector3()
/** The water over the rock as the visitor sees it: from the pond to the page, then into the photograph. */
export function waterUnder(camera: THREE.Camera, aspect: number) {
  return (x: number, z: number) => {
    place.set(x, 0.02, z).project(camera)
    return waterAt((1 + place.x) / 2, (1 + place.y) / 2, aspect)
  }
}

/** How far a place is into water too shallow for a koi, 0 to 1, and the way out of it. */
export function shallows(cfg: KoiConfig, x: number, z: number, out: THREE.Vector3) {
  const lack = 1 - THREE.MathUtils.smoothstep(cfg.water(x, z), 0.05, 0.5)
  if (lack <= 0) return 0
  out.set(cfg.water(x + 0.25, z) - cfg.water(x - 0.25, z), 0, cfg.water(x, z + 0.25) - cfg.water(x, z - 0.25))
  // On the flat top there is no slope to follow. The pond is to the left.
  if (out.lengthSq() < 0.0004) out.set(-1, 0, 0)
  out.normalize()
  return lack
}

/** Advance the whole school one step (mutates boids in place). */
export function stepBoids(
  boids: Boid[],
  food: Pellet[],
  dt: number,
  cfg: KoiConfig,
  reduced: boolean,
  lure: Lure,
  text: Shade,
) {
  const { weights: w, radii: r } = cfg

  const swimDt = reduced ? dt * 0.5 : dt
  for (const b of boids) {
    if (b.leap) { stepLeap(b, swimDt); continue }
    sep.set(0, 0, 0)
    coh.set(0, 0, 0)
    ali.set(0, 0, 0)
    let sepCount = 0
    let cohCount = 0
    let aliCount = 0

    for (const o of boids) {
      if (o === b) continue
      const dist = b.pos.distanceTo(o.pos)
      // Fish at different depths can pass over one another.
      const level = 1 - THREE.MathUtils.smoothstep(Math.abs(b.depth - o.depth), 0.28, 0.8)
      if (dist < r.separation && dist > 0 && level > 0) {
        diff.copy(b.pos).sub(o.pos).multiplyScalar(level / (dist * dist))
        sep.add(diff)
        sepCount++
      }
      if (dist < r.cohesion) {
        coh.add(o.pos)
        cohCount++
      }
      if (dist < r.alignment) {
        ali.add(o.vel)
        aliCount++
      }
    }

    if (sepCount > 0) sep.divideScalar(sepCount)
    if (cohCount > 0) coh.divideScalar(cohCount).sub(b.pos)
    if (aliCount > 0) ali.divideScalar(aliCount)
    sep.y = 0
    coh.y = 0
    ali.y = 0

    // Wander: rotate the heading by a little noise, project a forward target.
    b.wanderAngle += (Math.random() - 0.5) * 1.6 * dt
    wan.set(Math.cos(b.wanderAngle), 0, Math.sin(b.wanderAngle))

    // Soft bounds: steer back toward centre as fish near the elliptical rim.
    bnd.set(0, 0, 0)
    const nx = b.pos.x / cfg.swimHalfWidth
    const nz = (b.pos.z - cfg.swimCentre) / cfg.swimHalfDepth
    const e = Math.hypot(nx, nz)
    if (e > 0.82) {
      center.set(-b.pos.x, 0, cfg.swimCentre - b.pos.z)
      if (center.lengthSq() > 0) center.normalize()
      bnd.copy(center).multiplyScalar((e - 0.82) / 0.18)
    }
    const tx = (b.pos.x - text.x) / text.width
    const tz = (b.pos.z - text.z) / text.depth
    const under = 1.25 - Math.hypot(tx, tz)
    if (under > 0) bnd.add(diff.set(tx * text.depth, 0, tz * text.width).normalize().multiplyScalar(3.4 * under))

    // Approach the nearest available grain nose first. Braking a head
    // length early leaves room for the mouth, even on a large koi.
    const target = b.bite ?? nearestGrain(food, b.pos, b.heading, b.reach, cfg)
    let distance = Infinity
    let facing = b.heading
    if (target) {
      diff.copy(target.pos).sub(b.pos)
      diff.y = 0
      distance = diff.length()
      if (distance > 0.001) facing = Math.atan2(diff.x, diff.z)
      else diff.set(Math.sin(b.heading), 0, Math.cos(b.heading))
    }
    const waiting = target !== null && !b.bite && !feedingRoom(b, boids, target, distance - b.reach)
    b.target = waiting ? null : target
    const gap = distance - b.reach - (waiting ? 0.86 : 0)
    const approach = 1 - THREE.MathUtils.smoothstep(gap, 0, r.arrive)
    const feeding = target !== null
    const free = waiting ? 1 : 1 - approach
    acc.set(0, 0, 0)
    acc.addScaledVector(sep, w.separation * (0.19 + 0.81 * free))
    acc.addScaledVector(coh, w.cohesion * (feeding ? 0.4 * free : 1))
    acc.addScaledVector(ali, w.alignment * (feeding ? 0.35 * free : 1))
    acc.addScaledVector(wan, w.wander * (feeding ? 0.18 * free : 1))
    if (feeding) {
      // Match a desired approach velocity instead of accelerating through
      // the food. Once suction starts, let the pellet travel the last gap.
      const speed = b.bite ? 0 : THREE.MathUtils.clamp(gap * 2.8, -0.5, b.maxSpeed * cfg.fedSpeedBoost)
      seek.copy(diff).normalize().multiplyScalar(speed).sub(b.vel)
      acc.addScaledVector(seek, cfg.foodAttraction)
    } else {
      acc.addScaledVector(bnd, w.bounds)
    }

    // A still hand over the water usually means food. The nearest few come
    // up to look and hang just short of it.
    let curious = 0
    if (!feeding && lure.pull > 0) {
      diff.set(lure.x - b.pos.x, 0, lure.z - b.pos.z)
      const away = diff.length()
      curious = lure.pull * (1 - THREE.MathUtils.smoothstep(away, 1.4, 3.8))
      const speed = THREE.MathUtils.clamp((away - b.reach - 0.3) * 0.9, -0.2, b.maxSpeed)
      seek.copy(diff).normalize().multiplyScalar(speed).sub(b.vel)
      acc.multiplyScalar(1 - 0.6 * curious).addScaledVector(seek, 1.5 * curious)
      if (curious > 0.3 && away < b.reach + 1.1) facing = Math.atan2(diff.x, diff.z)
    }

    // Turn along the rock before the nose touches it.
    const ahead = b.reach + 0.45
    const close = shallows(cfg, b.pos.x + Math.sin(b.heading) * ahead, b.pos.z + Math.cos(b.heading) * ahead, bank)
    if (close > 0 && !b.bite) acc.addScaledVector(bank, 4.5 * close)

    limit(acc, MAX_FORCE)
    b.vel.addScaledVector(acc, swimDt * 3)
    b.vel.y = 0
    b.gait += swimDt * (feeding ? 3.4 : 1.15 + 0.12 * b.size)
    b.stroke = feeding ? 1 : THREE.MathUtils.smoothstep(Math.sin(b.gait) + 0.35 * Math.sin(0.37 * b.gait), -0.35, 0.75)
    if (!feeding) b.vel.multiplyScalar(Math.exp(-swimDt * 0.55 * (1 - b.stroke)))
    limit(b.vel, b.maxSpeed * (feeding ? cfg.fedSpeedBoost : 1))
    if (!feeding && curious < 0.3 && b.vel.length() < MIN_SPEED) {
      // Keep moving, but lean the way it is being steered. Sent straight on, a
      // slow koi facing the bank would never turn back.
      const away = Math.atan2(acc.x, acc.z) - b.heading
      const lean = b.heading + THREE.MathUtils.clamp(Math.atan2(Math.sin(away), Math.cos(away)), -0.4, 0.4)
      b.vel.set(Math.sin(lean), 0, Math.cos(lean)).multiplyScalar(MIN_SPEED)
    }
    b.pos.addScaledVector(b.vel, swimDt)
    // Whatever drew it there, no koi slides up the stone.
    b.pos.addScaledVector(bank, 1.6 * swimDt * shallows(cfg, b.pos.x, b.pos.z, bank))

    // Follow the moving grain rather than the braking velocity at the
    // end of a turn. Wrap around +/- pi so a turn never spins the fish.
    const looking = curious > 0.3 && b.pos.distanceTo(seek.set(lure.x, b.pos.y, lure.z)) < b.reach + 1.1
    if (!looking && (!feeding || gap > 0.65)) facing = Math.atan2(b.vel.x, b.vel.z)
    const angle = b.bite ? 0 : facing - b.heading
    const turn = Math.atan2(Math.sin(angle), Math.cos(angle))
    // Ease the turn itself as well as the heading. When a neighbour takes
    // the last grain the school can peel away without snapping its tails.
    const yaw = THREE.MathUtils.clamp(6 * turn, -2.55, 2.55)
    b.yawRate = THREE.MathUtils.damp(b.yawRate, yaw, 10, swimDt)
    b.heading += b.yawRate * swimDt

    // Occasional staggered breaths while cruising, and a sustained rise
    // to feed. Reduced motion keeps the smaller, food-driven lift only.
    b.nextRise -= dt
    if (b.nextRise < -3.1) b.nextRise = 12 + Math.random() * 9
    const breath = reduced ? 0 : 1 - THREE.MathUtils.smoothstep(Math.abs(b.nextRise + 1.55), 0.4, 1.55)
    const rise = waiting ? 0 : Math.max(breath, b.bite ? 1 : approach)
    b.lift += (rise - b.lift) * (1 - Math.exp(-dt * (rise > b.lift ? 5 : 2.6)))

    // Drift between levels while cruising. Food and breath bring them up
    // early, so the head only tips once the body has reached the film.
    if (Math.random() < dt * 0.045) b.cruise = THREE.MathUtils.lerp(...cfg.cruise, Math.random())
    const surfacing = (feeding && distance < 4.5) || b.nextRise < 1.6
    const level = surfacing ? (waiting ? 0.34 : 0) : b.cruise * (1 - 0.75 * curious)
    b.depth += (level - b.depth) * (1 - Math.exp(-dt * (surfacing ? 2.6 : 0.55)))
  }
}
