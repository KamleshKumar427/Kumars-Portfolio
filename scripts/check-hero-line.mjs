#!/usr/bin/env node
// Fails if a line drawing (hero, Education) isn't one unbroken line from ground to ground, leaves
// its box, or doesn't put things back after its small move.
// Run: node scripts/check-hero-line.mjs
import assert from 'node:assert/strict'
import { drawings, GROUND, trace, WIDE } from '../src/hero/drawings.ts'

const N = 1100
for (const [name, { line, dot, lineMoves, dotMoves }] of Object.entries(drawings)) {
  assert.deepEqual([line[0], line.at(-1)], [[0, GROUND], [WIDE, GROUND]], `${name} must start and end on the ground`)
  const { x, y, length } = trace(line, N)
  const step = length / (N - 1)
  for (let i = 0; i < N; i++) {
    assert(x[i] >= -1 && x[i] <= WIDE + 1 && y[i] > 55 && y[i] < GROUND + 15, `${name} leaves its box at ${x[i]}, ${y[i]}`)
    if (i) assert(Math.hypot(x[i] - x[i - 1], y[i] - y[i - 1]) < step * 1.01, `${name} breaks at ${i}`)
    for (const t of [0, 1]) assert(Math.hypot(...lineMoves(x[i], y[i], t)) < 0.5, `${name} jumps at the ${t ? 'end' : 'start'} of its move`)
  }
  // Mid-move the line may bend but never kink.
  for (let t = 0.05; t < 1; t += 0.05) {
    let [mx, my] = [0, 0]
    for (let i = 0; i < N; i++) {
      const [nx, ny] = lineMoves(x[i], y[i], t)
      assert(Math.hypot(nx - mx, ny - my) < step * 0.7, `${name} kinks at ${x[i] | 0}, ${y[i] | 0} while it moves`)
      ;[mx, my] = [nx, ny]
    }
  }
  for (const t of [0, 1]) {
    const { x: dx, y: dy, open } = dotMoves(t)
    assert(Math.hypot(dx, dy) < 0.5 && Math.abs(open - 1) < 0.01, `${name}'s dot jumps at ${t}`)
  }
  assert(dot[0] > 0 && dot[0] < WIDE && dot[1] < GROUND, `${name}'s dot is off the drawing`)
}
console.log(`Hero line OK: ${Object.keys(drawings).join(', ')}`)
