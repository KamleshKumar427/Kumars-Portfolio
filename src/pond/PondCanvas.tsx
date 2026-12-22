/**
 * R3F canvas wrapper — the lazy-loaded chunk so Three.js for the pond never
 * blocks first paint. Default export for React.lazy().
 */
import { Suspense, type RefObject } from 'react'
import { Canvas } from '@react-three/fiber'
import type { KoiConfig } from './koiConfig'
import { PondScene } from './PondScene'

type Props = {
  cfg: KoiConfig
  epoch: number
  active: boolean
  reduced?: boolean
  night: RefObject<number>
  feedQueue: RefObject<{ x: number; y: number }[]>
  onImpact: () => void
  onReady: (liveWater: boolean) => void
}

export default function PondCanvas({ cfg, epoch, active, reduced, night, feedQueue, onImpact, onReady }: Props) {
  const cameraPosition: [number, number, number] =
    cfg.cameraAngle === 'topdown' ? [0, 11, 0.001] : [0, 7.6, 5.6]

  return (
    <Canvas
      className="koi-canvas"
      frameloop={active ? 'always' : 'demand'}
      dpr={[1, 1.5]}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      camera={{ position: cameraPosition, fov: 42, near: 0.1, far: 100 }}
      onCreated={({ camera }) => camera.lookAt(0, 0, 0)}
    >
      <Suspense fallback={null}>
        <PondScene epoch={epoch} cfg={cfg} reduced={reduced} night={night} feedQueue={feedQueue} onImpact={onImpact} onReady={onReady} />
      </Suspense>
    </Canvas>
  )
}
