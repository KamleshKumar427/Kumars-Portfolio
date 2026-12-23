import { useState } from 'react'
import { Reveal } from '../components/ui/Reveal'
import { CvMenu } from '../components/CvMenu'
import { profile } from '../data/profile'
import { InkWriting } from '../ink/InkWriting'

/** The address itself copies when pressed, for anyone without a mail app. */
function CopyEmail() {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(profile.email)
    } catch {
      return // clipboard refused: the address is still there to select
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }
  return (
    <button type="button" className="contact-email" data-copied={copied} title="Copy email" onClick={copy}>
      <span>{profile.email}</span>
      <span role="status">{copied ? 'Copied' : ''}</span>
    </button>
  )
}

export function ContactSection() {
  return (
    <section id="contact" className="section section--alt ink-stage">
      <div className="contact-inner">
        <Reveal>
          <div className="section-kicker">結 — Contact</div>
        </Reveal>
        <InkWriting className="contact-title" from="結">
          Open to roles where <em>ownership</em> matters.
        </InkWriting>
        <Reveal delay={0.1} className="contact-actions-layer">
          <div className="contact-actions">
            <a className="btn btn--seal" href={`mailto:${profile.email}`}>
              Send email
            </a>
            <a className="btn btn--ghost" href={profile.links.linkedin} target="_blank" rel="noopener noreferrer">
              LinkedIn
            </a>
            <a className="btn btn--ghost" href={profile.links.github} target="_blank" rel="noopener noreferrer">
              GitHub
            </a>
            <CvMenu variant="button" />
          </div>
        </Reveal>
        <Reveal delay={0.12}>
          <p className="contact-meta">
            {profile.location} · <CopyEmail />
          </p>
        </Reveal>
      </div>
    </section>
  )
}
