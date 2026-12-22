import { useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useFBO } from '@react-three/drei'
import * as THREE from 'three'
import { WaterSurface, waterUniforms } from './water/WaterSurface'
import { pondFragment } from './water/pondFragment'
import { baseVertex } from '../hero/fluid/shaders'
import { inkConfig } from '../hero/fluid/inkConfig'

// Render the fish and food together. Their depth puts the waterline
// across the moving geometry, even when a grain is half submerged.
export const schoolLayer = 1

type Props = { epoch: number; night: RefObject<number>; surfaceRef: RefObject<WaterSurface | null> }

export function PondWater({ epoch, night, surfaceRef }: Props) {
  const { width, height } = useThree(state => state.size)
  const fish = useFBO(Math.max(1, Math.round(width)), Math.max(1, Math.round(height)), {
    type: THREE.HalfFloatType, samples: 2, depthBuffer: true,
  })
  const display = useRef<THREE.ShaderMaterial>(null)
  const uniforms = useMemo(() => {
    const { x, y, slope } = inkConfig.depth.light
    return {
      ...waterUniforms(),
      koi: { value: fish.texture },
      koiDepth: { value: fish.depthTexture },
      clipToWorld: { value: new THREE.Matrix4() },
      aspectRatio: { value: 1 }, darkMode: { value: 0 },
      glint: { value: inkConfig.surface.glint.light },
      glintColor: { value: new THREE.Color(inkConfig.tints.light.glass) },
      floorDepth: { value: inkConfig.depth.floor },
      eye: { value: new THREE.Vector3(0.5, 0.5, inkConfig.depth.eyeHeight) },
      keyLight: { value: new THREE.Vector3(x * slope, y * slope, 1).normalize() },
    }
  }, [fish])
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

    const u = material.uniforms
    u.clipToWorld.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse)
    u.darkMode.value = night.current
    water.render(gl, material, dt, u.floorDepth.value, u.keyLight.value)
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
