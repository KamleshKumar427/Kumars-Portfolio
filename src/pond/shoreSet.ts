// Distances are in hero heights. The shader and the shoreline listener use
// the same set of crests and the same clock, including after a theme change.
export const shoreSet = {
  spacing: 0.68, speed: 0.115, stretch: 1.5, origin: 0.09, breaker: 0.78,
  bends: [[2.1, 6.7, 0.052], [-5.8, 13.4, 0.019], [4.1, 1.8, 0.047]],
  crosswind: 0.17,
} as const

// Match crestProfile in surfWaves.ts. Math.imul keeps the same low 32 bits
// as the unsigned multiplication on the GPU, including for negative slots.
export function arrivalAtCenter(slot: number, aspect: number) {
  let bits = (Math.imul(slot, 747796405) + 2891336453) >>> 0
  bits = Math.imul((bits >>> ((bits >>> 28) + 4)) ^ bits, 277803737) >>> 0
  bits ^= bits >>> 22
  const center = (slot + 0.13 + 0.74 * (bits & 65535) / 65535) * shoreSet.spacing
  const group = 0.5 + 0.5 * Math.cos(1.31 * slot + 0.62 * Math.sin(0.73 * slot) + 0.65)
  const energy = 0.07 + 0.48 * (bits >>> 16) / 65535 + 0.46 * group
  const across = aspect / Math.hypot(aspect, 1)
  let at = -(center + shoreSet.origin) / shoreSet.speed
  // Correct the straight-line arrival for the bowed front at the listener.
  // The bends are small. Five iterations put the splash within one frame.
  for (let i = 0; i < 5; i++) {
    const along = -shoreSet.origin - shoreSet.speed * at
    const bend = shoreSet.bends.reduce((sum, [x, y, width], j) =>
      sum + width * Math.sin(x * along + y * across + (j === 1 ? shoreSet.crosswind * at : 0)), 0)
    at = (bend - center - shoreSet.origin) / shoreSet.speed
  }
  const along = -shoreSet.origin - shoreSet.speed * at
  const wind = 0.13 * Math.sin(8.5 * across + 3.2 * along + 0.18 * at)
             + 0.08 * Math.cos(5.8 * along - 5.3 * across)
  return { at, strength: Math.max(0, Math.min(1, energy + wind)), broad: energy >= shoreSet.breaker }
}
