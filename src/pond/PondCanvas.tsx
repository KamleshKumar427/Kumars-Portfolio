/**
 * R3F canvas wrapper — the lazy-loaded chunk so Three.js for the pond never
 * blocks first paint. Default export for React.lazy().
 */
import { Suspense, useState, type RefObject } from 'react'
import { Canvas } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import type { KoiConfig } from './koiConfig'
import type { PondLight } from './daylight'
import { PondScene, type Hand, type Tap } from './PondScene'

type Props = {
  cfg: KoiConfig
  epoch: number
  active: boolean
  reduced?: boolean
  light: RefObject<PondLight>
  feedQueue: RefObject<Tap[]>
  hand: RefObject<Hand>
  tags: RefObject<HTMLElement | null>
  meeting: boolean
  settled: boolean
  onImpact: () => void
  onSplash: () => void
  onMeal: (fish: number, left: number) => void
  onReady: (liveWater: boolean) => void
}

export default function PondCanvas({ cfg, active, ...scene }: Props) {
  const cameraPosition: [number, number, number] =
    cfg.cameraAngle === 'topdown' ? [0, 11, 0.001] : [0, 7.6, 5.6]

  // Give up sharpness before smoothness on a GPU that can't keep up.
  const [sharpness, setSharpness] = useState(1.5)

  return (
    <Canvas
      className="koi-canvas"
      frameloop={active ? 'always' : 'demand'}
      dpr={[Math.min(1, sharpness), sharpness]}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      camera={{ position: cameraPosition, fov: 42, near: 0.1, far: 100 }}
      onCreated={({ camera }) => camera.lookAt(0, 0, 0)}
    >
      {active && <PerformanceMonitor bounds={() => [45, 100]} onDecline={() => setSharpness(s => Math.max(0.7, s - 0.3))} />}
      <Suspense fallback={null}>
        <PondScene cfg={cfg} {...scene} />
      </Suspense>
    </Canvas>
  )
}
