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
import { createBoids, stepBoids } from './boids'
import { PondWater, schoolLayer } from './PondWater'
import type { WaterSurface } from './water/WaterSurface'
import { PondFoliage } from './foliage'
import { closedLips, createSchool, koiVarieties, openLips } from './visuals'
import { biteOpening, createPellet, drift, scatter, stepBite } from './feeding'
import { createFeedGrain } from './feedGrain'

type Props = {
  epoch: number
  cfg: KoiConfig
  reduced?: boolean
  night: RefObject<number>
  feedQueue: RefObject<{ x: number; y: number }[]>
  onImpact: () => void
  onReady: (liveWater: boolean) => void
}

const dummy = new THREE.Object3D()
const skylight = new THREE.Color('#fff1db')
const sundown = new THREE.Color('#ffc28d')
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
const waterPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.02)

function framedConfig(cfg: KoiConfig, viewport: { width: number; height: number }) {
  return {
    ...cfg,
    swimHalfWidth: Math.min(cfg.swimHalfWidth, viewport.width * 0.46),
    swimHalfDepth: Math.min(cfg.swimHalfDepth, viewport.height * 0.53),
  }
}

export function PondScene({ cfg, epoch, reduced = false, night, feedQueue, onImpact, onReady }: Props) {
  const ambient = useRef<THREE.AmbientLight>(null)
  const key = useRef<THREE.DirectionalLight>(null)
  const fill = useRef<THREE.DirectionalLight>(null)
  const sky = useRef<THREE.HemisphereLight>(null)
  const sunlight = useMemo(() => new THREE.Color(cfg.palette.light), [cfg.palette.light])
  const fishRef = useRef<THREE.InstancedMesh>(null)
  const pelletRef = useRef<THREE.InstancedMesh>(null)
  const surfaceRef = useRef<WaterSurface | null>(null)
  const drawn = useRef<boolean | null>(null)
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

  const pellets = useMemo(() => Array.from({ length: cfg.limits.maxPellets }, createPellet), [cfg])
  const nextGrain = useRef(0)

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

  function feed(x: number, z: number) {
    // When several taps overlap, reuse the oldest slots in order. Never
    // recycle a grain that is currently in a fish’s mouth.
    let dropped = 0
    for (let i = 0; i < pellets.length && dropped < cfg.pelletsPerClick; i++) {
      const p = pellets[nextGrain.current++ % pellets.length]
      if (p.taken) continue
      scatter(p, x, z, dropped === 0)
      dropped++
    }
  }

  useFrame((state, delta) => {
    const n = night.current
    const lerp = THREE.MathUtils.lerp
    state.scene.environmentIntensity = lerp(1, 0.16, n)
    if (ambient.current) ambient.current.intensity = lerp(0.7, 0.37, n)
    if (fill.current) fill.current.intensity = lerp(0.4, 0.58, n)
    if (sky.current) sky.current.intensity = lerp(0.6, 0.23, n)
    if (key.current) {
      key.current.intensity = lerp(1.5, 1.56, n)
      key.current.position.z = lerp(5, -5, n)
      key.current.color.lerpColors(sunlight, skylight, n).lerp(sundown, 1.6 * n * (1 - n))
    }

    const dt = Math.min(delta, 0.05)
    const t = state.clock.elapsedTime

    for (const tap of feedQueue.current) {
      feedRay.setFromCamera(tapPosition.set(tap.x, tap.y), state.camera)
      if (feedRay.ray.intersectPlane(waterPlane, impactPoint)) feed(impactPoint.x, impactPoint.z)
    }
    feedQueue.current.length = 0

    for (let i = 0; i < pellets.length; i++) {
      const p = pellets[i]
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
    stepBoids(boids, pellets, dt, swimArea, reduced)
    const fish = fishRef.current
    if (fish) {
      for (let i = 0; i < boids.length; i++) {
        const b = boids[i]
        const speed = b.vel.length()
        const curve = 0.29 * Math.tanh(0.44 * b.yawRate)
        const variety = koiVarieties[i % koiVarieties.length]
        const size = b.length
        const thrust = Math.min(speed / cfg.swimSpeed, 1.75)
        b.phase += dt * (2.8 + 2.4 * thrust) * (reduced ? 0.50 : 1)
        const amplitude = 0.065 + 0.12 * thrust
        const gape = b.bite ? biteOpening(b.progress) : 0
        school.swim.setXYZW(i, b.phase, amplitude, curve, gape)

        // Tip the nose through the surface while the tail stays submerged.
        const bob = 0.022 * Math.sin(t * 0.9 + b.bobPhase)
        const lift = b.lift * (reduced ? 0.55 : 1)
        const height = -0.26 * size + (bob - 0.03) * (1 - lift)
        const pitch = -feedingPitch * lift + 0.024 * gape
        dummy.position.set(b.pos.x, height, b.pos.z)
        dummy.rotation.set(pitch, b.heading, Math.sin(b.phase) * 0.028 - 0.42 * curve, 'YXZ')
        dummy.scale.set(size * variety.girth, size, size)
        dummy.updateMatrix()
        fish.setMatrixAt(i, dummy.matrix)

        // Use the same transform as the lip mesh, including pitch and roll.
        lips.lerpVectors(closedLips, openLips, gape).applyMatrix4(dummy.matrix)
        stepBite(b, lips, dummy.matrix, dt, cfg)
        if (surfaceRef.current) {
          const emerged = lips.y > 0.02
          if (b.emerged !== emerged) {
            b.emerged = emerged
            lips.project(state.camera)
            surfaceRef.current.tap((1 + lips.x) / 2, (1 + lips.y) / 2, 0.52)
          }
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
          tmpColor.lerpColors(dayFeed[tone], nightFeed[tone], night.current)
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

      {liveWater && <PondWater epoch={epoch} night={night} surfaceRef={surfaceRef} />}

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

      <instancedMesh name="Floating food" ref={pelletRef} layers={liveWater ? schoolLayer : 0} args={[grain.geometry, grain.material, cfg.limits.maxPellets]} frustumCulled={false} />

      <PondFoliage cfg={cfg} />
    </>
  )
}
