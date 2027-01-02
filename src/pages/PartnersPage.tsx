import { useEffect, useRef } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { LuExternalLink } from 'react-icons/lu'
import { cx } from '../components/dashboard/pfa-ui'
import { SitePage } from '../components/site/SitePage'
import { staticPageSeo, usePageSeo } from '../seo/pageSeo'
import { InsuranceLinksGrid } from '../components/insurance/InsuranceLinksGrid'
import { BcrOffer } from '../components/partners/BcrOffer'
import { EldriveOffer } from '../components/partners/EldriveOffer'
import { PartnerBenefitBlocks } from '../components/partners/PartnerBenefitBlocks'
import { PartnerShowcase } from '../components/partners/PartnerShowcase'
import { getPartnerShowcase } from '../data/partnerShowcases'
import { getPartnerBenefit } from '../data/benefits'
import { BCR_GEORGE_MESSAGE, getPartnerBySlug, partners, type Partner } from '../data/partners'
import { PARTNER_LOGO } from '../data/partnerLogo'

const tabItems = partners.map(({ slug, name, image }) => ({ slug, name, image }))

function PartnerTabs({ activeSlug }: { activeSlug: string }) {
  const navigate = useNavigate()
  const railRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const rail = railRef.current
    const el = rail?.querySelector<HTMLElement>('[data-active="true"]')
    if (rail && el) {
      rail.scrollLeft = el.offsetLeft - (rail.clientWidth - el.clientWidth) / 2
    }
  }, [activeSlug])

  return (
    <div className="s-ptabs">
      <div ref={railRef} className="s-ptabs__rail">
        {tabItems.map((tab) => {
          const isActive = tab.slug === activeSlug
          return (
            <button
              key={tab.slug}
              type="button"
              aria-label={tab.name}
              title={tab.name}
              data-active={isActive ? 'true' : undefined}
              onClick={() => navigate(`/parteneri/${tab.slug}`)}
              className={cx('s-ptabs__tab', isActive && 'is-on')}
            >
              {/* Doar logoul; numele rămâne în `alt` și în `aria-label`. */}
              <img src={tab.image} alt={tab.name} style={{ ...PARTNER_LOGO.tab, width: 'auto', objectFit: 'contain' }} />
            </button>
          )
        })}
      </div>
    </div>
  )
}

/**
 * Pagina BCR: prezentarea partenerului, apoi oferta de campanie — aceeași componentă ca în
 * Beneficii (`BcrOffer`). Codul QR îl aduce oferta, lângă butonul de deschidere a contului.
 */
function BcrPanelContent() {
  return (
    <div className="s-ppanel__stack">
      <p className="s-ppanel__text">{BCR_GEORGE_MESSAGE}</p>
      <BcrOffer />
    </div>
  )
}

function PartnerPanel({ partner }: { partner: Partner }) {
  // Textul de la Beneficii ține loc de prezentare pentru partenerii care n-au încă una proprie.
  const benefit = getPartnerBenefit(partner.slug)
  const tagline = partner.tagline ?? benefit?.tagline
  // Partenerii cu material propriu au pagina lor întreagă.
  const showcase = getPartnerShowcase(partner.slug)

  return (
    // Un prag de înălțime, ca schimbarea partenerului să nu scurteze pagina sub poziția curentă
    // de derulare (browserul ar trage scroll-ul înapoi și antetul ar părea că sare).
    <section className="s-ppanel">
      <header className="s-ppanel__head">
        <div className="s-ppanel__logo" style={PARTNER_LOGO.panelBox}>
          <img src={partner.image} alt={partner.name} style={{ ...PARTNER_LOGO.panel, width: 'auto', height: 'auto', objectFit: 'contain' }} />
        </div>
        <div className="s-ppanel__name">
          <h2>{partner.name}</h2>
          {tagline && <p>{tagline}</p>}
        </div>
        {partner.website && (
          <a className="s-ppanel__site" href={partner.website} target="_blank" rel="noopener noreferrer">
            {partner.website.replace('https://', '').replace('www.', '')}
            <LuExternalLink aria-hidden />
          </a>
        )}
      </header>

      <div className="s-ppanel__body">
        {partner.slug === 'bcr' ? (
          <BcrPanelContent />
        ) : showcase ? (
          <PartnerShowcase showcase={showcase} />
        ) : (
          <div className="s-ppanel__stack">
            {partner.description && <p className="s-ppanel__text">{partner.description}</p>}
            {partner.slug === 'asigurari-ro' && (
              <div>
                <h3 className="s-ppanel__h3">Obține o ofertă direct online</h3>
                <InsuranceLinksGrid compact />
              </div>
            )}
            {partner.slug === 'eldrive' && <EldriveOffer title="Tarife preferențiale RIDElance" />}
            {!partner.description && benefit && <PartnerBenefitBlocks blocks={benefit.blocks} />}
          </div>
        )}
      </div>
    </section>
  )
}

const TITLE = 'Parteneri'
const SUBTITLE =
  'Colaborăm cu parteneri care aduc beneficii concrete șoferilor RIDElance. Alege un partener pentru detalii și oferte.'

export function PartnersPage() {
  const { slug } = useParams()
  const partner = slug ? getPartnerBySlug(slug) : partners[0]
  const isFirst = partner?.slug === partners[0]?.slug
  usePageSeo(
    partner
      ? {
          ...staticPageSeo(TITLE, '/parteneri', SUBTITLE),
          // Pagina unui partener are titlul lui; primul e chiar pagina „Parteneri”.
          ...(isFirst ? {} : { title: `${partner.name} — ${TITLE}`, path: `/parteneri/${partner.slug}` }),
        }
      : null,
  )

  if (!partner) {
    return <Navigate to="/parteneri" replace />
  }

  return (
    <SitePage thin="Partenerii" bold="RIDElance." photo="city">
      <section className="s-section">
        <div className="s-container s-partners-page">
          <PartnerTabs activeSlug={partner.slug} />
          <PartnerPanel partner={partner} />
        </div>
      </section>
    </SitePage>
  )
}
