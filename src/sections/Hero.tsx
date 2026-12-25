import { useRef, useState } from 'react'
import { heroStories } from '../data/heroStories'
import { profile } from '../data/profile'
// import { FlapBoard } from '../components/FlapBoard'
import { useOneLine } from '../hero/useOneLine'
import { useTabAutoplay } from '../hooks/useTabAutoplay'

/** How long each drawing stays, with the time it takes to draw it. */
const DWELL_MS = 7000

/**
 * One line that never leaves the paper draws the thesis, then the work, and
 * the red dot goes in last. It goes round once and comes to rest where it began.
 */
export function Hero() {
  const section = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const hover = useRef<number | undefined>(undefined)
  const [at, setAt] = useState(0)
  const story = heroStories[at]
  useOneLine({ stage: section, canvas, box }, story.drawing)

  const auto = useTabAutoplay(section)
  const following = (at + 1) % heroStories.length
  const next = () => {
    setAt(following)
    if (following === 0) auto.stop()
  }
  const choose = (i: number) => {
    setAt(i)
    auto.stop()
  }

  return (
    <section id="hero" className="hero hero--line" ref={section}>
      <canvas ref={canvas} className="hero-line" aria-hidden="true" />

      <div className="hero-layout">
        <div className="hero-id">
          <span className="scene-eyebrow">
            <span className="status-led" />
            {profile.location}
          </span>
          <h1 className="hero-name">
            Kamlesh <em>Kumar</em>
          </h1>
          <p className="hero-role">{profile.title}</p>
          {/* Split-flap highlights board, parked, not finished. To switch it
              back on, uncomment the import above and this line. The component
              is src/components/FlapBoard.tsx, its lines are
              src/data/highlights.ts, and its styles are still in index.css
              under ".flap" (plus the --flap-* tokens in the theme blocks). */}
          {/* <FlapBoard /> */}
        </div>

        {/* Where the drawing goes: the canvas reads this box's place. */}
        <div ref={box} className="hero-drawing" aria-hidden="true" onClick={() => choose(following)} />

        <div className="hero-stories" {...auto.hold}>
          <div className="hero-tabs" role="group" aria-label="What the line draws">
            {heroStories.map((item, i) => (
              <button
                key={item.drawing}
                type="button"
                className="hero-tab"
                aria-pressed={i === at}
                onClick={() => choose(i)}
                onPointerEnter={(event) => {
                  if (event.pointerType !== 'mouse') return
                  window.clearTimeout(hover.current)
                  hover.current = window.setTimeout(() => setAt(i), 160)
                }}
                onPointerLeave={() => window.clearTimeout(hover.current)}
              >
                {item.label}
                {i === at && auto.enabled ? (
                  <span
                    className="hero-tab-progress"
                    aria-hidden="true"
                    style={{ animationDuration: `${DWELL_MS}ms`, animationPlayState: auto.running ? 'running' : 'paused' }}
                    onAnimationEnd={next}
                  />
                ) : null}
              </button>
            ))}
          </div>
          {/* All four take the same place, so the tallest sets the height and
              nothing moves when they change. */}
          <div className="hero-captions">
            {heroStories.map((item) => (
              <a key={item.drawing} className={`hero-caption${item === story ? ' is-on' : ''}`} href={item.href}>
                <span className="hero-caption-text">{item.text}</span>
                <span className="hero-caption-arrow" aria-hidden="true">&nbsp;↓</span>
              </a>
            ))}
          </div>
        </div>
      </div>

      <a className="hero-scroll" href="#experience" aria-label="Scroll to experience">
        <span className="hero-scroll-label">scroll</span>
        <span className="hero-scroll-line" aria-hidden="true" />
      </a>
    </section>
  )
}
