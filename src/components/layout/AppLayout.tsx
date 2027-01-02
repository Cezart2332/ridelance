import { Suspense, useState, useEffect } from 'react'
import { Link, useLocation, useNavigate, Routes, Route, Navigate } from 'react-router-dom'
import { LuArrowRight, LuMenu, LuUser, LuX } from 'react-icons/lu'
import { Button, IconButton, Sheet, cx } from '../dashboard/pfa-ui'
import { navItems } from '../../data/constants'
import '../site/site.css'
import logo from '../../assets/logo.svg'
import logoOnDark from '../../assets/logo-on-dark.svg'
import { SiteFooter } from './SiteFooter'
import { SiteHeaderContext, isNightPage, useHeaderTone } from './siteHeader'
import { useAppSelector } from '../../store/hooks'

import { RouteFallback } from '../common/RouteFallback'
import { ErrorPage } from '../common/ErrorPage'
import { ServicePaymentSuccessDialog } from '../services/ServicePaymentSuccessDialog'
import { lazyWithRetry } from '../../utils/lazyWithRetry'
import { PrerenderHandoff } from '../../seo/PrerenderHandoff'

const HomePage = lazyWithRetry(() => import('../../pages/HomePage').then((m) => ({ default: m.HomePage })))
const ServicesPage = lazyWithRetry(() => import('../../pages/ServicesPage').then((m) => ({ default: m.ServicesPage })))
const AboutPage = lazyWithRetry(() => import('../../pages/AboutPage').then((m) => ({ default: m.AboutPage })))
const CalculatorPage = lazyWithRetry(() => import('../../pages/CalculatorPage').then((m) => ({ default: m.CalculatorPage })))
const PricingPage = lazyWithRetry(() => import('../../pages/PricingPage').then((m) => ({ default: m.PricingPage })))
const PartnersPage = lazyWithRetry(() => import('../../pages/PartnersPage').then((m) => ({ default: m.PartnersPage })))
// Pagina de acoperire își aduce harta și cele trei logouri; se încarcă doar când e cerută.
const RidesharingCitiesPage = lazyWithRetry(() =>
  import('../../pages/RidesharingCitiesPage').then((m) => ({ default: m.RidesharingCitiesPage })),
)
const ContactPage = lazyWithRetry(() => import('../../pages/ContactPage').then((m) => ({ default: m.ContactPage })))
const TermsPage = lazyWithRetry(() => import('../../pages/TermsPage').then((m) => ({ default: m.TermsPage })))
const PrivacyPolicyPage = lazyWithRetry(() =>
  import('../../pages/PrivacyPolicyPage').then((m) => ({ default: m.PrivacyPolicyPage })),
)
const CookiesPolicyPage = lazyWithRetry(() =>
  import('../../pages/CookiesPolicyPage').then((m) => ({ default: m.CookiesPolicyPage })),
)
const PaymentPolicyPage = lazyWithRetry(() =>
  import('../../pages/PaymentPolicyPage').then((m) => ({ default: m.PaymentPolicyPage })),
)
const CarsPage = lazyWithRetry(() => import('../../pages/CarsPage').then((m) => ({ default: m.CarsPage })))
const VehicleDetailPage = lazyWithRetry(() => import('../../pages/VehicleDetailPage'))
const CompanyPublicPage = lazyWithRetry(() => import('../../pages/CompanyPublicPage'))

export function AppLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const [pinned, setPinned] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  // Mini-site-ul unei firme își are bara lui (vezi `siteHeader`).
  const [headerHidden, setHeaderHidden] = useState(false)
  const { accessToken } = useAppSelector((s) => s.auth)
  // Antetul de noapte urcă sub bară, iar bara ia tonul secțiunii care trece pe sub ea.
  const night = isNightPage(location.pathname)
  const tone = useHeaderTone(night)

  useEffect(() => {
    const onScroll = () => setPinned(window.scrollY > 10)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Meniul de pe telefon se închide la orice schimbare de pagină.
  const [menuPath, setMenuPath] = useState(location.pathname)
  if (menuPath !== location.pathname) {
    setMenuPath(location.pathname)
    setMenuOpen(false)
  }

  const goTo = (path: string) => {
    setMenuOpen(false)
    navigate(path)
  }

  const current = (path: string) => (location.pathname === path ? 'page' : undefined)

  return (
    <div className={cx('p-root s-site', night && 's-site--night')} data-theme="light">
      {!headerHidden && (
        <header className={cx('s-header', pinned && 's-header--pinned', tone === 'dark' && 's-header--dark')}>
          <div className="s-container s-container--wide s-header__bar">
            <Link to="/" className="s-header__logo" aria-label="RIDElance — pagina principală">
              <img src={tone === 'dark' ? logoOnDark : logo} alt="Ridelance Logo" width={150} height={38} />
            </Link>

            {/* Linkuri reale (`<a href>`), ca un crawler să aibă ce urmări. */}
            <nav className="s-nav" aria-label="Meniul principal">
              {navItems.map((item) => (
                <Link key={item.path} to={item.path} aria-current={current(item.path)}>
                  {item.label}
                </Link>
              ))}
            </nav>

            <div className="s-header__end s-header__desktop">
              {accessToken ? (
                <button type="button" className="s-avatar-btn" aria-label="Profilul meu" onClick={() => goTo('/app')}>
                  <LuUser aria-hidden />
                </button>
              ) : (
                <>
                  <Button variant="ghost" onClick={() => goTo('/autentificare')}>
                    Autentificare
                  </Button>
                  <Button variant="primary" size="lg" iconRight={LuArrowRight} onClick={() => goTo('/app')}>
                    Începe acum
                  </Button>
                </>
              )}
            </div>

            <div className="s-header__end s-header__mobile">
              {accessToken ? (
                <button type="button" className="s-avatar-btn" aria-label="Profilul meu" onClick={() => goTo('/app')}>
                  <LuUser aria-hidden />
                </button>
              ) : (
                <Button variant="primary" size="sm" onClick={() => goTo('/demo')}>
                  Dashboard
                </Button>
              )}
              <IconButton icon={LuMenu} outline label="Deschide meniul" onClick={() => setMenuOpen(true)} />
            </div>
          </div>
        </header>
      )}

      <Sheet
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        label="Meniul principal"
        width={360}
        head={
          <div className="p-sheet__head">
            <img src={logo} alt="Ridelance Logo" style={{ height: 32, width: 'auto' }} />
            <IconButton icon={LuX} label="Inchide meniul" onClick={() => setMenuOpen(false)} />
          </div>
        }
        footer={
          <Button variant="primary" size="lg" block iconRight={LuArrowRight} onClick={() => goTo('/app')}>
            {accessToken ? 'Profilul meu' : 'Începe acum'}
          </Button>
        }
      >
        <nav className="s-menu" aria-label="Meniul principal">
          {navItems.map((item) => (
            <Link key={`mobile-${item.path}`} to={item.path} aria-current={current(item.path)} onClick={() => setMenuOpen(false)}>
              {item.label}
            </Link>
          ))}
          {!accessToken && (
            <Link to="/autentificare" onClick={() => setMenuOpen(false)}>
              Autentificare
            </Link>
          )}
        </nav>
      </Sheet>

      <ServicePaymentSuccessDialog />

      <main>
        {/*
          Cât se încarcă pagina, zona ei ține un ecran întreg. Cu indicatorul de 50vh al
          `RouteFallback`, subsolul apărea la jumătatea ecranului și sărea în jos când sosea pagina
          (CLS 0,42 pe o conexiune lentă).
        */}
        <SiteHeaderContext.Provider value={setHeaderHidden}>
          <Suspense fallback={<div style={{ minHeight: '100vh' }}><RouteFallback /></div>}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/masini" element={<CarsPage />} />
            <Route path="/masini/:slug" element={<VehicleDetailPage />} />
            {/* Mini-site-ul firmei — destinația blocului de proprietar de pe cardul de mașină. */}
            <Route path="/f/:slug" element={<CompanyPublicPage />} />
            {/* Pagina separată de întrebări frecvente a dispărut; linkurile vechi duc acasă, unde sunt întrebările. */}
            <Route path="/intrebari-frecvente" element={<Navigate to="/" replace />} />
            <Route path="/servicii" element={<ServicesPage />} />
            <Route path="/despre-ridelance" element={<AboutPage />} />
            <Route path="/fiscal" element={<CalculatorPage />} />
            <Route path="/calculator-taxe" element={<Navigate to="/fiscal" replace />} />
            <Route path="/abonamente-preturi" element={<PricingPage />} />
            <Route path="/orase-ridesharing" element={<RidesharingCitiesPage />} />
            <Route path="/parteneri" element={<PartnersPage />} />
            <Route path="/parteneri/bcr/oferte" element={<Navigate to="/parteneri/bcr" replace />} />
            <Route path="/parteneri/:slug" element={<PartnersPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/programare" element={<Navigate to="/contact" replace />} />
            <Route path="/dashboard" element={<Navigate to="/demo" replace />} />
            <Route path="/dashboard-demo" element={<Navigate to="/demo" replace />} />
            <Route path="/termeni-si-conditii" element={<TermsPage />} />
            <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
            <Route path="/politica-cookies" element={<CookiesPolicyPage />} />
            <Route path="/politica-plati-abonamente" element={<PaymentPolicyPage />} />
            {/*
              Mini-site-ul la rădăcină: /tuki-go și /tuki-go/dacia-logan-2021.

              Ultimele rute din tabel, ca orice pagină a site-ului să câștige în fața unei firme cu
              același nume. Serverul refuză oricum să dea unei firme un slug care se bate cu o
              pagină (vezi `CompanySlug.IsReserved`), dar ordinea de aici e cea care contează
              pentru linkurile deja distribuite. /f/{slug} rămâne mai sus, pentru ele.
            */}
            <Route path="/:companySlug" element={<CompanyPublicPage />} />
            <Route path="/:companySlug/:slug" element={<VehicleDetailPage />} />
            <Route path="*" element={<ErrorPage code={404} embedded />} />
          </Routes>
            <PrerenderHandoff />
          </Suspense>
        </SiteHeaderContext.Provider>
      </main>

      <SiteFooter />
    </div>
  )
}
