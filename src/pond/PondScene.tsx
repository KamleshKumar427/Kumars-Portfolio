/**
 * The pond scene: schooling, floating food and feeding on the lake surface.
 * Food only disappears when a fish actually eats a pellet — not on proximity alone.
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
import { createBoids, stepBoids, type FoodPoint } from './boids'
import { PondWater, schoolLayer } from './PondWater'
import type { WaterSurface } from './water/WaterSurface'
import { PondFoliage } from './foliage'
import { createSchool, koiVarieties } from './visuals'
import { createFeedGrain } from './feedGrain'

type Props = {
  epoch: number
  cfg: KoiConfig
  reduced?: boolean
  dark: boolean
  feedQueue: RefObject<{ x: number; y: number }[]>
  onImpact: () => void
  onReady: () => void
}

const dummy = new THREE.Object3D()
const tmpColor = new THREE.Color()
const pelletTones = ['#c2834c', '#a4643e', '#d7ab70', '#bc7650']
const impactPoint = new THREE.Vector3()
const tailPoint = new THREE.Vector3()
const tapPosition = new THREE.Vector2()
const feedRay = new THREE.Raycaster()
const waterPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.02)

function framedConfig(cfg: KoiConfig, viewport: { width: number; height: number }) {
  return {
    ...cfg,
    swimHalfWidth: Math.min(cfg.swimHalfWidth, viewport.width * 0.46),
    swimHalfDepth: Math.min(cfg.swimHalfDepth, viewport.height * 0.53),
  }
}

export function PondScene({ cfg, epoch, reduced = false, dark, feedQueue, onImpact, onReady }: Props) {
  const fishRef = useRef<THREE.InstancedMesh>(null)
  const pelletRef = useRef<THREE.InstancedMesh>(null)
  const surfaceRef = useRef<WaterSurface | null>(null)
  const drawn = useRef(false)
  const liveWater = useThree(({ gl }) => gl.extensions.has('EXT_color_buffer_float')) && !reduced
  const getScene = useThree(state => state.get)
  const viewport = useThree(state => state.viewport)
  const swimArea = useMemo(() => framedConfig(cfg, viewport), [cfg, viewport])
  // Seed inside the visible water. Resizing updates the steering bounds while
  // the same individuals continue swimming toward their current food.
  const boids = useMemo(() => createBoids(framedConfig(cfg, getScene().viewport)), [cfg, getScene])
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

  const food = useRef<FoodPoint[]>([])
  const foodId = useRef(0)

  const pellets = useMemo(() => {
    const n = cfg.limits.maxPellets
    return {
      pos: Array.from({ length: n }, () => new THREE.Vector3()),
      vel: Array.from({ length: n }, () => new THREE.Vector3()),
      active: new Uint8Array(n),
      landed: new Uint8Array(n),
      firstGrain: new Uint8Array(n),
      age: new Float32Array(n),
      // mass: 1 when fresh, drains toward 0 only while a fish is nibbling it.
      mass: new Float32Array(n),
      expireAt: new Float32Array(n),
      next: 0,
    }
  }, [cfg])

  // Park the newly allocated pellets below the bed until the first feed.
  useLayoutEffect(() => {
    const pm = pelletRef.current
    if (!pm) return
    dummy.position.set(0, -100, 0)
    dummy.scale.setScalar(0.0001)
    dummy.updateMatrix()
    for (let i = 0; i < cfg.limits.maxPellets; i++) {
      pm.setMatrixAt(i, dummy.matrix)
      pm.setColorAt(i, tmpColor.set(pelletTones[i % pelletTones.length]))
    }
    pm.instanceMatrix.needsUpdate = true
    if (pm.instanceColor) pm.instanceColor.needsUpdate = true
  }, [cfg.limits.maxPellets])

  function feed(x: number, z: number) {
    const now = performance.now()
    if (food.current.length >= cfg.limits.maxFoodPoints) food.current.shift()
    food.current.push({
      id: ++foodId.current,
      pos: new THREE.Vector3(x, 0, z),
      amount: 1,
      bornAt: now,
      decayAt: null,
    })

    const count = Math.min(cfg.pelletsPerClick, cfg.limits.maxPellets)
    for (let i = 0; i < count; i++) {
      const idx = pellets.next % cfg.limits.maxPellets
      pellets.next++
      const a = Math.random() * Math.PI * 2
      const lead = i === 0
      const radius = lead ? 0 : 0.05 + Math.random() * 0.13
      const speed = lead ? 0 : 0.28 + Math.random() * 0.62
      pellets.pos[idx].set(x + Math.cos(a) * radius, lead ? 0.23 : 0.30 + Math.random() * 0.24, z + Math.sin(a) * radius)
      pellets.vel[idx].set(Math.cos(a) * speed, -0.9, Math.sin(a) * speed)
      pellets.active[idx] = 1
      pellets.landed[idx] = 0
      pellets.firstGrain[idx] = Number(lead)
      pellets.age[idx] = 0
      pellets.mass[idx] = 1
      pellets.expireAt[idx] = 0
    }
  }

  // An attractor lives as long as edible pellet *mass* remains near it; its
  // pull weakens as the food is eaten. Proximity alone never depletes it.
  function syncFoodAttractors(now: number) {
    food.current = food.current.filter((f) => {
      let massHere = 0
      for (let i = 0; i < cfg.limits.maxPellets; i++) {
        if (!pellets.active[i]) continue
        const dx = pellets.pos[i].x - f.pos.x
        const dz = pellets.pos[i].z - f.pos.z
        if (dx * dx + dz * dz < 0.7 * 0.7) massHere += pellets.mass[i]
      }
      f.amount = massHere
      if (massHere <= 0.02) return false
      if (f.decayAt !== null && now > f.decayAt) return false
      return true
    })
  }

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = state.clock.elapsedTime
    const now = performance.now()

    for (const tap of feedQueue.current) {
      feedRay.setFromCamera(tapPosition.set(tap.x, tap.y), state.camera)
      if (feedRay.ray.intersectPlane(waterPlane, impactPoint)) feed(impactPoint.x, impactPoint.z)
    }
    feedQueue.current.length = 0
    syncFoodAttractors(now)

    stepBoids(boids, food.current, reduced ? dt * 0.5 : dt, swimArea, now)

    // Once fish reach a pile, sync the fade deadline to its pellets too.
    for (const f of food.current) {
      if (f.decayAt === null) continue
      for (let i = 0; i < cfg.limits.maxPellets; i++) {
        if (!pellets.active[i] || !pellets.landed[i]) continue
        const dx = pellets.pos[i].x - f.pos.x
        const dz = pellets.pos[i].z - f.pos.z
        if (dx * dx + dz * dz < 0.49 && pellets.expireAt[i] === 0) {
          pellets.expireAt[i] = f.decayAt
        }
      }
    }

    const fish = fishRef.current
    if (fish) {
      for (let i = 0; i < boids.length; i++) {
        const b = boids[i]
        const speed = b.vel.length()
        // The nose leads a turn, the spine follows. Wrap across +/- pi so a
        // small course correction never spins the fish all the way around.
        const deltaHeading = Math.atan2(b.vel.x, b.vel.z) - b.heading
        const turn = Math.atan2(Math.sin(deltaHeading), Math.cos(deltaHeading))
        b.heading += turn * (1 - Math.exp(-dt * 8))
        const curve = 0.32 * Math.tanh(2.2 * turn)
        const variety = koiVarieties[i % koiVarieties.length]
        const size = cfg.fishScale * b.size * variety.length * THREE.MathUtils.clamp(viewport.width / 5, 0.77, 1)
        const thrust = Math.min(speed / cfg.swimSpeed, 1.75)
        b.phase += dt * (2.8 + 2.4 * thrust) * (reduced ? 0.50 : 1)
        const amplitude = 0.065 + 0.12 * thrust
        school.swim.setXYZ(i, b.phase, amplitude, curve)
        dummy.position.set(b.pos.x, -0.15 + 0.035 * Math.sin(t * 0.9 + b.bobPhase), b.pos.z)
        dummy.rotation.set(0, b.heading, Math.sin(b.phase) * 0.028 - 0.42 * curve, 'YXZ')
        dummy.scale.set(size * variety.girth, size, size)
        dummy.updateMatrix()
        fish.setMatrixAt(i, dummy.matrix)
        if (surfaceRef.current) {
          // Project the centre of the moving fan, using the same travelling
          // bend as the skin. A hard kick displaces more water than a glide.
          const z = -0.74
          const beat = b.phase + 4.4 * z
          const offset = ((0.35 - z) / 1.25) ** 2 * (amplitude * Math.sin(beat) + curve)
          tailPoint.set(offset, 0, z).applyMatrix4(dummy.matrix).project(state.camera)
          const strength = thrust * (0.45 + 0.55 * Math.cos(beat) ** 2)
          surfaceRef.current.kick((1 + tailPoint.x) / 2, (1 + tailPoint.y) / 2, strength)
        }
      }
      school.swim.needsUpdate = true
      fish.instanceMatrix.needsUpdate = true
    }

    const pm = pelletRef.current
    if (pm) {
      for (let i = 0; i < cfg.limits.maxPellets; i++) {
        if (!pellets.active[i]) {
          dummy.position.set(0, -100, 0)
          dummy.scale.setScalar(0.0001)
          dummy.updateMatrix()
          pm.setMatrixAt(i, dummy.matrix)
          continue
        }

        const p = pellets.pos[i]
        const v = pellets.vel[i]
        pellets.age[i] += dt
        if (!pellets.landed[i]) {
          v.y -= 6.8 * dt
          p.addScaledVector(v, dt)
          if (p.y <= 0.04) {
            p.y = 0.04
            pellets.landed[i] = 1
            pellets.age[i] = 0
            v.multiplyScalar(0.34)
            v.y = 0
            if (pellets.firstGrain[i]) {
              impactPoint.set(p.x, 0.02, p.z).project(state.camera)
              surfaceRef.current?.tap((1 + impactPoint.x) / 2, (1 + impactPoint.y) / 2)
              onImpact()
            }
          }
        } else {
          const age = pellets.age[i]
          p.addScaledVector(v, dt)
          v.multiplyScalar(Math.exp(-3.5 * dt))
          // Dip through the surface, rise, then rock gently in the swell.
          p.y = 0.04 - 0.048 * Math.exp(-8 * age) * Math.sin(24 * age)
            + 0.009 * Math.sin(t * 2.2 + i * 0.7)

          // Gradual nibbling: a pellet shrinks ONLY while a fish is actually on
          // it (within eat radius) — never on mere proximity. Crowding fish eat
          // it a little faster, but it still takes a beat, so food lingers.
          let nibblers = 0
          for (let fi = 0; fi < boids.length && nibblers < 2; fi++) {
            if (boids[fi].pos.distanceTo(p) <= cfg.radii.eat) nibblers++
          }
          if (nibblers > 0) {
            if (pellets.expireAt[i] === 0) {
              pellets.expireAt[i] = now + cfg.foodLifespanMs
            }
            pellets.mass[i] -= cfg.eatRatePerSec * (1 + 0.6 * (nibblers - 1)) * dt
            if (pellets.mass[i] <= 0) {
              pellets.mass[i] = 0
              pellets.active[i] = 0
            }
          }
          if (pellets.expireAt[i] > 0 && now > pellets.expireAt[i]) pellets.active[i] = 0
        }

        const scale = cfg.pelletSize * (0.82 + (i % 5) * 0.08) * Math.cbrt(Math.max(0, pellets.mass[i]))
        const age = pellets.age[i]
        const tilt = pellets.landed[i] ? 1.30 + 0.16 * Math.sin(t * 2.2 + i) - 0.60 * Math.exp(-9 * age) : 0.18 + age * 3.6
        dummy.position.copy(p)
        dummy.rotation.set(0, i * 2.4, tilt, 'YXZ')
        dummy.scale.set(scale * 0.73, scale * (1.04 + 0.11 * (i % 4)), scale * 0.76)
        dummy.updateMatrix()
        pm.setMatrixAt(i, dummy.matrix)
      }
      pm.instanceMatrix.needsUpdate = true
    }
  }, -1) // Position every fish before PondWater renders the underwater pass.

  return (
    <>
      <fog attach="fog" args={[cfg.palette.sky, 16, 36]} />
      <ambientLight layers-mask={3} intensity={dark ? 0.37 : 0.7} color="#dff2f6" />
      <directionalLight layers-mask={3} position={[6, 11, dark ? -5 : 5]} intensity={dark ? 1.56 : 1.5} color={dark ? '#fff1db' : cfg.palette.light} />
      <directionalLight layers-mask={3} position={[-6, 5, -5]} intensity={dark ? 0.58 : 0.4} color="#bfe6f0" />
      <hemisphereLight layers-mask={3} args={['#dff4fb', cfg.palette.bank, dark ? 0.23 : 0.6]} />

      {/* Inline golden-hour environment → wet, realistic reflections on the koi
          and pellets. Built from Lightformers, so no network/asset needed. */}
      <Environment resolution={128} frames={1} environmentIntensity={dark ? 0.16 : 1}>
        <color attach="background" args={[cfg.palette.sky]} />
        <Lightformer intensity={2.4} color={cfg.palette.light} position={[0, 6, 2]} scale={[12, 12, 1]} />
        <Lightformer intensity={1.1} color={cfg.palette.horizon} position={[4, 2, 4]} scale={[6, 6, 1]} />
        <Lightformer intensity={0.8} color="#bfe6f0" position={[-5, 3, -3]} scale={[6, 6, 1]} />
      </Environment>

      {liveWater && <PondWater epoch={epoch} dark={dark} surfaceRef={surfaceRef} />}

      {/* frustumCulled=false: instance matrices are driven per-frame, so the
          auto-computed bounding sphere goes stale and wrongly culls the whole
          mesh (this hid the food entirely — pellets are parked off-screen until
          fed, which baked a bounding sphere at y=-100). */}
      <instancedMesh name="Koi school" ref={fishRef} layers={liveWater ? schoolLayer : 0} args={[school.geometry, school.material, cfg.fishCount]} frustumCulled={false}
        onAfterRender={() => {
          if (drawn.current) return
          drawn.current = true
          onReady()
        }} />

      <instancedMesh name="Floating food" ref={pelletRef} args={[grain.geometry, grain.material, cfg.limits.maxPellets]} frustumCulled={false} />

      <PondFoliage cfg={cfg} />
    </>
  )
}
