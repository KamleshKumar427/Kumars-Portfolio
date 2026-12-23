import { MathUtils, Vector3, type Matrix4 } from 'three'
import type { Boid } from './boids'
import type { KoiConfig } from './koiConfig'

const { smoothstep } = MathUtils

/** Allocated once per slot in the grain mesh. Only one mouth can take a grain. */
export function createPellet() {
  return {
    pos: new Vector3(),
    vel: new Vector3(),
    active: false,
    landed: false,
    lead: false,
    age: 0,
    size: 1,
    taken: false,
  }
}

export type Pellet = ReturnType<typeof createPellet>

export function scatter(p: Pellet, x: number, z: number, lead: boolean) {
  const angle = Math.random() * Math.PI * 2
  const dx = Math.cos(angle), dz = Math.sin(angle)
  const radius = lead ? 0 : 0.06 + Math.random() * 0.13
  const speed = lead ? 0 : 0.34 + Math.random() * 0.68
  p.pos.set(x + dx * radius, lead ? 0.23 : 0.30 + Math.random() * 0.24, z + dz * radius)
  p.vel.set(dx * speed, -0.9, dz * speed)
  p.active = true
  p.landed = false
  p.lead = lead
  p.age = 0
  p.size = 1
  p.taken = false
}

/** Return true once per drop, when its first grain breaks the surface. */
export function drift(p: Pellet, dt: number, time: number, lifetime: number) {
  if (!p.active || p.taken) return false
  p.age += dt
  if (!p.landed) {
    p.vel.y -= 6.8 * dt
    p.pos.addScaledVector(p.vel, dt)
    if (p.pos.y > 0.02) return false
    p.pos.y = 0.02
    p.landed = true
    p.age = 0
    p.vel.multiplyScalar(0.38)
    p.vel.y = 0
    return p.lead
  }

  p.pos.addScaledVector(p.vel, dt)
  // Small cross-current after impact, with slightly different phases for
  // adjacent grains so a loose cluster keeps changing shape.
  p.pos.x += dt * (0.008 + 0.034 * Math.sin(1.7 * time))
  p.pos.z += dt * (0.007 + 0.023 * Math.cos(2.2 * time))
  p.vel.multiplyScalar(Math.exp(-3.5 * dt))
  // Drag arrests the fall below the film. Buoyancy returns the grain to
  // the surface, then the porous feed gradually takes on water.
  const sink = smoothstep(p.age, lifetime - 2, lifetime)
  p.pos.y = 0.016 - 0.135 * Math.exp(-4.6 * p.age) * Math.sin(12 * p.age)
    + 0.012 * Math.sin(time * 2.4) - 0.045 * smoothstep(p.age, 0.5, 6) - 0.55 * sink
  p.size = 1 - sink
  if (p.age >= lifetime) p.active = false
  return false
}

// Open just as the grain draws near and close around it while it slips in.
export function biteOpening(progress: number) {
  return smoothstep(progress, 0.05, 0.32) * (1 - smoothstep(progress, 0.49, 0.75))
}

const throat = new Vector3()
/** Return true at the end of a bite, once the grain is down. */
export function stepBite(b: Boid, lips: Vector3, pose: Matrix4, dt: number, cfg: KoiConfig) {
  // Two snouts can approach the same grain. Only the first one to reach
  // it may take it, and only after the grain has broken the water.
  if (!b.bite) {
    const target = b.target
    if (!target?.landed || target.taken || b.lift <= 0.68 || b.depth > 0.14) return false
    if (Math.hypot(lips.x - target.pos.x, lips.z - target.pos.z) >= cfg.radii.eat) return false
    target.taken = true
    b.bite = target
  }
  const { bite: p, progress } = b
  // Draw the grain to the moving lips. Keep it whole until it reaches them.
  const pull = smoothstep(progress, 0.13, 0.5)
  throat.set(0, -0.008, 0.55).applyMatrix4(pose)
  const intake = smoothstep(progress, 0.43, 0.69)
  throat.lerp(lips, 1 - intake)
  p.pos.lerp(throat, 1 - Math.exp(-dt * 26 * pull))
  p.size = 1 - smoothstep(progress, 0.52, 0.72)
  if (progress >= 0.72) p.active = false
  b.progress += dt / cfg.biteDuration
  if (b.progress >= 1) {
    p.taken = false
    b.bite = null
    b.progress = 0
    return true
  }
  return false
}

/** Prefer a grain ahead of the snout over one underneath the belly. */
export function nearestGrain(pellets: Pellet[], position: Vector3, heading: number, reach: number, cfg: KoiConfig) {
  const x = position.x + Math.sin(heading) * reach
  const z = position.z + Math.cos(heading) * reach
  let best: Pellet | null = null
  let distance = Infinity
  for (const p of pellets) {
    if (!p.active || p.taken || p.age >= cfg.pelletLifetime - 2) continue
    const d = (x - p.pos.x) ** 2 + (z - p.pos.z) ** 2
    if (d < distance) {
      distance = d
      best = p
    }
  }
  return best
}
