import { useRef, useState } from 'react'
import { Reveal } from '../components/ui/Reveal'
import { profile } from '../data/profile'
import { testimonials, type Testimonial } from '../data/testimonials'

function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
}

function Avatar({ person }: { person: Testimonial }) {
  const [failed, setFailed] = useState(false)
  if (person.avatar && !failed) {
    return (
      <img
        className="tm-avatar"
        src={person.avatar}
        alt=""
        width={56}
        height={56}
        loading="lazy"
        onError={() => setFailed(true)}
      />
    )
  }
  return (
    <span className="tm-avatar tm-avatar--initials" aria-hidden="true">
      {initials(person.name)}
    </span>
  )
}

function Person({ person }: { person: Testimonial }) {
  return (
    <header className="tm-head">
      <Avatar person={person} />
      <div className="tm-id">
        <div className="tm-name">{person.name}</div>
        <div className="tm-title">{person.title}</div>
      </div>
    </header>
  )
}

function Card({ person, copy, onRead }: { person: Testimonial; copy: boolean; onRead: () => void }) {
  return (
    <figure className="tm-card" aria-hidden={copy || undefined}>
      <span className="tm-glyph" aria-hidden="true">
        &rdquo;
      </span>
      <Person person={person} />
      <blockquote className="tm-quote">{person.quote}</blockquote>
      {/* Its hit area covers the whole card. */}
      <button
        type="button"
        className="proof-link tm-more"
        tabIndex={copy ? -1 : undefined}
        aria-label={`Read all of what ${person.name} wrote`}
        onClick={onRead}
      >
        Read all
      </button>
    </figure>
  )
}

export function TestimonialsSection() {
  const dialog = useRef<HTMLDialogElement>(null)
  const [reading, setReading] = useState(testimonials[0])
  if (testimonials.length === 0) return null

  const read = (person: Testimonial) => {
    setReading(person)
    dialog.current?.showModal()
    window.__lenis?.stop()
  }

  // Duplicate the list so the marquee can translate -50% and loop seamlessly.
  const loop = [...testimonials, ...testimonials]

  return (
    <section id="testimonials" className="section tm-section">
      <div className="section-inner">
        <Reveal>
          <div className="section-head">
            <div>
              <h2 className="section-title section-title--marked">
                <span className="section-mark" aria-hidden="true">
                  声
                </span>
                Testimonials
              </h2>
            </div>
            <div className="tm-lead">
              <p className="section-lead">
                Three managers and a mentor on what it’s like to work with me.
              </p>
              <a
                className="proof-link tm-linkedin"
                href={profile.links.recommendations}
                target="_blank"
                rel="noopener noreferrer"
              >
                Read them on LinkedIn ↗
              </a>
            </div>
          </div>
        </Reveal>
      </div>

      <Reveal>
        <div className="tm-marquee">
          <div className="tm-track">
            {loop.map((person, i) => (
              <Card
                key={`${person.name}-${i}`}
                person={person}
                copy={i >= testimonials.length}
                onRead={() => read(person)}
              />
            ))}
          </div>
        </div>
      </Reveal>

      <dialog
        ref={dialog}
        className="tm-dialog"
        aria-label={`Recommendation from ${reading.name}`}
        data-lenis-prevent
        onClose={() => window.__lenis?.start()}
        onClick={(event) => event.target === event.currentTarget && event.currentTarget.close()}
      >
        <div className="tm-dialog-body">
          <Person person={reading} />
          <blockquote className="tm-dialog-quote">{reading.quote}</blockquote>
          <form method="dialog">
            <button className="btn btn--ghost">Close</button>
          </form>
        </div>
      </dialog>
    </section>
  )
}
