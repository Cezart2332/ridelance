import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LuArrowRight, LuCircleCheck } from 'react-icons/lu'

import { usePageSeo } from '../seo/pageSeo'
import { ServiceOrderWizard } from '../components/services/ServiceOrderWizard'
import type { ServiceKey } from '../services/stripe.service'
import { ROUTES } from '../constants/routes'
import { useAppSelector } from '../store/hooks'
import { SectionHeader } from '../components/common/SectionHeader'
import { Button, cx } from '../components/dashboard/pfa-ui'
import { economyComparison, partnerLogos } from '../data/constants'
import { ServiceCards } from '../components/services/ServiceCards'
import { PublicPlanCard } from '../components/pricing/PublicPlanCard'
import { Switcher } from '../components/pricing/Switcher'
import { ANNUAL_DISCOUNT, plansFor, type Audience, type BillingCycle } from '../data/plans'
import { readBcrDiscountIntent, writeBcrDiscountIntent } from '../data/bcrDiscount'
import { ProcessVisual } from '../components/home/ProcessVisual'
import { HowItWorks } from '../components/home/HowItWorks'
import { FaqSection } from '../components/home/FaqSection'
import { CarCarousel } from '../components/home/CarCarousel'
import { InsuranceLinksGrid } from '../components/insurance/InsuranceLinksGrid'
import { LANDING_INSURANCE_SLUGS } from '../components/insurance/insuranceSlugs'

import motto from '../assets/motto.svg'
import heroSticker from '../assets/hero-sticker.webp'
import dashboard from '../assets/dashboard.webp'

const HIGHLIGHTS = ['PFA & acte esentiale', 'Fleet Uber & Bolt', 'SPV & facturi', 'Dashboard dedicat']

const DASHBOARD_POINTS = [
  'Incarcarea cheltuielilor si documentelor;',
  'Chat direct cu contabilul;',
  'Chat direct cu echipa de suport;',
  'Statistici detaliate despre activitatea PFA-ului;',
  'Remindere pentru expirarea documentelor;',
  'Solicitarea unui vehicul gata de ridesharing, direct din dashboard.',
]

export function HomePage() {
  usePageSeo({ path: '/' })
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
    <>
      {/* ═══════ HERO ═══════ */}
      <section className="s-hero">
        <div className="s-container s-hero__grid">
          <div className="s-hero__copy s-rise">
            <img src={motto} alt="Independent. Dar nu singur." className="s-hero__motto" />
            <h1 className="s-display">Totul într-un singur loc.</h1>
            <p className="s-lede">De la deschidere PFA și autorizații, până la contabilitate, Fleet, SPV și cheltuieli în dashboard</p>
            <div className="s-actions s-hero__actions">
              <Button size="xl" variant="primary" onClick={() => navigate('/abonamente-preturi')}>
                Vezi abonamentele
              </Button>
              <Button size="xl" variant="ink" iconRight={LuArrowRight} onClick={handleStart}>
                Incepe acum
              </Button>
            </div>
            <ul className="s-checks s-checks--2 s-hero__checks">
              {HIGHLIGHTS.map((hl) => (
                <li key={hl}>
                  <LuCircleCheck aria-hidden />
                  {hl}
                </li>
              ))}
            </ul>
          </div>
          <div className="s-hero__art">
            {/* Cea mai mare imagine din prima vedere: dimensiunile îi rezervă locul, iar prioritatea o aduce înaintea celorlalte. */}
            <img src={heroSticker} alt="Hero" width={840} height={630} fetchPriority="high" />
          </div>
        </div>
      </section>

      {/* ═══════ TOT PROCESUL ═══════ */}
      <ProcessVisual />

      {/* ═══════ MAȘINI ═══════ */}
      <CarCarousel />

      {/* ═══════ CUM FUNCȚIONEAZĂ ═══════ */}
      <HowItWorks />

      {/* ═══════ ABONAMENTE ═══════ */}
      <section className="s-section" id="abonamente">
        <div className="s-container">
          <SectionHeader eyebrow="Prețuri" title="Abonamente" subtitle="Alege planul potrivit pentru tine" />
          <div className="s-actions s-plans__switch">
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
          <div className={cx('s-plans', plans.length === 2 && 's-plans--2')}>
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
      <section className="s-section s-section--tint">
        <div className="s-container">
          <SectionHeader eyebrow="Fără abonament" title="Servicii Individuale" subtitle="Ai nevoie doar de un serviciu punctual?" />
          <ServiceCards onOrder={setOrdering} />
        </div>
      </section>

      {/* ═══════ CÂT ECONOMISEȘTI ═══════ */}
      <section className="s-section">
        <div className="s-container s-savings">
          <div className="s-savings__copy">
            <span className="s-eyebrow">Economie</span>
            <h2 className="s-h2">Cât economisești cu RIDElance?</h2>
            <p className="s-savings__claim">Tot ce ai nevoie ca să lucrezi pe cont propriu, într-un singur ecosistem.</p>
            <p className="s-text">
              RIDElance nu este doar un abonament. Este infrastructura completă pentru șoferii de ridesharing care vor să lucreze legal,
              organizat și fără să piardă timp cu zeci de servicii separate.
            </p>
            <div className="s-savings__value">
              <h3 className="s-h3">Valoare reală, nu doar cost lunar</h3>
              <p className="s-text">
                Luate separat, aceste servicii pot deveni costisitoare, greu de urmărit și consumatoare de timp. Cu RIDElance, le ai
                într-un singur loc: deschidere PFA, contabilitate, sediu social, beneficii, reduceri, organizare și suport pentru
                activitatea ta.
              </p>
            </div>
            <Button size="xl" variant="primary" iconRight={LuArrowRight} onClick={() => navigate('/abonamente-preturi')}>
              Vezi abonamentele
            </Button>
          </div>

          <div className="s-compare" role="table" aria-label="Comparație costuri">
            <div className="s-compare__head" role="row">
              <span role="columnheader">Serviciu / Beneficiu</span>
              <span role="columnheader">Cu RIDElance</span>
              <span role="columnheader">Fără RIDElance</span>
            </div>
            {economyComparison.map((row) => (
              <div key={row.service} className="s-compare__row" role="row">
                <span role="rowheader" className="s-compare__service">
                  {row.service}
                </span>
                <span role="cell" className="s-compare__with" data-label="Cu RIDElance">
                  <b>{row.withRidelance}</b>
                </span>
                <span role="cell" className="s-compare__without" data-label="Fără RIDElance">
                  <s>{row.withoutRidelance}</s>
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════ DASHBOARD ═══════ */}
      <section className="s-section s-section--dark s-glow">
        <div className="s-container s-grid s-grid--split s-dash">
          <div className="p-stack">
            <span className="s-eyebrow">Dashboard</span>
            <h2 className="s-h2">
              Mai mult control,
              <br />
              mai putin stres administrativ
            </h2>
            <p className="s-text">Dashboardul RIDElance este gândit pentru activitatea reală a unui șofer care lucrează pe cont propriu.</p>
            <p className="s-text">Ai acces rapid la:</p>
            <ul className="s-checks">
              {DASHBOARD_POINTS.map((pt) => (
                <li key={pt}>
                  <LuCircleCheck aria-hidden />
                  {pt}
                </li>
              ))}
            </ul>
            <div>
              <Button size="xl" variant="primary" iconRight={LuArrowRight} onClick={() => navigate('/demo')}>
                Vezi cum functioneaza
              </Button>
            </div>
          </div>
          <div className="s-dash__shot">
            {/* E mult sub prima vedere: se descarcă abia când se apropie de ecran. */}
            <img src={dashboard} alt="Dashboardul RIDElance" width={1448} height={1086} loading="lazy" decoding="async" />
          </div>
        </div>
      </section>

      {/* ═══════ ASIGURĂRI ═══════ */}
      <section className="s-section">
        <div className="s-container">
          <SectionHeader
            eyebrow="asigurari.ro"
            title="Asigurări"
            subtitle="Oferte rapide pentru orice tip de asigurare, prin partenerul nostru asigurari.ro. Alege categoria potrivită și primești oferta direct online."
          />
          <InsuranceLinksGrid only={LANDING_INSURANCE_SLUGS} />
          <div className="s-actions s-center" style={{ marginTop: 32 }}>
            <Button to="/parteneri/asigurari-ro" variant="secondary" size="lg" iconRight={LuArrowRight}>
              Vezi toate asigurările
            </Button>
          </div>
        </div>
      </section>

      {/* ═══════ PARTENERI ═══════ */}
      <section className="s-section s-section--tight s-section--tint">
        <div className="s-container">
          <div className="s-logos">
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
      <FaqSection />

      {/* ═══════ CTA FINAL ═══════ */}
      <section className="s-section">
        <div className="s-container">
          <div className="s-cta">
            <h2 className="s-h2">Alege varianta potrivită și începe simplu, clar și organizat.</h2>
            <div className="s-actions">
              <Button size="xl" variant="primary" onClick={() => navigate('/abonamente-preturi')}>
                Vezi abonamentele
              </Button>
              <Button size="xl" variant="secondary" onClick={() => navigate('/servicii')}>
                Vezi serviciile
              </Button>
            </div>
          </div>
        </div>
      </section>

      <ServiceOrderWizard open={ordering !== null} serviceKey={ordering} onClose={() => setOrdering(null)} />
    </>
  )
}
