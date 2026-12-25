#!/usr/bin/env node
// Walks the pond through a whole day and fails if the light ever jumps,
// goes out of range or disagrees with the clock. Run: node scripts/check-pond-light.mjs
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { clockFace, createLight, lightAt, orbHour, orbPlace, pace, travel, wrapHour } from '../src/pond/daylight.ts'
import { float, pointedAt } from '../src/pond/names.ts'
import { koiConfig, wakeLimits } from '../src/pond/koiConfig.ts'
import { gravity, leapAt, leapPose, leapSeconds, pickLeap, planLeap, stepLeap, stepLeaps } from '../src/pond/leap.ts'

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

// The sun is up when the clock says so, and only the sun is allowed a warm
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

// The sun or the moon in the water: one of them all day, never both, moving to
// the right. Pulling it to a place gives the hour at which it lies there.
for (const aspect of [0.46, 1.6]) {
  let x = 0
  for (let hour = 0; hour < 24; hour += 0.1) {
    const { orb } = lightAt(hour, createLight()), { left, top } = orbPlace(orb, aspect)
    assert(orb.sun * orb.moon === 0 && left > 0 && left < 1 && top > 0.2 && top < 0.6, `the orb is lost at ${hour.toFixed(1)}`)
    assert(orb.x > x || orb.sun + orb.moon < 0.2, `the orb turns back at ${hour.toFixed(1)}`)
    x = orb.x
    if (x > 0.04 && x < 0.96) assert(Math.abs(orbHour(hour, left, aspect).hour - hour) < 1e-6, `it slips out of the hand at ${hour.toFixed(1)}`)
  }
}
assert.deepEqual([orbHour(12, 2, 1.6).leaving, orbHour(12, -1, 1.6).leaving], [true, false])

// Pressing it: slow, always toward its goal, and it lands exactly.
function ride(from, to, turnBackAfter = Infinity) {
  const trip = { to, speed: 0 }
  let hour = from, seconds = 0
  while (hour !== trip.to) {
    if (seconds >= turnBackAfter) { trip.to = to - 12; turnBackAfter = Infinity }
    const next = travel(trip, hour, 1 / 60)
    assert(Math.abs(next - hour) < 0.05, 'a trip must not make time jump')
    hour = next
    seconds += 1 / 60
    assert(seconds < 25, 'the trip never arrives')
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

// Leaps: one smooth path from any depth, clear of the water at the top, nose
// first both ways, and the koi swims on from where it landed.
const swimmer = (x, z, heading, more = {}) => ({
  pos: { x, y: 0, z, addScaledVector(v, k) { this.x += v.x * k; this.z += v.z * k } },
  vel: { x: 0, z: 0, set(vx, vy, vz) { this.x = vx; this.z = vz }, length() { return Math.hypot(this.x, this.z) } },
  heading, yawRate: 0, depth: 0.5, length: 1.4, maxSpeed: 0.6, lift: 0, stroke: 0.5, nextRise: 9, leap: null, ...more,
})
for (const length of [0.85, 1.4, 1.75]) for (const depth of [0.05, 0.6, 1.5]) for (const pond of [1.5, 5.3]) for (const fps of [20, 60]) {
  const b = swimmer(0, 0, 1, { length, depth })
  const leap = b.leap = planLeap(b, pond, 0.8)
  let top = Infinity, was = depth, wasRise = 0
  while (b.leap) {
    stepLeap(b, 1 / fps)
    const { rise } = leapAt(leap, leap.time), { pitch } = leapPose(leap)
    assert(Math.abs(b.depth - was) < (leap.climb + 0.5) / fps, 'a leaping koi jumps in height')
    assert(Math.abs(rise - wasRise) < (gravity * 4.5) / fps + 0.01, 'a leaping koi jolts')
    assert(Math.abs(pitch) < 1.15 && pitch * rise <= 0, 'the nose must lead')
    top = Math.min(top, b.depth); was = b.depth; wasRise = rise
  }
  assert(-top > (0.26 + 0.4) * length, 'the leap never clears the water')
  assert(b.depth > 0.3 && b.depth < 1.5, `it ends at depth ${b.depth}`)
  assert(Math.abs(b.heading - 1.8) < 1e-9 && Math.abs(b.vel.length() - b.maxSpeed) < 0.15, 'it must swim on smoothly')
}
const pond = { ...koiConfig, swimHalfWidth: 5.3 }, title = { x: -4.7, z: -3.5, width: 3.2, depth: 2.25 }
for (let n = 0; n < 400; n++) {
  const spot = () => [(Math.random() - 0.5) * 9, pond.swimCentre + (Math.random() - 0.5) * 6, Math.random() * 6.28]
  const school = [swimmer(...spot()), swimmer(...spot()), swimmer(...spot(), { target: {} }), swimmer(...spot(), { lift: 0.5 })]
  const pick = pickLeap(school, pond, title, 1)
  if (!pick) continue
  assert.equal(pick.koi, 0, 'a koi that eats, breathes or has just leapt stays in the water')
  const b = school[0]
  b.leap = pick.leap
  while (b.leap) {
    stepLeap(b, 1 / 60)
    assert(Math.hypot(b.pos.x / pond.swimHalfWidth, (b.pos.z - pond.swimCentre) / pond.swimHalfDepth) < 1.2, 'it leaps out of the pond')
    assert(Math.hypot((b.pos.x - title.x) / title.width, (b.pos.z - title.z) / title.depth) > 0.95, 'it leaps over the title')
  }
  assert(leapSeconds(pick.leap) < 3.2)
}
console.log('Pond leaps: smooth, clear of the title, and always back in the water.')

// The school: ten minutes on a desktop and on a phone. Every koi stays in the
// pond and off the rock, and there is always one with room to leap before long.
registerHooks({ resolve: (name, from, next) => next(/^\.\.?\/[^.]*$/.test(name) ? `${name}.ts` : name, from) })
const { createBoids, stepBoids, waterUnder } = await import('../src/pond/boids.ts')
const { PerspectiveCamera, Vector3 } = await import('three')
for (const [where, half, count, words, scale, aspect] of [
  ['desktop', 5.33, 8, { x: -4.68, z: -3.49, width: 3.18, depth: 2.25 }, 1.5, 1.6],
  ['phone', 1.54, 5, { x: -0.33, z: -3.49, width: 3.18, depth: 2.85 }, 1.155, 0.462],
]) {
  const area = { ...koiConfig, fishCount: count, swimHalfWidth: half, swimHalfDepth: 3.48 }
  const camera = new PerspectiveCamera(42, aspect, 0.1, 100)
  camera.position.set(0, 7.6, 5.6)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  area.water = waterUnder(camera, aspect)
  const school = createBoids(area), noHand = { x: 0, z: 0, pull: -1 }
  school.forEach(b => { b.length = scale * b.size; b.reach = 0.55 * b.length })
  const clock = { wait: 2, last: -1 }, starts = []
  let furthest = 0, shallowest = 9
  for (let frame = 0; frame < 600 * 60; frame++) {
    const before = clock.last
    stepLeaps(clock, school, area, words, 1 / 60)
    if (clock.last !== before) starts.push(frame / 60)
    stepBoids(school, [], 1 / 60, area, false, noHand, words)
    assert(school.filter(b => b.depth < -0.26 * b.length).length < 2, 'two koi in the air at once')
    shallowest = Math.min(shallowest, ...school.map(b => area.water(b.pos.x, b.pos.z)))
    furthest = Math.max(furthest, ...school.map(b => Math.max(Math.abs(b.pos.x) / half, Math.abs(b.pos.z - area.swimCentre) / 3.48)))
  }
  const gaps = starts.slice(1).map((at, i) => at - starts[i]).sort((a, b) => a - b), at = share => gaps[Math.floor(share * (gaps.length - 1))].toFixed(1)
  console.log(`Pond school, ${where}: a leap every ${at(0.5)}s, nine in ten within ${at(0.9)}s, ${at(1)}s at most. Never past ${furthest.toFixed(2)} of the way out, never in less than ${shallowest.toFixed(2)} of water.`)
  assert(shallowest > 0, `a koi swims up onto the rock on a ${where}`)
  assert(furthest < 1.45, `a koi swims out of the pond on a ${where}`)
  assert(gaps.at(-1) < 40 && gaps[gaps.length >> 1] < (half < 3 ? 11 : 3), `the koi hardly leap on a ${where}`)

  // Food at the foot of the rock: they come for it, and nobody lands on the stone.
  let spot = [half * 0.2, 0.4]
  for (let x = 0; x < half * 1.2; x += 0.05) if (area.water(x, 0.4) > 0.55) spot = [x, 0.4]
  const grain = { pos: new Vector3(spot[0], 0.02, spot[1]), vel: new Vector3(), active: true, landed: true, taken: false, age: 0, size: 1 }
  let near = 9
  for (let frame = 0; frame < 20 * 60; frame++) {
    stepBoids(school, [grain], 1 / 60, area, false, noHand, words)
    near = Math.min(near, ...school.map(b => Math.hypot(b.pos.x - spot[0], b.pos.z - spot[1]) - b.reach))
    assert(school.every(b => b.leap || area.water(b.pos.x, b.pos.z) > -0.02), `a koi climbs the rock for food on a ${where}`)
  }
  assert(near < 0.2, `no koi can reach food beside the rock on a ${where} (${near.toFixed(2)} short)`)
}
