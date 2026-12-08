import { Link, useLocation } from 'react-router-dom'

import { Button } from '../dashboard/pfa-ui'
import { saveCookieChoice, useCookieConsent } from '../../lib/cookieConsent'
import { IS_PRERENDER } from '../../seo/prerenderMode'

/**
 * Zonele de lucru: acolo nu întreabă singur, ca să nu stea peste formulare și plată. Fără alegere
 * rulează doar ce e esențial, iar harta se deschide din butonul ei.
 */
const QUIET_PREFIXES = ['/app', '/admin', '/contabil', '/onboarding', '/onboarding-srl', '/poster', '/checkout', '/banca', '/semneaza', '/demo', '/dev']

/** Bannerul de cookies. Cele două butoane au aceeași mărime: refuzul e la fel de ușor ca acordul. */
export function CookieBanner() {
  const { open } = useCookieConsent()
  const { pathname } = useLocation()
  const quiet = QUIET_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))

  if (!open || quiet || IS_PRERENDER) return null

  return (
    <div role="region" aria-label="Cookies" data-testid="cookie-banner" className="p-cookies">
      <p className="p-cookies__title">Folosim câteva cookies</p>
      <p className="p-cookies__text">
        Unele țin site-ul în funcțiune. Altele, pentru hărți și statistici, pornesc doar dacă ești de acord.{' '}
        <Link to="/politica-cookies">Politica de cookies</Link>
      </p>
      <div className="p-cookies__actions">
        <Button variant="secondary" size="lg" onClick={() => saveCookieChoice('essential')}>
          Doar esențiale
        </Button>
        <Button variant="primary" size="lg" onClick={() => saveCookieChoice('all')}>
          Acceptă toate
        </Button>
      </div>
    </div>
  )
}
