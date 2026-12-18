import { lazy, Suspense, useRef } from 'react'
import { profile } from '../data/profile'
import { inkConfig, resolveSwatch } from '../hero/fluid/inkConfig'
import { clearInk, useActiveInk } from '../hero/fluid/inkSelection'
// import { FlapBoard } from '../components/FlapBoard'
import { InkCursor } from '../hero/InkCursor'
import { InkNote } from '../hero/InkNote'
import { useIsDark } from '../hooks/useIsDark'
import { useReducedMotion } from '../hooks/useReducedMotion'

const HeroFluid = lazy(() =>
  import('../hero/fluid/HeroFluid').then((m) => ({ default: m.HeroFluid })),
)

export function Hero() {
  const nameShadow = useRef<HTMLSpanElement>(null)
  const isDark = useIsDark()
  const reduced = useReducedMotion()
  const [activeId, setActiveId] = useActiveInk()
  const swatches = inkConfig.swatches.map((s) => resolveSwatch(s, isDark))
  const active = swatches.find((s) => s.id === activeId) ?? swatches[0]

  return (
    <section id="hero" className="hero">
      {!reduced && <InkCursor />}
      {reduced ? (
        <div className="hero-fluid is-fallback is-still" aria-hidden="true" />
      ) : (
        <Suspense fallback={<div className="hero-fluid is-fallback" aria-hidden="true" />}>
          <HeroFluid color={active.hex} isDark={isDark} nameShadow={nameShadow} />
        </Suspense>
      )}
      <div className="hero-frame" aria-hidden="true" />
      <div className="hero-watermark" aria-hidden="true">
        墨と水
      </div>

      <div className="scene-overlay">
        <div className="hero-id">
          <span className="scene-eyebrow">
            <span className="status-led" />
            {profile.location}
          </span>
          <h1 className="hero-name">
            <span className="hero-name-shadow" ref={nameShadow} aria-hidden="true">{profile.name}</span>
            Kamlesh <em>Kumar</em>
          </h1>
          <p className="hero-role">{profile.title}</p>
          {/* Split-flap highlights board — parked, not finished. To switch it
              back on, uncomment the import above and this line. The component
              is src/components/FlapBoard.tsx, its lines are
              src/data/highlights.ts, and its styles are still in index.css
              under ".flap" (plus the --flap-* tokens in the theme blocks). */}
          {/* <FlapBoard /> */}
        </div>

      </div>

      {!reduced && <InkNote />}

      {/* Pinned to the hero, not to the copy: it shares the right rail with the
          ink dock and stays at the bottom while the copy centres. */}
      <a className="hero-scroll" href="#experience" aria-label="Scroll to experience">
        <span className="hero-scroll-label">scroll</span>
        <span className="hero-scroll-line" aria-hidden="true" />
      </a>

      {/* Ink dock: the instruction sits with the swatches rather than across the
          hero from them, so it's obvious what the circles are for. */}
      {!reduced && (
        <div className="ink-dock">
          <p className="ink-dock-hint">
            <span className="ink-dock-hint-lead">Change colour</span>
          </p>
          <div className="ink-picker" role="group" aria-label="Ink color">
            {swatches.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`ink-swatch ${s.id === activeId ? 'is-active' : ''}`}
                style={{ background: s.hex }}
                onPointerEnter={() => setActiveId(s.id)}
                onFocus={() => setActiveId(s.id)}
                onClick={() => setActiveId(s.id)}
                aria-pressed={s.id === activeId}
                aria-label={`${s.name} ink`}
                title={s.name}
              />
            ))}
            {/* Reset sits in the same panel it acts on, set apart by a hairline so it
                reads as an action, not a sixth colour. Outlined, not filled, for the
                same reason. */}
            <span className="ink-picker-divider" aria-hidden="true" />
            <button type="button" className="ink-clear" onClick={clearInk} aria-label="Clear colour">
              <svg className="ink-clear-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.6 19.5 3.9 14.8a1.6 1.6 0 0 1 0-2.3l8.7-8.7a1.6 1.6 0 0 1 2.3 0l5.3 5.3a1.6 1.6 0 0 1 0 2.3L11.9 19.5" /><path d="M8.6 19.5H20" /><path d="m7.3 10.9 6.3 6.3" /></svg>
              <span className="ink-clear-tip" aria-hidden="true">
                Clear colour
              </span>
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
