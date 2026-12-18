import { useEffect, useRef, useState, type RefObject } from 'react'
import type { FluidSim } from './FluidSim'
import { inkConfig } from './inkConfig'
import { onInkClear } from './inkSelection'
import { getSharedFluid } from './sharedFluid'

type HeroFluidProps = {
  /** sRGB hex of the currently selected ink */
  color: string
  /** dark vs light water/glass tint */
  isDark: boolean
  nameShadow?: RefObject<HTMLSpanElement | null>
}

/**
 * Mounts the visit-wide fluid (see sharedFluid) into this hero. The simulation
 * and its canvas outlive the component: leaving a page detaches them, the next
 * hero re-attaches them, so painted ink carries across routes.
 */
export function HeroFluid({ color, isDark, nameShadow }: HeroFluidProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const simRef = useRef<FluidSim | null>(null)
  const colorRef = useRef(color)
  const isDarkRef = useRef(isDark)
  const [unsupported, setUnsupported] = useState(false)

  // Keep latest prop values available to the imperative loop.
  useEffect(() => {
    colorRef.current = color
    simRef.current?.setColor(color)
  }, [color])

  useEffect(() => {
    isDarkRef.current = isDark
    simRef.current?.setTheme(isDark)
  }, [isDark])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const shared = getSharedFluid()
    const { sim, canvas } = shared
    if (!sim) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- WebGL capability probe
      setUnsupported(true)
      return
    }

    simRef.current = sim
    sim.setColor(colorRef.current)
    sim.setTheme(isDarkRef.current)
    container.appendChild(canvas)

    const sizeToContainer = () => {
      const rect = container.getBoundingClientRect()
      if (rect.width < 2 || rect.height < 2) return
      sim.resize(rect.width, rect.height)
      // Only once, even if the visitor clears the ink or changes pages.
      if (shared.seeded) return
      shared.seeded = true
      const name = nameShadow?.current
      if (name) {
        // A one-line name can reach well into the right half on tablets.
        // Use the actual line wrap and space below the role for this first mark.
        const compact = rect.width <= inkConfig.compact.maxWidth
        const singleLine = name.offsetHeight < 1.5 * parseFloat(getComputedStyle(name).lineHeight)
        const copy = name.closest<HTMLElement>('.hero-id')
        const copyBottom = copy ? copy.offsetTop + copy.offsetHeight : rect.height * 0.6
        sim.marble(isDarkRef.current, compact || singleLine ? copyBottom : null)
      } else {
        sim.addSplat(0.35, 0.55, 0.0, 0.002, true)
        sim.addSplat(0.62, 0.42, -0.002, 0.0, true)
      }
    }
    sizeToContainer()

    const ro = new ResizeObserver(sizeToContainer)
    ro.observe(container)

    const offClear = onInkClear(() => sim.clear())

    // ── Pointer → ink dropper ──
    const pointer = { x: 0, y: 0, has: false }
    // Where a mouse is, for leaning the view (touch paints but doesn't lean).
    const mouse = { x: 0, y: 0, over: false }

    const toUv = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect()
      return {
        x: (clientX - rect.left) / rect.width,
        y: 1 - (clientY - rect.top) / rect.height,
      }
    }

    const move = (clientX: number, clientY: number) => {
      const p = toUv(clientX, clientY)
      if (!pointer.has) {
        pointer.x = p.x
        pointer.y = p.y
        pointer.has = true
        return
      }
      const dx = p.x - pointer.x
      const dy = p.y - pointer.y
      pointer.x = p.x
      pointer.y = p.y
      if (Math.abs(dx) > 1e-5 || Math.abs(dy) > 1e-5) {
        sim.addSplat(p.x, p.y, dx, dy)
      }
    }

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') {
        mouse.x = e.clientX
        mouse.y = e.clientY
        mouse.over = true
      }
      move(e.clientX, e.clientY)
    }
    const onPointerDown = (e: PointerEvent) => {
      const p = toUv(e.clientX, e.clientY)
      pointer.x = p.x
      pointer.y = p.y
      pointer.has = true
      // A gentle press releases a bloom even without movement.
      sim.addSplat(p.x, p.y, 0, 0.0015, true)
    }
    const onPointerLeave = () => {
      pointer.has = false
      mouse.over = false
    }

    container.addEventListener('pointermove', onPointerMove)
    container.addEventListener('pointerdown', onPointerDown)
    container.addEventListener('pointerleave', onPointerLeave)

    // ── The eye the water is seen from ──
    // The viewer sits over the middle of the viewport, so as the hero scrolls
    // the view tilts into the water and the paper slides beneath the ink. A
    // mouse leans the view a little further, eased so it drifts rather than
    // jumps. Reduced motion keeps the eye still, straight over the middle.
    const stillEye = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const lean = { x: 0, y: 0 }
    const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
    const placeEye = (elapsed: number) => {
      if (stillEye) return
      const rect = container.getBoundingClientRect()
      if (rect.width < 2 || rect.height < 2) return
      const midX = window.innerWidth / 2
      const midY = window.innerHeight / 2
      const k = inkConfig.depth.lean
      const toX = mouse.over ? ((mouse.x - midX) / rect.width) * k : 0
      const toY = mouse.over ? (-(mouse.y - midY) / rect.height) * k : 0
      const ease = 1 - Math.exp(-elapsed * 4)
      lean.x += (toX - lean.x) * ease
      lean.y += (toY - lean.y) * ease
      const eyeX = clamp((midX - rect.left) / rect.width + lean.x, -0.3, 1.3)
      const eyeY = clamp(1 - (midY - rect.top) / rect.height + lean.y, -0.5, 1.5)
      sim.setEye(eyeX, eyeY)
      // The lettering stays on the front plane. Its shadow on the ink shifts
      // away from the same viewpoint that the water uses for refraction.
      if (nameShadow?.current) {
        const offset = `${((0.5 - eyeX) * 32).toFixed(1)}px ${((eyeY - 0.5) * 22).toFixed(1)}px`
        if (offset !== lastOffset) {
          nameShadow.current.style.translate = offset
          lastOffset = offset
        }
      }
    }

    // ── Render loop on the wall clock ──
    // The loop pauses while the hero is off-screen. The time it missed is
    // applied as a single fade when it resumes (the clock is shared across
    // pages), so ink fades with real time and never freezes.
    let lastOffset = ''
    let raf = 0
    let visible = true

    const loop = (now: number) => {
      const elapsed = shared.clock === null ? 0 : Math.max(0, (now - shared.clock) / 1000)
      shared.clock = now
      const dt = Math.min(elapsed, 1 / 60)
      if (elapsed - dt > 0.1) sim.fade(elapsed - dt)
      sim.step(dt)
      placeEye(Math.min(elapsed, 0.1))
      sim.render()
      raf = visible ? requestAnimationFrame(loop) : 0
    }

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting
        if (visible && !raf) raf = requestAnimationFrame(loop)
      },
      { threshold: 0 },
    )
    io.observe(container)
    raf = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(raf)
      offClear()
      ro.disconnect()
      io.disconnect()
      container.removeEventListener('pointermove', onPointerMove)
      container.removeEventListener('pointerdown', onPointerDown)
      container.removeEventListener('pointerleave', onPointerLeave)
      // Leave the canvas where it is: the next hero's appendChild moves it over.
      // Detaching here would leave a frame with no canvas on screen, which reads
      // as a blink during a route change. Never disposed — the fluid outlives us.
      simRef.current = null
    }
  }, [nameShadow])

  return <div ref={containerRef} className={`hero-fluid ${unsupported ? 'is-fallback is-still' : ''}`} />
}
