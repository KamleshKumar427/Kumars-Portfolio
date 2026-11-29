/** Reeds and grasses along the far bank. */
/* eslint-disable react-hooks/purity -- procedural scatter intentionally uses
   Math.random() inside useMemo: the random layout is computed once on mount. */
import { useMemo } from 'react'
import * as THREE from 'three'
import type { KoiConfig } from './koiConfig'

const STEM = new THREE.Color('#2f5a3c')
const GRASS = new THREE.Color('#4c9367')

export function PondFoliage({ cfg }: { cfg: KoiConfig }) {
  // Reeds + grasses live on the far shoreline (beyond the water's back edge),
  // never floating in the open water.
  const reeds = useMemo(() => {
    const z0 = -cfg.waterDepth / 2
    return Array.from({ length: 30 }, () => ({
      x: (Math.random() - 0.5) * cfg.waterWidth * 0.95,
      z: z0 - 0.5 - Math.random() * 5,
      h: 0.9 + Math.random() * 1.3,
      tilt: (Math.random() - 0.5) * 0.3,
      rot: Math.random() * Math.PI,
    }))
  }, [cfg])

  const grasses = useMemo(() => {
    const z0 = -cfg.waterDepth / 2
    return Array.from({ length: 46 }, () => ({
      x: (Math.random() - 0.5) * cfg.waterWidth * 1.05,
      z: z0 - 1 - Math.random() * 10,
      h: 0.3 + Math.random() * 0.7,
      rot: Math.random() * Math.PI * 2,
      lean: (Math.random() - 0.5) * 0.5,
    }))
  }, [cfg])

  return (
    <group>
      {reeds.map((r, i) => (
        <mesh key={`reed-${i}`} position={[r.x, r.h / 2, r.z]} rotation={[r.tilt, r.rot, r.tilt]}>
          <cylinderGeometry args={[0.012, 0.03, r.h, 5]} />
          <meshStandardMaterial color={STEM} roughness={0.94} />
        </mesh>
      ))}

      {grasses.map((g, i) => (
        <mesh key={`grass-${i}`} position={[g.x, g.h / 2, g.z]} rotation={[g.lean, g.rot, g.lean * 0.5]}>
          <boxGeometry args={[0.026, g.h, 0.008]} />
          <meshStandardMaterial color={GRASS} roughness={0.9} />
        </mesh>
      ))}
    </group>
  )
}
