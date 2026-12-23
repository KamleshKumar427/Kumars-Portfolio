/**
 * The pond scene: schooling, floating food and feeding on the lake surface.
 * Grains and koi share a depth pass so the waterline can cross either one.
 */
/* eslint-disable react-hooks/immutability -- This is an R3F simulation: per-frame
   mutation of memoized instance buffers (pellets, boids, food) inside
   useFrame/handlers is the required, performant pattern — instance matrices cannot
   be driven through React state. */
import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import * as THREE from 'three'
import type { KoiConfig } from './koiConfig'
import { createBoids, shallows, stepBoids, waterUnder, type Lure, type Shade } from './boids'
import type { PondLight } from './daylight'
import { PondWater, schoolLayer } from './PondWater'
import type { WaterSurface } from './water/WaterSurface'
import { closedLips, createSchool, openLips } from './visuals'
import { koiVarieties } from './varieties'
import { biteOpening, createPellet, drift, scatter, stepBite } from './feeding'
import { createFeedGrain } from './feedGrain'
import { float, pointedAt, type Body, type Box } from './names'
import { airborne, clearance, leapPose, stepLeaps } from './leap'
import { createDrop, stepDrop, throwDrops } from './spray'

/** Screen positions run from -1 to 1. A tap drops a handful, a drag a grain at a time. */
export type Tap = { x: number; y: number; grains?: number }
export type Hand = { x: number; y: number; over: boolean }

type Props = {
  epoch: number
  cfg: KoiConfig
  reduced?: boolean
  light: RefObject<PondLight>
  feedQueue: RefObject<Tap[]>
  hand: RefObject<Hand>
  /** One name per koi, in the same order. */
  tags: RefObject<HTMLElement | null>
  /** The first few seconds, when every koi shows its name. */
  meeting: boolean
  /** The introduction is over, so the koi may leap. */
  settled: boolean
  onImpact: () => void
  onSplash: () => void
  onMeal: (fish: number, left: number) => void
  onReady: (liveWater: boolean) => void
}

const dummy = new THREE.Object3D()
const nightKey = new THREE.Color('#fff1db')
const keyColour = new THREE.Color()
const tmpColor = new THREE.Color()
// Keep the feed in a narrow range of toasted oat tones. The cool night
// lighting needs a lighter grain to stay legible against the pines.
const dayFeed = ['#8c6947', '#795b3e', '#9d7e54', '#90704c'].map(hex => new THREE.Color(hex))
const nightFeed = ['#dfbe93', '#cda877', '#e7cea3', '#d7b78b'].map(hex => new THREE.Color(hex))
const impactPoint = new THREE.Vector3()
const lips = new THREE.Vector3()
const feedingPitch = 0.49
const snoutReach = closedLips.z * Math.cos(feedingPitch) - closedLips.y * Math.sin(feedingPitch)
const tailPoint = new THREE.Vector3()
const tapPosition = new THREE.Vector2()
const feedRay = new THREE.Raycaster()
const handPoint = new THREE.Vector3()
const lastHand = new THREE.Vector3()
const bodyPoint = new THREE.Vector3()
const still = new THREE.Vector3()
const upward = new THREE.Vector3(0, 1, 0)
/** Enough water for a take-off and the landing after it. */
const maxDrops = 150
/** Seconds a name stays after the pointer has left its koi. */
const linger = 0.6
const waterPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.02)

const spine = new THREE.Vector3(), across = new THREE.Vector3(), middle = new THREE.Vector3()
/** Work out how the still water shows a koi above it, and return how well this view
 * of the koi can stand in for the other one. Head-on it is too short to stretch. */
function mirror(water: WaterSurface, koi: THREE.Object3D, size: number, camera: THREE.Camera, aspect: number) {
  // The middle on screen, then a step along the spine and one across it. A body
  // is round, so each view of it shows its full width, the lower one upside down.
  const look = (side: 1 | -1) => {
    middle.copy(koi.position)
    if (side < 0) middle.y = 0.04 - middle.y
    spine.set(0, 0, 0.5 * size).applyQuaternion(koi.quaternion)
    spine.y *= side
    across.copy(middle).sub(camera.position).cross(spine).setLength(0.2 * size * side)
    const on = (point: THREE.Vector3) => { point.project(camera); return [(1 + point.x) / 2, (1 + point.y) / 2] }
    const [ax, ay] = on(spine.add(middle)), [bx, by] = on(across.add(middle)), [x, y] = on(middle)
    return [x, y, ax - x, ay - y, bx - x, by - y]
  }
  // Undo the twin's own two steps, then take the koi's instead.
  const [x, y, ax, ay, bx, by] = look(1)
  const [tx, ty, cx, cy, dx, dy] = look(-1)
  const area = cx * dy - dx * cy, keep = Math.sign(area || 1) * Math.max(Math.abs(area), 1e-4)
  water.twinAt.set(x, y, tx, ty)
  water.twinMap.set(ax * dy - bx * cy, ay * dy - by * cy, bx * cx - ax * dx, by * cx - ay * dx).divideScalar(keep)
  return THREE.MathUtils.smoothstep(Math.hypot(ax * aspect, ay) / Math.hypot(cx * aspect, cy), 0.45, 0.8)
}

const offshore = new THREE.Vector3()
function framedConfig(cfg: KoiConfig, viewport: { width: number; height: number }, camera: THREE.Camera) {
  return {
    ...cfg,
    water: waterUnder(camera, viewport.width / viewport.height),
    swimHalfWidth: Math.min(cfg.swimHalfWidth, viewport.width * 0.46),
    swimHalfDepth: Math.min(cfg.swimHalfDepth, viewport.height * 0.48),
  }
}

export function PondScene({ cfg, epoch, reduced = false, light, feedQueue, hand, tags, meeting, settled, onImpact, onSplash, onMeal, onReady }: Props) {
  const ambient = useRef<THREE.AmbientLight>(null)
  const key = useRef<THREE.DirectionalLight>(null)
  const fill = useRef<THREE.DirectionalLight>(null)
  const sky = useRef<THREE.HemisphereLight>(null)
  const fishRef = useRef<THREE.InstancedMesh>(null)
  const pelletRef = useRef<THREE.InstancedMesh>(null)
  const sprayRef = useRef<THREE.InstancedMesh>(null)
  const surfaceRef = useRef<WaterSurface | null>(null)
  const drawn = useRef<boolean | null>(null)
  const liveWater = useThree(({ gl }) => gl.extensions.has('EXT_color_buffer_float')) && !reduced
  const getScene = useThree(state => state.get)
  const viewport = useThree(state => state.viewport)
  const camera = useThree(state => state.camera)
  const swimArea = useMemo(() => framedConfig(cfg, viewport, camera), [cfg, viewport, camera])
  // Seed inside the visible water. Resizing updates the steering bounds while
  // the same individuals continue swimming toward their current food.
  const boids = useMemo(() => createBoids(framedConfig(cfg, getScene().viewport, getScene().camera)), [cfg, getScene])
  const school = useMemo(() => createSchool(cfg.fishCount), [cfg.fishCount])
  const grain = useMemo(() => createFeedGrain(), [])

  useEffect(() => () => {
    school.geometry.dispose()
    school.material.dispose()
  }, [school])
  useEffect(() => () => {
    grain.geometry.dispose()
    grain.texture.dispose()
    grain.material.dispose()
  }, [grain])

  const pellets = useMemo(() => Array.from({ length: cfg.limits.maxPellets }, createPellet), [cfg])
  const nextGrain = useRef(0)
  const drops = useMemo(() => Array.from({ length: maxDrops }, createDrop), [])
  const leaping = useRef({ wait: 1.8, last: -1 })
  const lure = useRef<Lure>({ x: 0, z: 0, pull: 0 })
  const named = useRef({ koi: -1, left: 0 })
  const bodies = useMemo<Body[]>(() => boids.map(() => ({ noseX: 0, noseY: 0, tailX: 0, tailY: 0, half: 0 })), [boids])
  const labels = useMemo(() => boids.map(() => ({ x: 0, y: 0, width: 0, height: 0, atX: 0, atY: 0, follow: 1, shown: false })), [boids])
  const walls = useRef<{ boxes: Box[]; width: number }>({ boxes: [], width: 0 })
  const text = useRef<Shade>({ x: 0, z: 0, width: 1, depth: 1 })

  // Park the newly allocated pellets below the bed until the first feed.
  useLayoutEffect(() => {
    const pm = pelletRef.current
    if (!pm) return
    dummy.position.set(0, -100, 0)
    dummy.scale.setScalar(0.0001)
    dummy.updateMatrix()
    for (let i = 0; i < cfg.limits.maxPellets; i++) {
      pm.setMatrixAt(i, dummy.matrix)
      pm.setColorAt(i, dayFeed[i % dayFeed.length])
    }
    pm.instanceMatrix.needsUpdate = true
  }, [cfg.limits.maxPellets])

  function feed(x: number, z: number, grains: number) {
    // Food thrown at the rock slides off into the water.
    for (let i = 0; i < 60 && shallows(swimArea, x, z, offshore) > 0.6; i++) {
      x += 0.1 * offshore.x
      z += 0.1 * offshore.z
    }
    // When several taps overlap, reuse the oldest slots in order. Never
    // recycle a grain that is currently in a fish’s mouth.
    let dropped = 0
    for (let i = 0; i < pellets.length && dropped < grains; i++) {
      const p = pellets[nextGrain.current++ % pellets.length]
      if (p.taken) continue
      scatter(p, x, z, dropped === 0)
      dropped++
    }
  }

  useFrame((state, delta) => {
    const { night: n, sun, slope } = light.current
    const lerp = THREE.MathUtils.lerp
    state.scene.environmentIntensity = lerp(1, 0.16, n)
    if (ambient.current) ambient.current.intensity = lerp(0.7, 0.37, n)
    if (fill.current) fill.current.intensity = lerp(0.4, 0.58, n)
    if (sky.current) sky.current.intensity = lerp(0.6, 0.23, n)
    if (key.current) {
      // By day the koi stand in the same sun as the bed. After dark a soft
      // light from above keeps their markings clear.
      const strength = Math.max(...sun)
      if (strength > 0.001) keyColour.fromArray(sun).multiplyScalar(1 / strength)
      key.current.color.lerpColors(keyColour, nightKey, n)
      key.current.intensity = lerp(0.35 + 1.15 * strength, 1.56, n)
      key.current.position.set(lerp(9 * slope[0], 6, n), 9, lerp(-9 * slope[1], -5, n))
    }

    const dt = Math.min(delta, 0.05)
    const t = state.clock.elapsedTime

    for (const tap of feedQueue.current) {
      feedRay.setFromCamera(tapPosition.set(tap.x, tap.y), state.camera)
      if (feedRay.ray.intersectPlane(waterPlane, impactPoint)) feed(impactPoint.x, impactPoint.z, tap.grains ?? cfg.pelletsPerClick)
    }
    feedQueue.current.length = 0

    // A moving hand draws a wake. Held still, it brings the koi over.
    const { x: handX, y: handY, over } = hand.current
    if (over) {
      feedRay.setFromCamera(tapPosition.set(handX, handY), state.camera)
      feedRay.ray.intersectPlane(waterPlane, handPoint)
      const speed = lure.current.pull < 0 ? 0 : handPoint.distanceTo(lastHand) / Math.max(dt, 0.001)
      lastHand.copy(handPoint)
      if (speed > 0.4 && !reduced) surfaceRef.current?.kick((1 + handX) / 2, (1 + handY) / 2, Math.min(1.15, speed * 0.11))
      lure.current.x = handPoint.x
      lure.current.z = handPoint.z
      lure.current.pull = THREE.MathUtils.damp(Math.max(0, lure.current.pull), speed < 1.2 ? 1 : 0, speed < 1.2 ? 1.1 : 6, dt)
    } else lure.current.pull = -1

    for (let i = 0; i < pellets.length; i++) {
      const p = pellets[i]
      if (p.active && !p.taken) p.pos.addScaledVector(offshore, 1.2 * dt * shallows(swimArea, p.pos.x, p.pos.z, offshore))
      if (drift(p, dt, t + i * 0.7, cfg.pelletLifetime)) {
        impactPoint.copy(p.pos).project(state.camera)
        surfaceRef.current?.tap((1 + impactPoint.x) / 2, (1 + impactPoint.y) / 2)
        onImpact()
      }
    }

    const scale = cfg.fishScale * THREE.MathUtils.clamp(viewport.width / 5, 0.77, 1)
    for (let i = 0; i < boids.length; i++) {
      const b = boids[i]
      b.length = scale * b.size * koiVarieties[i % koiVarieties.length].length
      // Horizontal distance from the centre to the lips at feeding pitch.
      b.reach = b.length * snoutReach
    }
    // Find the water under the text from its place on screen, with room for a
    // koi's own length around it. Matches the calm patch in pondFragment.
    const aspect = state.size.width / state.size.height
    const middle = Math.min(0.27, 0.42 * aspect)
    const under = (x: number, y: number) => {
      feedRay.setFromCamera(tapPosition.set(2 * x / aspect - 1, 2 * y - 1), state.camera)
      return feedRay.ray.intersectPlane(waterPlane, impactPoint)
    }
    if (under(middle, 0.82)) { text.current.x = impactPoint.x; text.current.z = impactPoint.z }
    if (under(middle + 0.36, 0.82)) text.current.width = Math.abs(impactPoint.x - text.current.x)
    // The line wraps on a phone, and its koi are larger for the space.
    if (under(middle, aspect < 0.8 ? 0.57 : 0.63)) text.current.depth = Math.abs(impactPoint.z - text.current.z)
    // Nobody leaps while there is something to eat.
    if (settled && !reduced && !pellets.some(p => p.active)) stepLeaps(leaping.current, boids, swimArea, text.current, dt)
    surfaceRef.current?.leaperShadow.set(0, 0, 0, 0)
    stepBoids(boids, pellets, dt * lerp(1, 0.82, n), swimArea, reduced, lure.current, text.current)
    const fish = fishRef.current
    if (fish) {
      for (let i = 0; i < boids.length; i++) {
        const b = boids[i]
        const speed = b.vel.length()
        const curve = 0.29 * Math.tanh(0.44 * b.yawRate)
        const variety = koiVarieties[i % koiVarieties.length]
        const size = b.length
        const thrust = Math.min(speed / cfg.swimSpeed, 1.75) * (0.30 + 0.70 * b.stroke)
        b.phase += dt * (1.5 + 3.7 * thrust) * (reduced ? 0.50 : 1)
        const amplitude = 0.045 + 0.13 * thrust
        const gape = b.bite ? biteOpening(b.progress) : 0
        school.swim.setXYZW(i, b.phase, amplitude, curve, gape)
        const pose = b.leap && leapPose(b.leap)
        school.arch.setX(i, pose ? pose.arch : 0)

        // Tip the nose through the surface while the tail stays submerged.
        const bob = 0.022 * Math.sin(t * 0.9 + b.bobPhase)
        const lift = b.lift * (reduced ? 0.55 : 1)
        const height = -0.26 * size + (bob - 0.03) * (1 - lift) - b.depth
        const pitch = -feedingPitch * lift + 0.024 * gape + (pose ? pose.pitch : 0)
        dummy.position.set(b.pos.x, height, b.pos.z)
        dummy.rotation.set(pitch, b.heading, Math.sin(b.phase) * 0.028 - 0.42 * curve + (pose ? pose.roll : 0), 'YXZ')
        dummy.scale.set(size * variety.girth, size, size)
        dummy.updateMatrix()
        fish.setMatrixAt(i, dummy.matrix)

        // Use the same transform as the lip mesh, including pitch and roll.
        lips.lerpVectors(closedLips, openLips, gape).applyMatrix4(dummy.matrix)
        if (stepBite(b, lips, dummy.matrix, dt, cfg)) onMeal(i, pellets.filter(p => p.active).length)
        // The body as the visitor sees it, for pointing at it by name.
        const body = bodies[i]
        bodyPoint.set(0, 0, 0.56).applyMatrix4(dummy.matrix).project(state.camera)
        body.noseX = (1 + bodyPoint.x) / 2 * state.size.width
        body.noseY = (1 - bodyPoint.y) / 2 * state.size.height
        bodyPoint.set(0, 0, -0.8).applyMatrix4(dummy.matrix).project(state.camera)
        body.tailX = (1 + bodyPoint.x) / 2 * state.size.width
        body.tailY = (1 - bodyPoint.y) / 2 * state.size.height
        body.half = 0.13 * Math.hypot(body.noseX - body.tailX, body.noseY - body.tailY)
        if (surfaceRef.current) {
          const emerged = lips.y > 0.02
          if (b.emerged !== emerged) {
            b.emerged = emerged
            if (b.leap) throwDrops(drops, emerged ? 26 : 16, lips, 0.7, emerged ? 3.6 : 2.4, emerged ? b.vel : still)
            lips.project(state.camera)
            surfaceRef.current.tap((1 + lips.x) / 2, (1 + lips.y) / 2, b.leap ? 1 : 0.52)
          }
          if (b.leap) {
            const { x, z } = b.pos, water = surfaceRef.current
            // The body follows the nose. Coming down, all of its weight lands at once.
            const out = height > 0.02
            if (b.leap.out !== out) {
              b.leap.out = out
              throwDrops(drops, out ? 24 : 80, impactPoint.set(x, 0.04, z), out ? 0.8 : 1.5, out ? 2.9 : 4.1, out ? b.vel : still)
              impactPoint.project(state.camera)
              water.tap((1 + impactPoint.x) / 2, (1 + impactPoint.y) / 2, out ? 1.25 : 1.6)
              if (!out) {
                b.leap.plunge = 1
                onSplash()
              }
            } else if (out && Math.random() < 50 * dt) {
              // Water still runs off the tail.
              throwDrops(drops, 1, bodyPoint.set(0, 0, -0.6).applyMatrix4(dummy.matrix), 0.25, 0.3, b.vel)
            }
            if (airborne(b.leap)) {
              const up = Math.max(0, height)
              const onWater = (along: number) => {
                bodyPoint.set(0, 0, along).applyMatrix4(dummy.matrix)
                const over = Math.max(0, bodyPoint.y)
                return bodyPoint.set(bodyPoint.x - slope[0] * over, 0.02, bodyPoint.z + slope[1] * over).project(state.camera)
              }
              const nose = onWater(0.5), noseX = nose.x, noseY = nose.y, tail = onWater(-0.62)
              water.leaper.set((1 + noseX) / 2, (1 + noseY) / 2, (1 + tail.x) / 2, (1 + tail.y) / 2)
              const left = bodyPoint.set(x, 0.02, z).project(state.camera).x
              const wide = (bodyPoint.set(x + size, 0.02, z).project(state.camera).x - left) * aspect / 2
              water.leaperShadow.set(0.105 * wide, 0.62 * clearance(b.depth, size), up, mirror(water, dummy, size, state.camera, aspect))
            }
          }
          // Project the centre of the moving fan, using the same travelling
          // bend as the skin. A hard kick displaces more water than a glide.
          const z = -0.74
          const beat = b.phase + 4.4 * z
          const offset = ((0.35 - z) / 1.25) ** 2 * (amplitude * Math.sin(beat) + curve)
          tailPoint.set(offset, 0, z).applyMatrix4(dummy.matrix).project(state.camera)
          // A tail deep below barely marks the surface.
          const strength = thrust * (0.45 + 0.55 * Math.cos(beat) ** 2) * Math.exp(-2.2 * Math.abs(b.depth))
          if (b.leap && b.leap.plunge > 0.05) {
            tailPoint.set(b.pos.x, 0.02, b.pos.z).project(state.camera)
            surfaceRef.current.kick((1 + tailPoint.x) / 2, (1 + tailPoint.y) / 2, 4 * b.leap.plunge)
          } else surfaceRef.current.kick((1 + tailPoint.x) / 2, (1 + tailPoint.y) / 2, strength)
        }
      }
      school.swim.needsUpdate = true
      school.arch.needsUpdate = true
      fish.instanceMatrix.needsUpdate = true
    }

    // Name the koi under the pointer, or all of them when the visitor first arrives.
    const who = over ? pointedAt(bodies, (1 + handX) / 2 * state.size.width, (1 - handY) / 2 * state.size.height, named.current.koi) : -1
    if (who >= 0) named.current = { koi: who, left: linger }
    else if ((named.current.left -= dt) <= 0) named.current.koi = -1
    const holder = tags.current
    if (holder && (meeting || named.current.koi >= 0 || labels.some(l => l.shown))) {
      if (walls.current.width !== state.size.width) {
        const pond = holder.getBoundingClientRect()
        walls.current = {
          width: state.size.width,
          boxes: [...holder.parentElement!.querySelectorAll('.scene-titleblock > :not(button), .pond-controls')].map(el => {
            const { left, top, width, height } = el.getBoundingClientRect()
            return { x: left - pond.left, y: top - pond.top, width, height }
          }),
        }
        labels.forEach((label, i) => {
          const el = holder.children[i] as HTMLElement
          label.width = el.offsetWidth
          label.height = el.offsetHeight
        })
      }
      labels.forEach((label, i) => {
        const { noseX, noseY, tailX, tailY } = bodies[i]
        label.atX = lerp(noseX, tailX, 0.4)
        label.atY = lerp(noseY, tailY, 0.4)
        const show = meeting || i === named.current.koi
        // A new name starts in place. After that it trails its koi a little.
        label.follow = show && !label.shown ? 1 : 1 - Math.exp(-9 * dt)
        if (show !== label.shown) holder.children[i].toggleAttribute('data-shown', show)
        label.shown = show
      })
      const up = labels.filter(l => l.shown)
      float(up, walls.current.boxes, state.size.width, state.size.height)
      labels.forEach((label, i) => {
        if (!label.shown) return
        // A line from the koi to the nearest edge of its name.
        const fromX = label.atX - label.x, fromY = label.atY - label.y
        const toX = THREE.MathUtils.clamp(fromX, 14, label.width - 14) - fromX
        const toY = THREE.MathUtils.clamp(fromY, 0, label.height) - fromY
        const style = (holder.children[i] as HTMLElement).style
        style.translate = `${label.x.toFixed(1)}px ${label.y.toFixed(1)}px`
        style.setProperty('--from', `${fromX.toFixed(1)}px ${fromY.toFixed(1)}px`)
        style.setProperty('--line', `${Math.hypot(toX, toY).toFixed(1)}px`)
        style.setProperty('--lean', `${Math.atan2(toY, toX).toFixed(3)}rad`)
      })
    }

    const spray = sprayRef.current
    if (spray) {
      let flying = 0
      for (const d of drops) {
        if (d.size === 0) continue
        stepDrop(d, dt)
        if (d.size === 0) continue
        // A falling drop draws out along its path.
        const speed = d.vel.length()
        dummy.position.copy(d.pos)
        dummy.quaternion.setFromUnitVectors(upward, bodyPoint.copy(d.vel).divideScalar(speed || 1))
        dummy.scale.set(d.size, d.size * (1 + 0.55 * speed), d.size)
        dummy.updateMatrix()
        spray.setMatrixAt(flying++, dummy.matrix)
      }
      spray.count = flying
      spray.instanceMatrix.needsUpdate = true
    }

    const pm = pelletRef.current
    if (pm) {
      for (let i = 0; i < cfg.limits.maxPellets; i++) {
        const p = pellets[i]
        if (!p.active) {
          dummy.position.set(0, -100, 0)
          dummy.scale.setScalar(0.0001)
        } else {
          const size = cfg.pelletSize * (0.82 + (i % 5) * 0.08) * p.size
          const tilt = p.landed ? 1.30 + 0.16 * Math.sin(t * 2.2 + i) - 0.60 * Math.exp(-9 * p.age) : 0.18 + p.age * 3.6
          // Freshly cut feed darkens as water soaks into it.
          const wet = p.landed ? 1 - Math.exp(-1.6 * p.age) : 0
          const tone = i % dayFeed.length
          tmpColor.lerpColors(dayFeed[tone], nightFeed[tone], n)
          pm.setColorAt(i, tmpColor.multiplyScalar(1 - 0.26 * wet))
          dummy.position.copy(p.pos)
          dummy.rotation.set(0, i * 2.4, tilt + (1 - p.size) * 1.3, 'YXZ')
          dummy.scale.set(size * 0.86, size * (0.89 + 0.065 * (i % 4)), size * 0.76)
        }
        dummy.updateMatrix()
        pm.setMatrixAt(i, dummy.matrix)
      }
      pm.instanceMatrix.needsUpdate = true
      if (pm.instanceColor) pm.instanceColor.needsUpdate = true
    }
  }, -1) // Position every fish before PondWater renders the underwater pass.

  return (
    <>
      <fog attach="fog" args={[cfg.palette.sky, 16, 36]} />
      <ambientLight ref={ambient} layers-mask={3} color="#dff2f6" />
      <directionalLight ref={key} layers-mask={3} position={[6, 11, 5]} />
      <directionalLight ref={fill} layers-mask={3} position={[-6, 5, -5]} color="#bfe6f0" />
      <hemisphereLight ref={sky} layers-mask={3} args={['#dff4fb', cfg.palette.bank]} />

      {/* Inline golden-hour environment → wet, realistic reflections on the koi
          and pellets. Built from Lightformers, so no network/asset needed. */}
      <Environment resolution={128} frames={1}>
        <color attach="background" args={[cfg.palette.sky]} />
        <Lightformer intensity={2.4} color={cfg.palette.light} position={[0, 6, 2]} scale={[12, 12, 1]} />
        <Lightformer intensity={1.1} color={cfg.palette.horizon} position={[4, 2, 4]} scale={[6, 6, 1]} />
        <Lightformer intensity={0.8} color="#bfe6f0" position={[-5, 3, -3]} scale={[6, 6, 1]} />
      </Environment>

      {liveWater && <PondWater epoch={epoch} light={light} surfaceRef={surfaceRef} />}

      {/* frustumCulled=false: instance matrices are driven per-frame, so the
          auto-computed bounding sphere goes stale and wrongly culls the whole
          mesh (this hid the food entirely — pellets are parked off-screen until
          fed, which baked a bounding sphere at y=-100). */}
      <instancedMesh name="Koi school" ref={fishRef} layers={liveWater ? schoolLayer : 0} args={[school.geometry, school.material, cfg.fishCount]} frustumCulled={false}
        onAfterRender={() => {
          if (drawn.current === liveWater) return
          drawn.current = liveWater
          onReady(liveWater)
        }} />

      <instancedMesh name="Spray" ref={sprayRef} layers={liveWater ? schoolLayer : 0} args={[undefined, undefined, maxDrops]} frustumCulled={false}>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial color="#dfe9ea" roughness={0.1} transparent opacity={0.58} />
      </instancedMesh>

      <instancedMesh name="Floating food" ref={pelletRef} layers={liveWater ? schoolLayer : 0} args={[grain.geometry, grain.material, cfg.limits.maxPellets]} frustumCulled={false} />
    </>
  )
}
