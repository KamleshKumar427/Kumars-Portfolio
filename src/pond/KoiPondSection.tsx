/**
 * ════════════════════════════════════════════════════════════════
 *  "Feed my koi" — the interactive pond in the middle of the page.
 *
 *  · Prepares one frame at idle and sleeps until the pond is visible.
 *  · Finite GSAP ScrollTrigger pin; releases on first feed OR ~6s.
 *  · prefers-reduced-motion → no pin, slow drift, reduced feed FX.
 *  · No WebGL → calm static pond fallback.
 * ════════════════════════════════════════════════════════════════
 */
import {
  Component,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
  type MouseEvent,
  type PointerEvent,
} from 'react'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { detectPondTier } from './capability'
import { koiConfig, liteConfig, type KoiConfig } from './koiConfig'
import { ShoreSound, type PondSoundHandle } from './ShoreSound'
import { usePondPin } from './usePondPin'
import { usePondCycle } from './usePondCycle'
import { InkCursor } from '../hero/InkCursor'
import { useIsDark } from '../hooks/useIsDark'
import { PondSky } from './PondSky'
import { PondCue, type PondCueHandle } from './PondCue'
import { koiVarieties } from './varieties'
import type { Hand, Tap } from './PondScene'

const PondCanvas = lazy(() => import('./PondCanvas'))

/** How long the koi show their names when the visitor first arrives. */
const meetingMs = 4600

/** If the 3D scene throws, show the static pond
 *  instead of white-screening the whole page. */
class PondErrorBoundary extends Component<
  { children: ReactNode; onFailure: () => void },
  { failed: boolean }
> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch() { this.props.onFailure() }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

export function KoiPondSection({ headerRef }: { headerRef: RefObject<HTMLElement | null> }) {
  const sectionRef = useRef<HTMLElement>(null)
  const soundRef = useRef<PondSoundHandle>(null)
  const reduced = useReducedMotion()
  const pageDark = useIsDark()
  const tier = useMemo(() => detectPondTier(), [])

  const cfg: KoiConfig = useMemo(() => {
    const base = tier === 'lite' ? liteConfig() : koiConfig
    if (!reduced) return base
    return {
      ...base,
      pelletsPerClick: Math.min(5, base.pelletsPerClick),
      swimSpeed: base.swimSpeed * 0.7,
    }
  }, [tier, reduced])

  const [waveStart] = useState(() => performance.now())
  const [failed, setFailed] = useState(false)
  const [active, setActive] = useState(false)
  const [arrived, setArrived] = useState(false)
  const [met, setMet] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [renderer, setRenderer] = useState<'water' | 'school' | null>(null)
  const ready = renderer !== null
  const fedRef = useRef(false)
  const feedQueue = useRef<Tap[]>([])
  const hand = useRef<Hand>({ x: 0, y: 0, over: false })
  const pour = useRef<{ x: number; y: number } | null>(null)
  const tagsRef = useRef<HTMLDivElement>(null)
  const cueRef = useRef<PondCueHandle>(null)
  const timerRef = useRef<number | undefined>(undefined)

  const interactive = tier !== 'none' && !failed
  const pinEnabled = interactive && !reduced
  // First the names, then how to feed them, then the sun. One thing at a time.
  const meeting = interactive && !met
  const settled = arrived && !meeting
  const { orb, light, hour, backdrop, playing, hold, turn, togglePlay } =
    usePondCycle(active && (ready || !interactive), settled, pageDark, reduced)

  const playLabel = `${playing ? 'Pause' : 'Play'} the pond’s day`

  const onEnterRef = useRef<() => void>(() => {})
  const release = usePondPin(sectionRef, {
    enabled: pinEnabled,
    onEnter: () => onEnterRef.current(),
  })

  const fadeAndRelease = useCallback(() => {
    release()
  }, [release])

  // Leaving early starts the introduction over on the next visit.
  useEffect(() => {
    if (!arrived || !ready || !active || met) return
    const id = window.setTimeout(() => setMet(true), meetingMs)
    return () => window.clearTimeout(id)
  }, [arrived, ready, active, met])

  // The pin's onEnter: arm the auto-release after 6s if the visitor hasn't fed.
  useEffect(() => {
    onEnterRef.current = () => {
      window.clearTimeout(timerRef.current)
      timerRef.current = window.setTimeout(() => {
        if (!fedRef.current) fadeAndRelease()
      }, 6000)
    }
  }, [fadeAndRelease])

  // First feed ends the pin immediately; later feeds just keep pulling the school.
  const feed = useCallback((tap: Tap) => {
    // Keep taps made during a cold start. The 3D scene consumes them on its
    // next frame using the same camera as a tap on already-moving water.
    if (feedQueue.current.length >= cfg.limits.maxFoodPoints) feedQueue.current.shift()
    feedQueue.current.push(tap)
    cueRef.current?.dropped()
    setMet(true)
    if (fedRef.current) return
    fedRef.current = true
    window.clearTimeout(timerRef.current)
    fadeAndRelease()
  }, [cfg, fadeAndRelease])

  const overControls = (event: { target: EventTarget }) => Boolean((event.target as Element).closest('.pond-controls, button'))
  function toScreen(event: MouseEvent<HTMLElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    return {
      x: 2 * (event.clientX - rect.left) / rect.width - 1,
      y: 1 - 2 * (event.clientY - rect.top) / rect.height,
    }
  }

  // A mouse feeds on the way down and keeps pouring while it is held. A
  // finger may be about to scroll, so touch waits for the finished tap.
  function handleDown(event: PointerEvent<HTMLElement>) {
    if (!interactive || event.pointerType === 'touch' || event.button !== 0 || overControls(event)) return
    pour.current = { x: event.clientX, y: event.clientY }
    feed(toScreen(event))
  }
  function handleMove(event: PointerEvent<HTMLElement>) {
    if (event.pointerType === 'touch') return
    const at = toScreen(event)
    hand.current.x = at.x
    hand.current.y = at.y
    hand.current.over = !overControls(event)
    const last = pour.current
    if (!last || !(event.buttons & 1)) { pour.current = null; return }
    if (Math.hypot(event.clientX - last.x, event.clientY - last.y) < 34) return
    pour.current = { x: event.clientX, y: event.clientY }
    feed({ ...at, grains: 1 })
  }
  function handleClick(event: MouseEvent<HTMLElement>) {
    if (!interactive || overControls(event)) return
    if ((event.nativeEvent as globalThis.PointerEvent).pointerType === 'touch') feed(toScreen(event))
  }
  const handleImpact = useCallback(() => soundRef.current?.drop(), [])
  const handleSplash = useCallback(() => soundRef.current?.splash(), [])
  const handleMeal = useCallback((fish: number, left: number) => cueRef.current?.ate(fish, left), [])
  const handleReady = useCallback((liveWater: boolean) => setRenderer(liveWater ? 'water' : 'school'), [])

  // Mount during idle time so geometry, shaders and the first underwater
  // pass are ready offscreen. The approach observer also covers fast scrolls.
  useEffect(() => {
    if (tier === 'none') return
    const warm = () => setMounted(true)
    const ric = window.requestIdleCallback
    if (ric) {
      const id = ric(warm, { timeout: 1400 })
      return () => window.cancelIdleCallback?.(id)
    }
    const id = window.setTimeout(warm, 1200)
    return () => window.clearTimeout(id)
  }, [tier])

  // Scrolling toward the pond takes priority over waiting for idle time.
  useEffect(() => {
    const el = sectionRef.current
    if (!el) return
    if (typeof IntersectionObserver === 'undefined') {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- legacy browser fallback
      setMounted(true)
      setActive(true)
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            setMounted(true)
            io.disconnect()
            break
          }
        }
      },
      { rootMargin: '200% 0px' },
    )
    io.observe(el)
    const header = headerRef.current
    const visible = new IntersectionObserver(([entry]) => {
      // In landscape the pond can be taller than the viewport. A screenful
      // of water should still hide the whole bar and bring up the full mix.
      const full = Math.min(entry.boundingClientRect.height, entry.rootBounds?.height ?? window.innerHeight)
      const coverage = Math.min(1, entry.intersectionRect.height / Math.max(1, full))
      const water = coverage * coverage * (3 - 2 * coverage)
      const navOpacity = (1 - water).toFixed(3)
      header?.style.setProperty('--pond-nav-opacity', navOpacity)
      header?.toggleAttribute('data-underwater', water >= 0.999)
      el.style.setProperty('--pond-nav-opacity', navOpacity)
      soundRef.current?.setPresence(water)
      if (!coverage) { feedQueue.current.length = 0; hand.current.over = false }
      setActive(coverage > 0)
      if (water >= 0.999) setArrived(true)
    }, { threshold: Array.from({ length: 101 }, (_, i) => i / 100) })
    visible.observe(el)
    return () => {
      io.disconnect()
      visible.disconnect()
      header?.style.removeProperty('--pond-nav-opacity')
      header?.removeAttribute('data-underwater')
    }
  }, [headerRef])

  useEffect(() => () => window.clearTimeout(timerRef.current), [])

  return (
    <>
    <section id="koi-section" ref={sectionRef} data-theme="dark"
      onPointerDown={handleDown} onPointerMove={handleMove} onPointerUp={() => { pour.current = null }}
      onPointerLeave={() => { hand.current.over = false; pour.current = null }} onClick={handleClick}
      className={`koi-section${ready && interactive ? ' is-ready' : ''}`} aria-labelledby="koi-title">
      {(!interactive || renderer !== 'water') && <div ref={backdrop} className="pond-night" style={{ opacity: Number(pageDark) }} aria-hidden="true" />}
      {mounted && interactive && (
        <PondErrorBoundary onFailure={() => setFailed(true)}>
          <Suspense fallback={null}>
            <PondCanvas epoch={waveStart} active={active || !ready} cfg={cfg} reduced={reduced} light={light}
              feedQueue={feedQueue} hand={hand} tags={tagsRef} meeting={meeting && arrived && ready} settled={settled} onImpact={handleImpact} onSplash={handleSplash} onMeal={handleMeal} onReady={handleReady} />
          </Suspense>
        </PondErrorBoundary>
      )}
      {interactive && (
        <div ref={tagsRef} className="koi-tags" data-meeting={meeting || undefined} aria-hidden="true">
          {koiVarieties.slice(0, cfg.fishCount).map(({ kanji, name }, i) => (
            <div key={name} className="koi-tag" style={{ '--turn-in': `${i * 90}ms` } as CSSProperties}><b>{kanji}</b><span>{name}</span></div>
          ))}
        </div>
      )}

      <PondSky orb={orb} hour={hour} arrived={settled} drawn={renderer === 'school' || !interactive} hold={hold} turn={turn} />

      <div className="pond-sound-rail">
        <div className="pond-controls" role="group" aria-label="Pond settings">
          <button type="button" className="pond-play" aria-label={playLabel} title={playLabel} onClick={togglePlay}>
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              {playing ? <path d="M8 6.5h2.6v11H8zm5.4 0H16v11h-2.6z" /> : <path d="M8.5 6v12l9.5-6z" />}
            </svg>
          </button>
          <ShoreSound epoch={waveStart} pondRef={soundRef} />
        </div>
      </div>

      <div className="scene-overlay">
        <div className="scene-titleblock">
          <h2 id="koi-title" className="section-title section-title--marked">
            <span className="section-mark" aria-hidden="true">鯉</span>
            <span key={String(meeting)} className="pond-title">{meeting ? 'Meet' : 'Feed'} my koi</span>
          </h2>
          {interactive ? <PondCue ref={cueRef} meeting={meeting} /> : <p className="pond-cue">A quiet pond. Take a break.</p>}
          {interactive && (
            <button type="button" className="pond-feed" onClick={() => feed({ x: 0.5 * Math.random() - 0.1, y: -0.3 * Math.random() })}>
              Drop some food
            </button>
          )}
        </div>
      </div>

      {pinEnabled && (
        <div className="koi-scrollcue" aria-hidden="true">
          Keep scrolling <span className="koi-scrollcue-arrow">↓</span>
        </div>
      )}
    </section>
    {/* Outside the section: the scroll pin would carry a fixed child with it. */}
    {interactive && <InkCursor within="koi-section" className="feed-cursor" glide={1} />}
    </>
  )
}
