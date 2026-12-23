#!/usr/bin/env node
// Walks the pond through a whole day and fails if the light ever jumps,
// goes out of range or disagrees with the clock. Run: node scripts/check-pond-light.mjs
import assert from 'node:assert/strict'
import { clockFace, createLight, lightAt, pace, travel, wrapHour } from '../src/pond/daylight.ts'
import { wakeLimits } from '../src/pond/koiConfig.ts'

const flat = light => [light.sun, light.sky, light.zenith, light.glow, light.shallow, light.deep, light.foam,
  light.slope, light.mirror / 15, light.mist, light.night].flat()
let before = flat(lightAt(0, createLight()))
for (let minute = 1; minute <= 24 * 60; minute++) {
  const now = flat(lightAt(minute / 60, createLight()))
  now.forEach((value, i) => {
    assert(Number.isFinite(value) && value >= -1 && value <= 2, `out of range at minute ${minute}`)
    // The sun swings back to the east unseen, at midnight.
    if (minute < 24 * 60) assert(Math.abs(value - before[i]) < 0.04, `the light jumps at minute ${minute}`)
  })
  assert(pace(minute / 60) > 0, 'time must always run forward')
  before = now
}
assert.equal(wrapHour(-1), 23)
assert.equal(lightAt(24, createLight()).night, 1)
assert.deepEqual(clockFace(23.99), { time: '23:50', kanji: '夜', name: 'night' })
assert.deepEqual([6, 12, 18, 0].map(h => clockFace(h).name), ['dawn', 'day', 'dusk', 'night'])

// The sun and moon switch: slow, always toward its goal, and it lands exactly.
function ride(from, to, turnBackAfter = Infinity) {
  const trip = { to, speed: 0 }
  let hour = from, seconds = 0
  while (hour !== trip.to) {
    if (seconds >= turnBackAfter) { trip.to = to - 12; turnBackAfter = Infinity }
    const next = travel(trip, hour, 1 / 60)
    assert(Math.abs(next - hour) < 0.05, 'the switch must not make time jump')
    hour = next
    seconds += 1 / 60
    assert(seconds < 25, 'the switch never arrives')
  }
  return seconds
}
for (const [from, to] of [[12, 24], [0, 12], [22.6, 36], [9.4, 24]]) {
  const seconds = ride(from, to)
  assert(seconds > 8 && seconds < 15, `${from} to ${to} took ${seconds.toFixed(1)}s`)
}
ride(12, 24, 4)
console.log(`Pond light: one full day, no jumps. Noon to midnight takes ${ride(12, 24).toFixed(1)}s.`)

// Wakes: whatever the rhythm of the frames, no ripple may grow by itself.
// Each step is a 2x2 matrix on [height, speed] for ripples of one curvature.
const steps = [0.12, 0.3, 0.45, 0.6, 0.75, 0.9, 1].map(x => x * wakeLimits.step)
for (let curve = 0.5; curve <= 8; curve += 0.5) {
  for (let n = 1; n <= 4; n++) {
    for (let code = 0; code < steps.length ** n; code++) {
      let [a, b, c, d] = [1, 0, 0, 1]
      for (let i = 0, rest = code; i < n; i++, rest = Math.floor(rest / steps.length)) {
        const s = steps[rest % steps.length], keep = 1 - wakeLimits.viscosity * curve
        const pull = [-s * curve * a + keep * c, -s * curve * b + keep * d];
        [a, b, c, d] = [a + s * pull[0], b + s * pull[1], pull[0], pull[1]]
      }
      const half = (a + d) / 2, det = a * d - b * c, root = half * half - det
      const growth = root >= 0 ? Math.abs(half) + Math.sqrt(root) : Math.sqrt(det)
      assert(growth <= 1, `uneven frames make ripples of curvature ${curve} grow`)
    }
  }
}
console.log('Pond wakes: calm at any frame rhythm.')
