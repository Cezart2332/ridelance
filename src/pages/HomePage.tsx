import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LuArrowRight } from 'react-icons/lu'

import { usePageSeo } from '../seo/pageSeo'
import { ServiceCards } from '../components/services/ServiceCards'
import { ServiceOrderWizard } from '../components/services/ServiceOrderWizard'
import type { ServiceKey } from '../services/stripe.service'
import { ROUTES } from '../constants/routes'
import { useAppSelector } from '../store/hooks'
import { Button, cx } from '../components/dashboard/pfa-ui'
import { partnerLogos } from '../data/constants'
import { HOME_FAQ } from '../data/faq'
import { PublicPlanCard } from '../components/pricing/PublicPlanCard'
import { Switcher } from '../components/pricing/Switcher'
import { ANNUAL_DISCOUNT, plansFor, type Audience, type BillingCycle } from '../data/plans'
import { readBcrDiscountIntent, writeBcrDiscountIntent } from '../data/bcrDiscount'
import { FaqAccordion } from '../components/home/FaqSection'
import { CarCarousel } from '../components/home/CarCarousel'
import { InsuranceLinksGrid } from '../components/insurance/InsuranceLinksGrid'
import { LANDING_INSURANCE_SLUGS } from '../components/insurance/insuranceSlugs'
import { DashboardShowcase } from '../components/landing/DashboardShowcase'
import { DayInApp } from '../components/landing/DayInApp'
import { Finale } from '../components/landing/Finale'
import { FleetCost } from '../components/landing/FleetCost'
import { Gather } from '../components/landing/Gather'
import { LandingHero } from '../components/landing/LandingHero'
import { Route } from '../components/landing/Route'
import { Title } from '../components/site/Title'
import { useReveals } from '../components/site/scroll'
import '../components/landing/landing.css'

export function HomePage() {
  usePageSeo({ path: '/' })
  const root = useRef<HTMLDivElement>(null)
  useReveals(root)
  const navigate = useNavigate()
  const { accessToken, isInitialized } = useAppSelector((s) => s.auth)

  // Aceeași bifă ca pe pagina de Abonamente, aceeași sesiune: cine o pune aici o găsește pusă și
  // acolo, și la alegerea planului. O stare pentru toate cardurile — reducerea nu ține de plan.
  const [bcrDiscount, setBcrDiscount] = useState(readBcrDiscountIntent)

  /**
   * PFA sau flotă, ca pe pagina de Abonamente: același comutator și aceleași oferte, ca cine caută
   * un abonament de flotă să-l găsească și aici.
   */
  const [audience, setAudience] = useState<Audience>('pfa')
  const [cycle, setCycle] = useState<BillingCycle>('monthly')
  const plans = plansFor(audience)

  // Serviciile se cumpără fără cont: butonul deschide formularul lor, nu loginul.
  const [ordering, setOrdering] = useState<ServiceKey | null>(null)

  const handleStart = () => {
    if (!isInitialized) return
    navigate(accessToken ? '/app' : ROUTES.login)
  }

  return (
    <div ref={root} className="l-home">
      {/* Hero-ul stă pe loc cât urcă peste el secțiunea următoare. */}
      <div className="l-open">
        <LandingHero onStart={handleStart} />
        <Gather />
      </div>

      <DayInApp />
      <FleetCost />
      <Route />

      {/* ═══════ ABONAMENTE ═══════ */}
      <section className="s-section" id="abonamente" data-tone="light" aria-labelledby="plans-title">
        <div className="s-container">
          <div className="s-headrow">
            <Title id="plans-title" thin="Alege-ți" bold="abonamentul." />
            <div className="s-actions">
              <Switcher
                value={audience}
                onChange={setAudience}
                options={[
                  { value: 'pfa', label: 'PFA' },
                  { value: 'srl', label: 'SRL' },
                ]}
              />
              <Switcher
                value={cycle}
                onChange={setCycle}
                options={[
                  { value: 'monthly', label: 'Lunar' },
                  { value: 'annual', label: 'Anual', badge: `-${Math.round(ANNUAL_DISCOUNT * 100)}%` },
                ]}
              />
            </div>
          </div>
          <div data-reveal className={cx('s-plans', plans.length === 2 && 's-plans--2')}>
            {plans.map((item) => (
              <PublicPlanCard
                key={item.key}
                plan={item}
                cycle={cycle}
                onStart={handleStart}
                bcrDiscount={bcrDiscount}
                onBcrDiscountChange={(next) => {
                  setBcrDiscount(next)
                  writeBcrDiscountIntent(next)
                }}
              />
            ))}
          </div>
        </div>
      </section>

      {/* ═══════ SERVICII INDIVIDUALE ═══════ */}
      <section className="s-section" data-tone="light" aria-labelledby="services-title">
        <div className="s-container">
          <Title id="services-title" thin="Un singur serviciu?" bold="Merge și fără abonament." />
          <ServiceCards onOrder={setOrdering} />
        </div>
      </section>

      <CarCarousel />
      <DashboardShowcase />

      {/* ═══════ ASIGURĂRI ȘI PARTENERI ═══════ */}
      <section className="s-section s-section--tint" data-tone="light" aria-labelledby="insurance-title">
        <div className="s-container">
          <div className="s-headrow">
            <Title id="insurance-title" thin="Asigurarea," bold="la un click." />
            <Button to="/parteneri/asigurari-ro" variant="secondary" size="lg" iconRight={LuArrowRight}>
              Vezi toate asigurările
            </Button>
          </div>
          <div data-reveal>
            <InsuranceLinksGrid only={LANDING_INSURANCE_SLUGS} />
          </div>
          <div className="s-logos l-logos" data-reveal>
            <p className="s-logos__label">Partenerii RIDElance</p>
            <div className="s-logos__grid">
              {partnerLogos.map((partner) => {
                const logo = <img src={partner.image} alt={partner.name} loading="lazy" decoding="async" />
                return partner.href ? (
                  <a key={partner.name} href={partner.href} target="_blank" rel="noopener noreferrer" className="s-logos__cell">
                    {logo}
                  </a>
                ) : (
                  <div key={partner.name} className="s-logos__cell">
                    {logo}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ═══════ ÎNTREBĂRI FRECVENTE ═══════ */}
      <section className="s-section" data-tone="light" aria-labelledby="faq-title">
        <div className="s-container s-faq">
          <div className="s-faq__intro">
            <Title id="faq-title" thin="Întrebări" bold="frecvente." />
          </div>
          <FaqAccordion items={HOME_FAQ} />
        </div>
      </section>

      <Finale onStart={handleStart} />

      <ServiceOrderWizard open={ordering !== null} serviceKey={ordering} onClose={() => setOrdering(null)} />
    </div>
  )
}
