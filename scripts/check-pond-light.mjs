#!/usr/bin/env node
// Walks the pond through a whole day and fails if the light ever jumps,
// goes out of range or disagrees with the clock. Run: node scripts/check-pond-light.mjs
import assert from 'node:assert/strict'
import { clockFace, createLight, lightAt, pace, travel, wrapHour } from '../src/pond/daylight.ts'
import { float, pointedAt } from '../src/pond/names.ts'
import { wakeLimits } from '../src/pond/koiConfig.ts'

const flat = light => [light.sun, light.sky, light.zenith, light.glow, light.shallow, light.deep, light.foam,
  light.slope, light.mirror / 15, light.mist, light.night, light.reach].flat()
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
assert.deepEqual(clockFace(23.99), { time: '23:50', name: 'Night' })
for (let m = 0; m < 1440; m += 10) assert.equal(clockFace(m / 60).time, `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`)
assert.deepEqual([6, 12, 18, 0].map(h => clockFace(h).name), ['Dawn', 'Noon', 'Sunset', 'Night'])

// The sun is up when the dial says so, and only the sun is allowed a warm
// colour. A tint in the sky, the water or the foam turns an hour into a filter.
for (let hour = 0; hour < 24; hour += 0.1) {
  const light = lightAt(hour, createLight())
  if (hour < 5 || hour > 19.8) assert(Math.max(...light.sun) < 0.01, `the sun shines at ${hour.toFixed(1)}`)
  if (hour > 6.5 && hour < 17.8) assert(Math.max(...light.sun) > 0.6, `no sun at ${hour.toFixed(1)}`)
  for (const name of ['sky', 'zenith', 'shallow', 'deep']) {
    const [r, g, b] = light[name]
    assert(r <= g * 1.02 && g <= b * 1.3, `${name} is tinted at ${hour.toFixed(1)}`)
  }
}
// Day and night are as Kamlesh approved them on 2026-12-23.
const near = (now, then) => now.forEach((v, i) => assert(Math.abs(v - then[i]) < 0.002, 'the approved day or night changed'))
near(flat(lightAt(12, createLight())), [1.55, 1.4818, 1.3506, 0.3621, 0.4702, 0.5069, 0.4564, 0.7157, 0.8714, 1, 0.956, 0.8714, 0.1119, 0.5776, 0.4969, 0.0006, 0.1195, 0.1559, 0.9647, 0.9647, 0.9047, -0.0899, 0.4389, 0.1333, 0, 0, 1])
near(flat(lightAt(9, createLight())), [1.42, 1.2373, 0.9549, 0.3245, 0.4196, 0.4617, 0.4851, 0.7157, 0.8388, 1, 0.9047, 0.7454, 0.1144, 0.5271, 0.4564, 0.0012, 0.1119, 0.15, 0.9301, 0.9216, 0.8388, -0.5755, 0.3886, 0.1733, 0.08, 0, 1])
near(flat(lightAt(0, createLight())), [0, 0, 0, 0.0195, 0.0361, 0.072, 0.0331, 0.0802, 0.2086, 0.1095, 0.1981, 0.3813, 0.008, 0.0194, 0.0423, 0.0021, 0.0048, 0.013, 0.0742, 0.1144, 0.1878, -0.86, 0.24, 1, 0, 1, 0])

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

// Names: pointing anywhere on a koi names it, a crowd never makes the name
// flicker, and no two names cover each other or the text.
const koi = (x, y) => ({ noseX: x + 60, noseY: y, tailX: x - 60, tailY: y, half: 16 })
const pair = [koi(200, 200), koi(230, 215)]
for (let x = 145; x <= 255; x += 5) assert.equal(pointedAt([pair[0]], x, 210, -1), 0)
assert.equal(pointedAt(pair, 215, 208, 0), 0)
assert.equal(pointedAt(pair, 215, 208, 1), 1)
assert.equal(pointedAt(pair, 300, 225, 0), 1)
assert.equal(pointedAt([pair[0]], 200, 250, 0), 0)
assert.equal(pointedAt([pair[0]], 200, 250, -1), -1)
assert.equal(pointedAt(pair, 400, 400, 0), -1)
for (const [width, height] of [[390, 844], [1440, 900]]) {
  const title = { x: 20, y: 130, width: 300, height: 90 }
  const names = Array.from({ length: 8 }, (_, i) => ({ x: 0, y: 0, width: 110, height: 28, atX: width * (0.3 + 0.05 * i), atY: height * (0.4 + 0.03 * (i % 3)), follow: 1 }))
  for (let frame = 0; frame < 60; frame++) { float(names, [title], width, height); names.forEach(name => { name.follow = 0.14 }) }
  names.forEach((a, i) => [...names.slice(i + 1), title].forEach(b => assert(
    a.x + a.width <= b.x + 1 || b.x + b.width <= a.x + 1 || a.y + a.height <= b.y + 1 || b.y + b.height <= a.y + 1, `names overlap at ${width}px`)))
}
console.log('Pond names: every koi answers to the pointer, and no names overlap.')
