import { useVisitCount } from '../hooks/useVisitCount'

/** The page's foot: the sign-off stands on one line, which ties itself into the
 *  heart in the middle and runs on. The copyright is centred under the heart,
 *  with the visit count beside it once it arrives. Contact links live in
 *  the Contact section, so they aren't repeated. */
export function SiteFooter() {
  const visits = useVisitCount()

  return (
    <footer className="footer">
      <p className="footer-credit">
        <span>Designed and built with</span>{' '}
        <svg viewBox="0 0 56 36" role="img" aria-label="love">
          <defs>
            <linearGradient id="footer-heart" gradientUnits="userSpaceOnUse" x2="56">
              <stop offset="0.05" />
              <stop offset="0.3" />
              <stop offset="0.7" />
              <stop offset="0.95" />
            </linearGradient>
          </defs>
          <path pathLength={1} d="M0 35.5C15 35.5 23 32 30 25 37 18 40 13 38 8.5 36 4 30 4.5 28 11 26 4.5 20 4 18 8.5 16 13 19 18 26 25 33 32 41 35.5 56 35.5" />
        </svg>{' '}
        <span>
          by <strong>Kamlesh</strong>
        </span>
      </p>
      <div className="footer-inner">
        <span>© {new Date().getFullYear()} 墨と水</span>
        {visits === null ? null : (
          <span className="footer-visits">{visits.toLocaleString('en-GB')} visits</span>
        )}
      </div>
    </footer>
  )
}
