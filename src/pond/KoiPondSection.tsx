/**
 * ════════════════════════════════════════════════════════════════
 *  "Feed my pet" — the Lab chapter's interactive koi pond (§8 Fish).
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
  type ReactNode,
  type RefObject,
  type MouseEvent,
} from 'react'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { detectPondTier } from './capability'
import { koiConfig, liteConfig, type KoiConfig } from './koiConfig'
import { ShoreSound, type PondSoundHandle } from './ShoreSound'
import { usePondPin } from './usePondPin'
import { ThemeSwitch } from '../components/ThemeToggle'
import { useIsDark } from '../hooks/useIsDark'

const PondCanvas = lazy(() => import('./PondCanvas'))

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
  const [pondDark, setPondDark] = useState<boolean | null>(null)
  const dark = pondDark ?? pageDark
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
  const [mounted, setMounted] = useState(false)
  const [ready, setReady] = useState(false)
  const fedRef = useRef(false)
  const feedQueue = useRef<{ x: number; y: number }[]>([])
  const timerRef = useRef<number | undefined>(undefined)

  const interactive = tier !== 'none' && !failed
  const pinEnabled = interactive && !reduced

  const onEnterRef = useRef<() => void>(() => {})
  const release = usePondPin(sectionRef, {
    enabled: pinEnabled,
    onEnter: () => onEnterRef.current(),
  })

  const fadeAndRelease = useCallback(() => {
    release()
  }, [release])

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
  function handleFeed(event: MouseEvent<HTMLElement>) {
    if (!interactive || (event.target as Element).closest('button')) return
    const rect = event.currentTarget.getBoundingClientRect()
    // Keep taps made during a cold start. The 3D scene consumes them on its
    // next frame using the same camera as a tap on already-moving water.
    if (feedQueue.current.length >= cfg.limits.maxFoodPoints) feedQueue.current.shift()
    feedQueue.current.push({
      x: 2 * (event.clientX - rect.left) / rect.width - 1,
      y: 1 - 2 * (event.clientY - rect.top) / rect.height,
    })
    if (fedRef.current) return
    fedRef.current = true
    window.clearTimeout(timerRef.current)
    fadeAndRelease()
  }
  const handleImpact = useCallback(() => soundRef.current?.drop(), [])
  const handleReady = useCallback(() => setReady(true), [])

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
      if (!coverage) feedQueue.current.length = 0
      setActive(coverage > 0)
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
    <section id="koi-section" ref={sectionRef} data-theme={dark ? 'dark' : 'light'} onClick={handleFeed}
      className={`koi-section${ready && interactive ? ' is-ready' : ''}`} aria-label="Feed my pet — an interactive koi pond">
      {mounted && interactive && (
        <PondErrorBoundary onFailure={() => setFailed(true)}>
          <Suspense fallback={null}>
            <PondCanvas epoch={waveStart} active={active || !ready} cfg={cfg} reduced={reduced} dark={dark}
              feedQueue={feedQueue} onImpact={handleImpact} onReady={handleReady} />
          </Suspense>
        </PondErrorBoundary>
      )}

      <div className="pond-sound-rail">
        <div className="pond-controls" role="group" aria-label="Pond settings">
          <ThemeSwitch isDark={dark} label={`Switch pond to ${dark ? 'light' : 'dark'} mode`}
            toggle={() => setPondDark(!dark)} />
          <ShoreSound epoch={waveStart} pondRef={soundRef} />
        </div>
      </div>

      <div className="scene-overlay">
        <div className="scene-titleblock">
          <span className="scene-eyebrow">鯉 — Take some rest!! </span>
          <h2 className="scene-title">
            Feed my <em>pets</em>, koi!
          </h2>
          <p className="scene-cue">
            <span className="scene-cue-dot" />
            {interactive ? 'click to drop food into the water' : 'a quiet pond'}
          </p>
        </div>
      </div>

      {pinEnabled && (
        <div className="koi-scrollcue" aria-hidden="true">
          scroll to continue <span className="koi-scrollcue-arrow">↓</span>
        </div>
      )}
    </section>
  )
}
