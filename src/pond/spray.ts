import { Vector3 } from 'three'
import { gravity } from './leap'

/** Water thrown up by a leaping koi. Each drop flies once, then waits for the next splash. */
export const createDrop = () => ({ pos: new Vector3(), vel: new Vector3(), size: 0 })
export type Drop = ReturnType<typeof createDrop>

/** Throw `count` drops from a point on the water. `out` and `up` are speeds, `carry` the koi's own. */
export function throwDrops(drops: Drop[], count: number, at: Vector3, out: number, up: number, carry: Vector3) {
  for (const d of drops) {
    if (d.size > 0) continue
    if (count-- <= 0) return
    const angle = Math.random() * Math.PI * 2, x = Math.cos(angle), z = Math.sin(angle)
    // Most drops are small and stay low. A few big ones go high.
    const force = Math.random()
    d.pos.set(at.x + 0.16 * x, Math.max(0.05, at.y), at.z + 0.16 * z)
    d.vel.set(x * out * (0.35 + Math.random()), up * (0.4 + 0.75 * force), z * out * (0.35 + Math.random())).addScaledVector(carry, 0.45)
    d.size = 0.0055 + 0.0125 * Math.random() ** 3
  }
}

export function stepDrop(d: Drop, dt: number) {
  d.vel.y -= gravity * dt
  d.pos.addScaledVector(d.vel, dt)
  if (d.pos.y < 0.02) d.size = 0
}
