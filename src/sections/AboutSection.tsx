import { Reveal } from '../components/ui/Reveal'
import { profile } from '../data/profile'

/**
 * The one place on the site that speaks in the first person. It says little on
 * purpose: everything below it (roles, degrees, projects) is the evidence.
 * Portrait on the left with the seal stamped on its corner; the statement hangs
 * from a large serif quote mark; the glance grid underneath leads with what
 * Kamlesh wants next (the first two rows carry the strong rule and the seal).
 */
/** Finland's flag (18:11, blue #002F6C cross) flying from a short pole, in
 *  the spirit of "made in Finland" marks. Drawn here, not the trademarked
 *  Avainlippu. Decorative: the row's text already says Finland. */
function FlagFinland() {
  return (
    <svg className="glance-flag" viewBox="0 0 22 18" width="22" height="18" aria-hidden="true" focusable="false">
      <rect className="glance-flag-pole" x="0.5" y="0" width="1.5" height="18" rx="0.75" />
      <g className="glance-flag-cloth">
        <rect x="2" y="0.5" width="18" height="11" fill="#fff" />
        <rect x="7" y="0.5" width="3" height="11" fill="#002f6c" />
        <rect x="2" y="4.5" width="18" height="3" fill="#002f6c" />
      </g>
    </svg>
  )
}

export function AboutSection() {
  const { about, aboutNote, greeting, glance, portrait } = profile

  return (
    <section id="about" className="section" aria-labelledby="about-title">
      <div className="section-inner about-layout">
        <Reveal className="about-portrait">
          <figure className="portrait">
            <div className="portrait-frame">
              {/* The figure moves as one on hover: the photo plus a tint that
                  darkens (light theme) or lightens (dark theme) its lower edge,
                  masked to the photo's own outline so the page stays clean. */}
              <div className="portrait-figure">
                <picture>
                  <source srcSet={portrait.avif} type="image/avif" />
                  <img
                    className="portrait-img"
                    src={portrait.src}
                    alt={portrait.alt}
                    width={portrait.width}
                    height={portrait.height}
                    loading="lazy"
                    decoding="async"
                  />
                </picture>
                <span
                  className="portrait-tint"
                  aria-hidden="true"
                  style={{ WebkitMaskImage: `url(${portrait.avif})`, maskImage: `url(${portrait.avif})` }}
                />
              </div>
              <span className="portrait-seal" aria-hidden="true">
                印
              </span>
            </div>
            <figcaption className="portrait-caption">{greeting}</figcaption>
          </figure>
        </Reveal>

        <div className="about-text">
          <Reveal>
            <h2 id="about-title" className="section-kicker about-kicker">
              私 — About
            </h2>
            <div className="about-statement">
              <span className="about-mark about-mark--open" aria-hidden="true">
                “
              </span>
              <p className="about-quote">
                {about}
                <span className="about-mark about-mark--close" aria-hidden="true">
                  ”
                </span>
              </p>
              <p className="about-quote-note">{aboutNote}</p>
            </div>
          </Reveal>

          <Reveal delay={0.08}>
            <dl className="glance">
              {glance.map((row, i) => (
                <div className={`glance-item${i < 2 ? ' glance-item--lead' : ''}`} key={row.label}>
                  <dt className="glance-label">{row.label}</dt>
                  <dd className="glance-value">
                    {'led' in row && row.led ? <span className="status-led" aria-hidden="true" /> : null}
                    {'flag' in row && row.flag === 'fi' ? <FlagFinland /> : null}
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
          </Reveal>
        </div>

        <a className="about-scroll" href="#experience">
          Scroll for details <span aria-hidden="true">↓</span>
        </a>
      </div>
    </section>
  )
}
