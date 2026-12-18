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
 *  n ≤ 6 → the O(n²) neighbour loop is free; this stays at 60fps.
 * ════════════════════════════════════════════════════════════════
 */
import * as THREE from 'three'
import type { KoiConfig } from './koiConfig'

export type Boid = {
  pos: THREE.Vector3
  vel: THREE.Vector3
  heading: number
  maxSpeed: number
  phase: number
  bobPhase: number
  wanderAngle: number
  size: number
  /** Locked food id — fish stay on this pile until it is gone. */
  foodLock: number | null
}

export type FoodPoint = {
  id: number
  pos: THREE.Vector3
  amount: number
  bornAt: number
  /** Set when the first fish arrives; uneaten food fades after foodLifespanMs. */
  decayAt: number | null
}

const MAX_FORCE = 1.4
const MIN_SPEED = 0.12

// Module-scope scratch vectors — zero per-frame allocations.
const sep = new THREE.Vector3()
const coh = new THREE.Vector3()
const ali = new THREE.Vector3()
const wan = new THREE.Vector3()
const bnd = new THREE.Vector3()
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
]

export function createBoids(cfg: KoiConfig): Boid[] {
  const boids: Boid[] = []
  for (let i = 0; i < cfg.fishCount; i++) {
    const start = openingSchool[i % openingSchool.length]
    boids.push({
      pos: new THREE.Vector3(start.x * cfg.swimHalfWidth, 0, start.z * cfg.swimHalfDepth),
      heading: start.heading,
      vel: new THREE.Vector3(Math.sin(start.heading), 0, Math.cos(start.heading)).multiplyScalar(
        cfg.swimSpeed * 0.5,
      ),
      maxSpeed: cfg.swimSpeed * (0.82 + Math.random() * 0.36),
      phase: Math.random() * Math.PI * 2,
      bobPhase: Math.random() * Math.PI * 2,
      wanderAngle: Math.PI / 2 - start.heading,
      size: start.size,
      foodLock: null,
    })
  }
  return boids
}

function foodById(food: FoodPoint[], id: number | null): FoodPoint | null {
  if (id === null) return null
  return food.find((f) => f.id === id && f.amount > 0.02) ?? null
}

/** Pick the nearest active pile (used only when a fish has no lock). */
function bestFood(boid: Boid, food: FoodPoint[]): FoodPoint | null {
  let best: FoodPoint | null = null
  let bestDist = Infinity
  for (const f of food) {
    if (f.amount <= 0.02) continue
    const dist = boid.pos.distanceTo(f.pos)
    if (dist < bestDist) {
      bestDist = dist
      best = f
    }
  }
  return best
}

/** Advance the whole school one step (mutates boids in place). */
export function stepBoids(
  boids: Boid[],
  food: FoodPoint[],
  dt: number,
  cfg: KoiConfig,
  now: number,
) {
  const { weights: w, radii: r } = cfg

  for (const b of boids) {
    sep.set(0, 0, 0)
    coh.set(0, 0, 0)
    ali.set(0, 0, 0)
    let sepCount = 0
    let cohCount = 0
    let aliCount = 0

    for (const o of boids) {
      if (o === b) continue
      const dist = b.pos.distanceTo(o.pos)
      if (dist < r.separation && dist > 0) {
        diff.copy(b.pos).sub(o.pos).divideScalar(dist * dist)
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
    const nz = b.pos.z / cfg.swimHalfDepth
    const e = Math.hypot(nx, nz)
    if (e > 0.82) {
      center.copy(b.pos).multiplyScalar(-1)
      if (center.lengthSq() > 0) center.normalize()
      bnd.copy(center).multiplyScalar((e - 0.82) / 0.18)
    }

    // Seek + arrival toward food. Each fish locks onto one pile until it is gone —
    // a new click elsewhere does not steal fish mid-meal.
    seek.set(0, 0, 0)
    let target = foodById(food, b.foodLock)
    if (!target) {
      target = bestFood(b, food)
      b.foodLock = target?.id ?? null
    }
    const fed = target !== null
    if (target) {
      diff.copy(target.pos).sub(b.pos)
      diff.y = 0
      const d = diff.length()
      if (d < r.arrive && target.decayAt === null) {
        target.decayAt = now + cfg.foodLifespanMs
      }
      diff.normalize()
      const arriveScale = d < r.arrive ? Math.max(d / r.arrive, 0.25) : 1
      seek.copy(diff).multiplyScalar(arriveScale)
    } else {
      b.foodLock = null
    }

    // Weighted blend. When fed, wander/cohesion relax so the school converges.
    acc.set(0, 0, 0)
    acc.addScaledVector(sep, w.separation)
    acc.addScaledVector(coh, w.cohesion * (fed ? 0.4 : 1))
    acc.addScaledVector(ali, w.alignment * (fed ? 0.35 : 1))
    acc.addScaledVector(wan, w.wander * (fed ? 0.18 : 1))
    // A meal at the edge can draw fish out of their usual swimming area.
    if (!fed) acc.addScaledVector(bnd, w.bounds)
    if (fed) acc.addScaledVector(seek, cfg.foodAttraction)
    acc.y = 0

    limit(acc, MAX_FORCE)

    const maxSpeed = b.maxSpeed * (fed ? cfg.fedSpeedBoost : 1)
    b.vel.addScaledVector(acc, dt * 3)
    b.vel.y = 0
    limit(b.vel, maxSpeed)

    // Never fully stall — koi always glide a little.
    const speed = b.vel.length()
    if (speed < MIN_SPEED) {
      if (speed > 0) b.vel.multiplyScalar(MIN_SPEED / speed)
      else b.vel.set(Math.cos(b.wanderAngle), 0, Math.sin(b.wanderAngle)).multiplyScalar(MIN_SPEED)
    }

    b.pos.addScaledVector(b.vel, dt)
    b.pos.y = 0
  }
}
