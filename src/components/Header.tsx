import { useEffect, useState, type Ref } from 'react'
import { Link } from 'react-router-dom'
import { CvMenu } from './CvMenu'
import { ThemeToggle } from './ThemeToggle'

const LINKS = [
  { href: '#about', label: 'About' },
  { href: '#experience', label: 'Experience' },
  { href: '#education', label: 'Education' },
  { href: '#lab', label: 'Projects' },
  { href: '#recognition', label: 'Recognition' },
  { href: '#testimonials', label: 'Testimonials' },
  { href: '#contact', label: 'Contact' },
]

export function Header({ ref }: { ref?: Ref<HTMLElement> }) {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const [current, setCurrent] = useState('')

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // The section crossing the middle of the screen is the current one.
  useEffect(() => {
    const seen = new IntersectionObserver(
      (entries) => {
        for (const { isIntersecting, target } of entries) {
          const href = `#${target.id}`
          setCurrent((now) => (isIntersecting ? href : now === href ? '' : now))
        }
      },
      { rootMargin: '-50% 0px -50% 0px' },
    )
    LINKS.forEach(({ href }) => {
      const section = document.querySelector(href)
      if (section) seen.observe(section)
    })
    return () => seen.disconnect()
  }, [])

  return (
    <header ref={ref} className={`nav ${scrolled ? 'is-scrolled' : ''} ${open ? 'is-menu-open' : ''}`}>
      <div className="nav-inner">
        {/* Seal only — the name is the h1 right below, so repeating it here
            just doubles it. The seal keeps the link clickable and branded;
            the accessible name moves to aria-label since 墨 is decorative. */}
        <a className="nav-brand" href="#top" aria-label="Back to top" onClick={() => setOpen(false)}>
          <span className="nav-seal" aria-hidden="true">
            墨
          </span>
        </a>

        <div className="nav-end">
          <nav className={`nav-links ${open ? 'is-open' : ''}`} aria-label="Sections">
            {LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="nav-link"
                aria-current={current === link.href ? 'location' : undefined}
                onClick={() => setOpen(false)}
              >
                {link.label}
              </a>
            ))}
            <Link to="/startups" className="nav-link nav-link--accent" onClick={() => setOpen(false)}>
              Startups ↗
            </Link>
          </nav>
          {/* Outside the drawer, so a phone shows the CV without opening the menu. */}
          <CvMenu />

          <ThemeToggle />

          <button
            type="button"
            className="nav-menu"
            aria-expanded={open}
            aria-label="Toggle navigation"
            onClick={() => setOpen((v) => !v)}
          >
            <span />
            <span />
          </button>
        </div>
      </div>
    </header>
  )
}
