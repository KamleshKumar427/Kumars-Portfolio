import { Link } from 'react-router-dom'
import { SiteFooter } from './components/SiteFooter'
import { useSeo } from './hooks/useSeo'
import { seo } from './data/seo'
import { InkWriting } from './ink/InkWriting'

/** Any address that isn't a page. It used to be a blank screen. */
export function NotFound() {
  useSeo({ ...seo.home, title: 'Page not found — Kamlesh Kumar' })
  return (
    <>
      <main id="top" className="not-found ink-stage">
        <InkWriting as="h1" className="contact-title" from="無" now>
          <em>Nothing</em> is written here.
        </InkWriting>
        <div className="contact-actions">
          <Link className="btn btn--seal" to="/">
            ← Home
          </Link>
        </div>
      </main>
      <SiteFooter />
    </>
  )
}
