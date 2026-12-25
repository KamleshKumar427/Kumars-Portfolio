import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Figures } from '../components/Figures'
import { RichText } from '../components/RichText'
import { Reveal } from '../components/ui/Reveal'
import { experience, splitPoint, type Experience } from '../data/experience'
import { WorkStage } from '../work/WorkStage'
import { scenes } from '../work/scenes'
import { useActs } from '../work/useActs'

function RowBody({ role }: { role: Experience }) {
  return (
    <>
      <div className="work-id">
        <div className="work-num">{role.n}</div>
        <div className="work-meta">
          {role.meta.map((line) => (
            <span key={line}>{line}</span>
          ))}
        </div>
      </div>
      {role.stats ? <Figures stats={role.stats} variant="margin" className="work-figures" /> : null}
      <div className="work-body">
        <div className="work-kicker">{role.kicker}</div>
        <h3 className="work-title">{role.title}</h3>
        <p className="work-summary">
          <RichText text={role.summary} />
        </p>
        <RolePoints role={role} />
        <ul className="tags">
          {role.tech.map((t) => (
            <li className="tag" key={t}>
              {t}
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}

/** How many points a role shows before "Show more". Four is enough to read
 *  the role at a glance; the rest are one tap away. */
const VISIBLE_POINTS = 4

/** The role's points: the first four always, the rest behind a toggle, with
 *  the stage that acts them out alongside. The extra points open in place
 *  (height animates; reduced motion just shows them), stay out of the tab
 *  order while closed, and closing scrolls the toggle back into view so the
 *  reader doesn't lose their place. */
function RolePoints({ role }: { role: Experience }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const toggleRef = useRef<HTMLButtonElement>(null)
  const acts = scenes[role.id]
  const count = open ? role.points.length : VISIBLE_POINTS
  const { show, act, playing, next, play } = useActs(count, '(max-width: 900px)')
  const extra = role.points.length - VISIBLE_POINTS

  const list = (from: number, to?: number) =>
    role.points.slice(from, to).map((point, i) => {
      const { label, text } = splitPoint(point)
      return (
        <div className={`work-point${from + i === act.at ? ' is-on' : ''}`} key={point} data-act>
          <span>
            <strong className="work-point-label">{label}</strong>
            {text}
          </span>
        </div>
      )
    })

  const toggle = () => {
    const closing = open
    setOpen(!open)
    // Opening goes straight to the first of the new points; closing, back to the last one left.
    if (!closing) play(VISIBLE_POINTS)
    else if (act.at >= VISIBLE_POINTS) play(VISIBLE_POINTS - 1)
    if (closing) {
      requestAnimationFrame(() => {
        const btn = toggleRef.current
        if (!btn) return
        const top = btn.getBoundingClientRect().top
        if (top < 80) {
          if (window.__lenis) window.__lenis.scrollTo(btn, { offset: -window.innerHeight / 3 })
          else btn.scrollIntoView({ block: 'center', behavior: 'smooth' })
        }
      })
    }
  }

  return (
    <div className="work-points-wrap">
      <div className="work-show" ref={show}>
        <div className="work-side" style={{ '--at': act.at / (count - 1) } as CSSProperties}>
          <WorkStage key={act.run} scene={acts[act.at]} playing={playing} onDone={next} />
        </div>
        <div className="work-reading">
          <div className="work-points">{list(0, VISIBLE_POINTS)}</div>
          {extra > 0 ? (
            <div id={id} className={`work-more${open ? ' is-open' : ''}`} inert={!open}>
              <div className="work-more-inner">
                <div className="work-points">{list(VISIBLE_POINTS)}</div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
      {extra > 0 ? (
        <button
          ref={toggleRef}
          type="button"
          className="work-more-toggle"
          aria-expanded={open}
          aria-controls={id}
          onClick={toggle}
        >
          {open ? 'Show less' : `Show ${extra} more`}
          <svg className="work-more-chevron" viewBox="0 0 12 12" aria-hidden="true">
            <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      ) : null}
    </div>
  )
}

/** A row with a link is clickable everywhere through a cover link laid over
 *  it. Links and buttons inside the row (the PR figure, "Show more") sit
 *  above the cover, so they work on their own: links can't nest. */
function WorkRow({ role, lit, onPoint }: { role: Experience; lit: boolean; onPoint: () => void }): ReactNode {
  return (
    <article
      id={`experience-${role.id}`}
      className={`work-row${role.href ? ' work-row--link' : ''}${lit ? ' is-lit' : ''}`}
      // Safari also sends a "move" when the page scrolls under a still pointer.
      onPointerMove={(e) => e.pointerType === 'mouse' && (e.movementX || e.movementY) && onPoint()}
    >
      {role.href ? (
        <a
          className="work-row-cover"
          href={role.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${role.kicker.split(' · ')[0]} (opens in a new tab)`}
        />
      ) : null}
      <RowBody role={role} />
      {role.href ? (
        <span className="work-row-arrow" aria-hidden="true">
          ↗
        </span>
      ) : null}
    </article>
  )
}

/** The job being read, which is the one lit up: whichever crosses the middle
 *  of the screen, or the one the visitor points at until they scroll on. */
function useReading() {
  const section = useRef<HTMLElement>(null)
  const [reading, setReading] = useState<string>()
  useEffect(() => {
    const rows = [...section.current!.querySelectorAll('.work-row')]
    const seen = new IntersectionObserver(
      () => {
        const middle = window.innerHeight / 2
        const row = rows.find((r) => {
          const { top, bottom } = r.getBoundingClientRect()
          return top <= middle && bottom > middle
        })
        setReading(row?.id.replace('experience-', ''))
      },
      { rootMargin: '-50% 0px -50% 0px' },
    )
    rows.forEach((row) => seen.observe(row))
    return () => seen.disconnect()
  }, [])
  return { section, reading, setReading }
}

export function WorkSection() {
  const { section, reading, setReading } = useReading()
  return (
    <section id="experience" className="section section--alt" ref={section}>
      <div className="section-inner">
        <Reveal>
          <div className="section-head">
            <div>
              <h2 className="section-title section-title--marked">
                <span className="section-mark" aria-hidden="true">
                  選
                </span>
                Experience
              </h2>
            </div>
          </div>
        </Reveal>

        <Reveal stagger>
          {experience.map((role) => (
            <WorkRow key={role.n} role={role} lit={role.id === reading} onPoint={() => setReading(role.id)} />
          ))}
        </Reveal>
      </div>
    </section>
  )
}
