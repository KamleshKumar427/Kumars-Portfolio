import { useRef } from 'react'
import { Figures } from '../components/Figures'
import { Reveal } from '../components/ui/Reveal'
import { education, type Education } from '../data/education'
import { useOneLine } from '../hero/useOneLine'

/** Two degrees as cards that mirror each other, each under the city it was in.
 *  One line runs under both cities, drawn again every time it comes into view. */
export function PathSection() {
  return (
    <section id="education" className="section">
      <div className="section-inner">
        <Reveal>
          <div className="section-head">
            <div>
              <h2 className="section-title section-title--marked">
                <span className="section-mark" aria-hidden="true">
                  道
                </span>
                Education
              </h2>
            </div>
          </div>
        </Reveal>

        <Reveal stagger className="degrees">
          {education.map((edu) => <Degree key={edu.id} edu={edu} />)}
        </Reveal>
      </div>
    </section>
  )
}

function Degree({ edu }: { edu: Education }) {
  const entry = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const line = useOneLine({ stage: entry, canvas, box }, edu.city.drawing, true)
  return (
    <article id={`education-${edu.id}`} className="degree" ref={entry}>
      <canvas ref={canvas} className="degree-line" role="img" aria-label={edu.city.alt} />
      {/* Where the city goes: the canvas reads this box's place. */}
      <div ref={box} className="degree-city" aria-hidden="true" onPointerEnter={() => line.current?.again()} />

      <div className="degree-card">
        <header>
          <h3 className="degree-school">{edu.school}</h3>
          <div className="degree-facts">
            <p className="degree-name">{edu.degree}</p>
            <p className="degree-period">{edu.period}</p>
          </div>
        </header>

        <Figures stats={edu.stats} />

        <div className="degree-part">
          <h4>{edu.project.label}</h4>
          <p>{edu.project.text}</p>
        </div>

        <div className="degree-part">
          <div className="degree-part-head">
            <h4>Courses</h4>
            <a className="record-link" href={edu.transcript} target="_blank" rel="noopener noreferrer">
              Transcript ↗
            </a>
          </div>
          <ul className="degree-courses">
            {edu.courses.map((course) => <li key={course}>{course}</li>)}
          </ul>
        </div>
      </div>
    </article>
  )
}
