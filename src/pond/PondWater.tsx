import { useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useFBO } from '@react-three/drei'
import * as THREE from 'three'
import { WaterSurface, waterUniforms } from './water/WaterSurface'
import { FIREFLIES, pondFragment } from './water/pondFragment'
import { orbPlace, type PondLight } from './daylight'
import { baseVertex } from '../hero/fluid/shaders'
import { inkConfig } from '../hero/fluid/inkConfig'

// Render the fish and food together. Their depth puts the waterline
// across the moving geometry, even when a grain is half submerged.
export const schoolLayer = 1

type Props = { epoch: number; light: RefObject<PondLight>; surfaceRef: RefObject<WaterSurface | null> }

/** Each one wanders its own slow loop, glows for a moment, then goes dark. */
function driftFireflies(flies: THREE.Vector4[], time: number, aspect: number) {
  flies.forEach((fly, i) => {
    const t = time * (0.050 + 0.007 * (i % 4)) + i * 2.4
    const glow = Math.max(0, Math.sin(time * (0.62 + 0.09 * (i % 5)) + i * 1.9))
    fly.set(
      aspect * (0.52 + 0.44 * Math.sin(1.3 * t + 0.7 * Math.sin(2.1 * t + i))),
      0.44 + 0.38 * Math.sin(1.7 * t + i * 1.1 + 0.5 * Math.cos(3.1 * t)),
      0.10 + 0.05 * Math.sin(t * 5 + i),
      glow * glow * (0.55 + 0.45 * Math.sin(i * 5.1) ** 2),
    )
  })
}

export function PondWater({ epoch, light, surfaceRef }: Props) {
  const { width, height } = useThree(state => state.size)
  // The fish are seen through water. Past this they only cost time.
  const dpr = Math.min(1.25, useThree(state => state.viewport.dpr))
  const fish = useFBO(Math.max(1, Math.round(width * dpr)), Math.max(1, Math.round(height * dpr)), {
    type: THREE.HalfFloatType, samples: 2, depthBuffer: true,
  })
  const display = useRef<THREE.ShaderMaterial>(null)
  const uniforms = useMemo(() => ({
    ...waterUniforms(),
    koi: { value: fish.texture },
    koiDepth: { value: fish.depthTexture },
    clipToWorld: { value: new THREE.Matrix4() },
    aspectRatio: { value: 1 },
    floorDepth: { value: inkConfig.depth.floor },
    eye: { value: new THREE.Vector3(0.5, 0.5, inkConfig.depth.eyeHeight) },
    sunDirection: { value: new THREE.Vector3(0, 0, 1) },
    orb: { value: new THREE.Vector4() },
    // The light hands its own colours to the shader, so nothing is copied.
    ...Object.fromEntries((['sun', 'sky', 'zenith', 'glow', 'shallow', 'deep', 'foam'] as const).map(name => [name, { value: [0, 0, 0] }])),
    mirror: { value: 0 }, mist: { value: 0 }, night: { value: 0 }, reach: { value: 1 },
    fireflies: { value: Array.from({ length: FIREFLIES }, () => new THREE.Vector4()) },
  }) as Record<string, THREE.IUniform>, [fish])
  const clearColor = useMemo(() => new THREE.Color(), [])

  useLayoutEffect(() => {
    const water = new WaterSurface(epoch)
    surfaceRef.current = water
    return () => { surfaceRef.current = null; water.dispose() }
  }, [epoch, surfaceRef])

  useLayoutEffect(() => {
    surfaceRef.current?.resize(width, height)
    const material = display.current
    if (!material) return
    material.uniforms.aspectRatio.value = width / height
    const compact = width <= inkConfig.compact.maxWidth
    material.uniforms.floorDepth.value = inkConfig.depth.floor * (compact ? inkConfig.compact.shadowScale : 1)
  }, [width, height, epoch, surfaceRef])

  useFrame(({ gl, scene, camera }, dt) => {
    const water = surfaceRef.current, material = display.current
    if (!water || !material) return
    const previousTarget = gl.getRenderTarget()
    const cameraMask = camera.layers.mask
    const alpha = gl.getClearAlpha()
    gl.getClearColor(clearColor)
    gl.setClearColor(0, 0)
    gl.setRenderTarget(fish)
    camera.layers.set(schoolLayer)
    gl.render(scene, camera)
    camera.layers.mask = cameraMask

    const u = material.uniforms, now = light.current
    u.clipToWorld.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse)
    for (const name of ['sun', 'sky', 'zenith', 'glow', 'shallow', 'deep', 'foam', 'mirror', 'mist', 'night', 'reach'] as const) u[name].value = now[name]
    u.sunDirection.value.set(...now.slope, 1).normalize()
    const { left, top } = orbPlace(now.orb, width / height)
    u.orb.value.set(left, 1 - top, now.orb.sun, now.orb.moon)
    water.render(gl, material, dt, u.floorDepth.value, u.sunDirection.value, now.night)
    if (now.night > 0.6) driftFireflies(u.fireflies.value, u.waveTime.value, width / height)
    gl.setRenderTarget(previousTarget)
    gl.setClearColor(clearColor, alpha)
  })

  return (
    <mesh frustumCulled={false} renderOrder={-1} raycast={() => {}}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial ref={display} vertexShader={baseVertex} fragmentShader={pondFragment}
        uniforms={uniforms} depthWrite={false} depthTest={false} />
    </mesh>
  )
}
