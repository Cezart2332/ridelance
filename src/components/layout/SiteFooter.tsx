import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { LuArrowRight, LuMail } from 'react-icons/lu'
import { FaFacebookF, FaInstagram } from 'react-icons/fa'
import { Button } from '../dashboard/pfa-ui'
import { navItems } from '../../data/constants'
import { openCookieSettings } from '../../lib/cookieConsent'
import { LOGO_WITH_MOTTO_ON_DARK } from '../../constants/brandLogo'
import appStoreBadge from '../../assets/appstore.webp'
import googlePlayBadge from '../../assets/googleplay.png'
import anpcSal from '../../assets/sal.jpg'
import anpcSol from '../../assets/sol.jpg'
// Wordmark oficial, varianta albă: https://stripe.com/newsroom/information
import stripeLogo from '../../assets/stripe-wordmark-white.svg'

const CONTACT_EMAIL = 'contact@ridelance.ro'

// Linkurile din magazine, când aplicația e publicată. Cât sunt goale, insignele apar fără link.
const APP_STORE_URL = ''
const GOOGLE_PLAY_URL = ''

const ANPC_SAL_URL = 'https://anpc.ro/ce-este-sal/'
const ANPC_SOL_URL = 'https://ec.europa.eu/consumers/odr'

const legalLinks = [
  { label: 'Termeni și condiții', path: '/termeni-si-conditii' },
  { label: 'Politica de confidențialitate', path: '/privacy-policy' },
  { label: 'Politica de cookies', path: '/politica-cookies' },
  { label: 'Politica de plăți și abonamente', path: '/politica-plati-abonamente' },
]

const socialLinks = [
  { label: 'Facebook RIDElance', href: 'https://www.facebook.com/profile.php?id=61589705146000', icon: <FaFacebookF size={15} /> },
  { label: 'Instagram RIDElance', href: 'https://www.instagram.com/ridelance/', icon: <FaInstagram size={16} /> },
]

function NewsletterBand() {
  const [email, setEmail] = useState('')
  const [accepted, setAccepted] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Introdu o adresă de email validă.')
      return
    }
    if (!accepted) {
      setError('Bifează acordul cu politica de confidențialitate.')
      return
    }
    setError(null)
    // Nu există încă un endpoint de newsletter: cererea pleacă pe email, către echipă.
    const subject = encodeURIComponent('Abonare newsletter RIDElance')
    const body = encodeURIComponent(`Vreau să mă abonez la newsletter cu adresa: ${email.trim()}`)
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`
  }

  return (
    <section className="s-newsletter">
      <div className="s-container s-newsletter__grid">
        <div className="p-stack p-stack--sm">
          <h2 className="s-h2" style={{ fontSize: 'clamp(24px, 2.6vw, 32px)' }}>
            Abonează-te la newsletter
          </h2>
          <p className="s-text">Noutăți fiscale, oferte de la parteneri și ghiduri pentru șoferi, direct în inbox.</p>
        </div>

        <form noValidate onSubmit={onSubmit} className="p-stack p-stack--sm">
          <div className="s-newsletter__form">
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Adresa ta de email" aria-label="Adresa de email" />
            <Button type="submit" variant="ink" size="lg" iconRight={LuArrowRight}>
              Abonează-te
            </Button>
          </div>
          <label className="p-check">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
              aria-label="Accept politica de confidențialitate"
            />
            <span className="p-small p-muted">
              Prin abonare, accepți <a href="/privacy-policy">politica de confidențialitate</a>
            </span>
          </label>
          {error && (
            <p role="alert" className="p-small p-neg" style={{ fontWeight: 600 }}>
              {error}
            </p>
          )}
        </form>
      </div>
    </section>
  )
}

type Crop = { imgW: number; imgH: number; x: number; y: number; w: number; h: number }

// Fișierele insignelor au margini albe (și o tablă de șah „coaptă" în App Store). Afișăm doar
// dreptunghiul negru al insignei, măsurat în pixelii imaginii originale.
const APP_STORE_CROP: Crop = { imgW: 400, imgH: 180, x: 31, y: 31, w: 338, h: 99 }
const GOOGLE_PLAY_CROP: Crop = { imgW: 646, imgH: 249, x: 47, y: 47, w: 552, h: 155 }

const BADGE_HEIGHT = 42

function StoreBadge({ src, alt, href, crop }: { src: string; alt: string; href: string; crop: Crop }) {
  const scale = BADGE_HEIGHT / crop.h
  const frame = {
    position: 'relative',
    display: 'block',
    width: Math.round(crop.w * scale),
    height: BADGE_HEIGHT,
    borderRadius: 8,
    overflow: 'hidden',
    background: '#000',
    border: '1px solid #2c3647',
    boxSizing: 'content-box',
  } as const
  const img = (
    <img
      src={src}
      alt={alt}
      style={{ position: 'absolute', maxWidth: 'none', width: crop.imgW * scale, height: crop.imgH * scale, left: -crop.x * scale, top: -crop.y * scale }}
    />
  )
  if (!href) return <span style={frame}>{img}</span>
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" style={frame}>
      {img}
    </a>
  )
}

export function SiteFooter() {
  return (
    <footer>
      <NewsletterBand />

      <div className="s-footer">
        <div className="s-container">
          <div className="s-footer__grid">
            <div>
              <img src={LOGO_WITH_MOTTO_ON_DARK} alt="RIDElance — Independent. Dar nu singur." width={220} style={{ height: 'auto', display: 'block', maxWidth: '100%' }} />
              <p style={{ marginTop: 18, maxWidth: 320, fontSize: 14.5, lineHeight: 1.7 }}>
                Platforma care îi ajută pe șoferii de ridesharing să-și gestioneze firma, taxele și mașina, fără bătăi de cap.
              </p>
              <div className="s-footer__social">
                {socialLinks.map((s) => (
                  <a key={s.href} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label}>
                    {s.icon}
                  </a>
                ))}
              </div>
            </div>

            <div>
              <h3>Link-uri rapide</h3>
              <nav className="s-footer__links" aria-label="Link-uri rapide">
                {navItems.map((item) => (
                  <Link key={item.path} to={item.path}>
                    {item.label}
                  </Link>
                ))}
              </nav>
            </div>

            <div>
              <h3>Legal</h3>
              <nav className="s-footer__links" aria-label="Legal">
                {legalLinks.map((item) => (
                  <Link key={item.path} to={item.path}>
                    {item.label}
                  </Link>
                ))}
              </nav>
            </div>

            <div>
              <h3>Contact</h3>
              <a className="s-footer__mail" href={`mailto:${CONTACT_EMAIL}`}>
                <LuMail aria-hidden />
                {CONTACT_EMAIL}
              </a>
              <div className="s-footer__label">Descarcă aplicația</div>
              <div className="s-footer__badges">
                <StoreBadge src={appStoreBadge} alt="Descarcă din App Store" href={APP_STORE_URL} crop={APP_STORE_CROP} />
                <StoreBadge src={googlePlayBadge} alt="Descarcă din Google Play" href={GOOGLE_PLAY_URL} crop={GOOGLE_PLAY_CROP} />
              </div>
            </div>
          </div>

          <div className="s-footer__trust">
            {[
              { src: anpcSal, href: ANPC_SAL_URL, alt: 'ANPC — Soluționarea alternativă a litigiilor' },
              { src: anpcSol, href: ANPC_SOL_URL, alt: 'Soluționarea online a litigiilor' },
            ].map((b) => (
              <a key={b.href} href={b.href} target="_blank" rel="noopener noreferrer" style={{ borderRadius: 8, overflow: 'hidden', lineHeight: 0 }}>
                <img src={b.src} alt={b.alt} height={54} style={{ height: 54, width: 'auto' }} />
              </a>
            ))}
            <a
              href="https://stripe.com"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Plăți securizate prin Stripe"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 10, color: '#aab4c3', fontSize: 13.5 }}
            >
              <span>Plăți securizate prin</span>
              <img src={stripeLogo} alt="Stripe" width={58} height={24} loading="lazy" />
            </a>
          </div>
        </div>

        <div className="s-container">
          <div className="s-footer__bottom">
            <span>
              © 2026 <span style={{ color: '#5ccbf5', fontWeight: 650 }}>ridelance.ro</span>. Toate drepturile rezervate.
            </span>
            <div className="s-footer__links">
              {legalLinks.slice(0, 3).map((item) => (
                <Link key={item.path} to={item.path}>
                  {item.label}
                </Link>
              ))}
              <button type="button" onClick={openCookieSettings}>
                Setări cookies
              </button>
            </div>
          </div>
        </div>
      </div>
    </footer>
  )
}
