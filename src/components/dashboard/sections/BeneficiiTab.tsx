import { useEffect, useRef, useState } from 'react'
import { FaWhatsapp } from 'react-icons/fa'
import { LuCircleCheck, LuExternalLink, LuGift, LuMail, LuPhone } from 'react-icons/lu'

import {
  partnerBenefits,
  type BenefitAudience,
  type BenefitBlock,
  type PartnerBenefit,
} from '../../../data/benefits'

import { PARTNER_LOGO } from '../../../data/partnerLogo'
import { BCR_ONBOARDING_URL } from '../../../data/partners'
import { BcrOffer } from '../../partners/BcrOffer'
import { EldriveOffer } from '../../partners/EldriveOffer'
import { PartnerShowcase } from '../../partners/PartnerShowcase'
import { getPartnerShowcase } from '../../../data/partnerShowcases'
import { Badge, Button, cx } from '../pfa-ui'
import { IS_DARK_SKIN } from '../dashboardSkin'
import { PageHeader } from '../ui'

/**
 * Beneficii — ce primește concret un client din partea partenerilor.
 *
 * Aceeași formă ca pagina publică de parteneri: un rând de taburi cu logouri sus, un singur panou
 * dedesubt. Motivul e că fac același lucru — pui un partener în față și îi arăți oferta — iar două
 * navigări diferite pentru același gest ar fi doar două lucruri de învățat.
 *
 * Diferența e conținutul: aici nu se prezintă partenerul, ci beneficiul. De aceea datele vin din
 * `data/benefits.ts`, nu din `data/partners.ts`.
 */

interface BeneficiiTabProps {
  /** Dashboardul în care e deschis tabul: unele beneficii sunt doar „în curând" pentru SRL. */
  audience: BenefitAudience
  /** Unele beneficii trimit într-o altă secțiune a dashboardului (Asigurări, Suport). */
  onNavigate?: (section: string) => void
}

export function BeneficiiTab({ audience, onNavigate }: BeneficiiTabProps) {
  const [activeSlug, setActiveSlug] = useState(partnerBenefits[0].slug)
  const partner = partnerBenefits.find((item) => item.slug === activeSlug) ?? partnerBenefits[0]
  const comingSoon = partner.comingSoonFor?.includes(audience) ?? false

  return (
    <div className="p-stack" style={{ gap: 24 }}>
      <PageHeader title="Beneficii" />

      <PartnerTabs activeSlug={partner.slug} onSelect={setActiveSlug} />
      <PartnerPanel partner={partner} comingSoon={comingSoon} onNavigate={onNavigate} />
    </div>
  )
}

/** Rândul de taburi. Sub 900px devine o bandă derulabilă, cu tabul activ adus în centru. */
function PartnerTabs({
  activeSlug,
  onSelect,
}: {
  activeSlug: string
  onSelect: (slug: string) => void
}) {
  const railRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const rail = railRef.current
    const active = rail?.querySelector<HTMLElement>('[data-active="true"]')
    if (rail && active) {
      rail.scrollLeft = active.offsetLeft - (rail.clientWidth - active.clientWidth) / 2
    }
  }, [activeSlug])

  return (
    <div className="p-bentabs" ref={railRef} role="tablist">
      {partnerBenefits.map((item) => {
        const isActive = item.slug === activeSlug
        return (
          <button
            key={item.slug}
            type="button"
            role="tab"
            aria-selected={isActive}
            aria-label={item.name}
            title={item.name}
            data-active={isActive ? 'true' : undefined}
            className={cx('p-bentabs__tab', isActive && 'is-active', IS_DARK_SKIN && 'is-dark')}
            onClick={() => onSelect(item.slug)}
          >
            {/* Fără etichetă alături, logo-ul poartă singur identificarea, deci crește. */}
            <img src={item.image} alt="" style={{ ...PARTNER_LOGO.tab, width: 'auto', objectFit: 'contain' }} />
          </button>
        )
      })}
    </div>
  )
}

function PartnerPanel({
  partner,
  comingSoon,
  onNavigate,
}: {
  partner: PartnerBenefit
  /** Pentru dashboardul curent nu există încă ofertă: panoul spune doar atât. */
  comingSoon: boolean
  onNavigate?: (section: string) => void
}) {
  // Pagina completă a partenerilor cu material propriu — aceeași ca pe pagina publică.
  const showcase = comingSoon ? undefined : getPartnerShowcase(partner.slug)

  return (
    <section className="p-benpanel">
      <header className="p-benpanel__head">
        {/* Alb în orice temă: logoul partenerului e desenat pentru fundal alb. */}
        <div className="p-benpanel__logo" style={PARTNER_LOGO.panelBox}>
          <img src={partner.image} alt={partner.name} style={{ ...PARTNER_LOGO.panel, objectFit: 'contain' }} />
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          {/* Numele nu se mai scrie: logo-ul de alături îl spune. Rămâne în `alt`. */}
          {partner.tagline && <p className="p-benpanel__tagline">{partner.tagline}</p>}
        </div>

        {partner.website && (
          <Button size="sm" iconRight={LuExternalLink} href={partner.website}>
            {partner.website.replace('https://', '').replace('www.', '')}
          </Button>
        )}
      </header>

      <div className="p-benpanel__body">
        {comingSoon ? (
          <div className="p-stack" style={{ gap: 10, alignItems: 'flex-start', padding: '8px 0' }}>
            <Badge tone="accent">În curând</Badge>
            <h3 className="p-benblock__title">Beneficiul {partner.name} pentru SRL e în pregătire</h3>
          </div>
        ) : (
          <div className="p-stack" style={{ gap: 24 }}>
            {(partner.intro || partner.highlight) && (
              <div className={cx('p-benintro', partner.highlight && 'has-highlight')}>
                {partner.intro && (
                  <div className="p-stack" style={{ gap: 16, alignItems: 'flex-start' }}>
                    <p className="p-benintro__text">{partner.intro}</p>
                    {partner.slug === 'bcr' && (
                      <Button variant="primary" iconRight={LuExternalLink} href={BCR_ONBOARDING_URL}>
                        Deschide contul George
                      </Button>
                    )}
                  </div>
                )}

                {partner.highlight && (
                  <div className="p-benhl">
                    <div className="p-row" style={{ gap: 12 }}>
                      <span className="p-benhl__icon">
                        <LuGift aria-hidden />
                      </span>
                      <span className="p-benhl__amount">{partner.highlight.amount}</span>
                    </div>
                    <div className="p-benhl__title">{partner.highlight.title}</div>
                    {partner.highlight.note && <div className="p-xs p-muted" style={{ marginTop: 4 }}>{partner.highlight.note}</div>}
                  </div>
                )}
              </div>
            )}

            {partner.showBcrOffers && <BcrOffer />}

            {partner.slug === 'eldrive' && <EldriveOffer title="Oferta Eldrive pentru RIDElance" />}

            {showcase && <PartnerShowcase showcase={showcase} />}

            {partner.blocks.length > 0 && (
              <div className={cx('p-benblocks', partner.blocks.length > 1 && 'is-two')}>
                {partner.blocks.map((block) => (
                  <BlockCard key={block.title} block={block} onNavigate={onNavigate} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  )
}

function BlockCard({
  block,
  onNavigate,
}: {
  block: BenefitBlock
  onNavigate?: (section: string) => void
}) {
  const section = block.link?.href.startsWith('section:')
    ? block.link.href.slice('section:'.length)
    : null

  return (
    <div className="p-benblock">
      {block.badge && (
        <div style={{ marginBottom: 10 }}>
          <Badge tone="accent">{block.badge}</Badge>
        </div>
      )}

      <h3 className="p-benblock__title">{block.title}</h3>

      {block.text && <p className="p-benblock__text">{block.text}</p>}

      {block.checks && (
        <ul className="p-benchecks">
          {block.checks.map((check) => (
            <li key={check}>
              <LuCircleCheck aria-hidden />
              <span>{check}</span>
            </li>
          ))}
        </ul>
      )}

      {block.rows && (
        <dl className="p-benrows">
          {block.rows.map((row) => (
            <div key={row.label}>
              <dt>{row.label}</dt>
              <dd>{row.value}</dd>
            </div>
          ))}
        </dl>
      )}

      {block.contact && (
        <div className="p-benbox">
          <strong>{block.contact.name}</strong>
          <div className="p-row p-row--wrap" style={{ gap: 8, marginTop: 10 }}>
            <a className="p-btn p-btn--secondary p-btn--sm" href={`mailto:${block.contact.email}`}>
              <LuMail aria-hidden />
              {block.contact.email}
            </a>
            <a className="p-btn p-btn--secondary p-btn--sm" href={`tel:${block.contact.phone.replace(/\s/g, '')}`}>
              <LuPhone aria-hidden />
              {block.contact.phone}
            </a>
          </div>
        </div>
      )}

      {block.whatsapp && (
        <div className="p-benbox p-benbox--row">
          <div>
            <div className="p-xs p-muted">WhatsApp</div>
            <strong style={{ fontSize: 16 }}>{block.whatsapp.display}</strong>
          </div>
          <a
            className="p-btn p-btn--primary p-benwa"
            href={`https://wa.me/${block.whatsapp.number}?text=${encodeURIComponent(block.whatsapp.message)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <FaWhatsapp aria-hidden />
            Scrie pe WhatsApp
          </a>
        </div>
      )}

      {block.link && (
        <div style={{ marginTop: 'auto', paddingTop: 16 }}>
          {section ? (
            <Button variant="primary" onClick={() => onNavigate?.(section)} disabled={!onNavigate}>
              {block.link.label}
            </Button>
          ) : (
            <Button variant="primary" iconRight={LuExternalLink} href={block.link.href}>
              {block.link.label}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
