import { useEffect, useRef, useState } from 'react'
import { LuArrowRight, LuCheck, LuExternalLink, LuGift, LuMail, LuMessageCircle, LuPhone } from 'react-icons/lu'

import { partnerBenefits, type BenefitBlock, type PartnerBenefit } from '../../../../data/benefits'
import { BCR_ONBOARDING_URL } from '../../../../data/partners'
import { getPartnerShowcase } from '../../../../data/partnerShowcases'
import { BcrOffer } from '../../../partners/BcrOffer'
import { EldriveOffer } from '../../../partners/EldriveOffer'
import { PartnerShowcase } from '../../../partners/PartnerShowcase'
import { DASHBOARD_TOKENS } from '../../dashboardTheme'
import { Badge, Button, Page, PageHeader } from '../../pfa-ui'

/**
 * Beneficii: partenerii într-o coloană de logouri, oferta celui ales alături. Pe telefon coloana
 * devine o bandă derulabilă deasupra panoului.
 */
export function BenefitsPage({ onNavigate }: { onNavigate?: (section: string) => void }) {
  const [slug, setSlug] = useState(partnerBenefits[0].slug)
  const partner = partnerBenefits.find((p) => p.slug === slug) ?? partnerBenefits[0]
  const railRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const rail = railRef.current
    const active = rail?.querySelector<HTMLElement>('[aria-selected="true"]')
    if (rail && active && rail.scrollWidth > rail.clientWidth) rail.scrollLeft = active.offsetLeft - (rail.clientWidth - active.clientWidth) / 2
  }, [slug])

  return (
    <Page>
      <PageHeader title="Beneficii" />
      <div className="p-partners">
        <div ref={railRef} className="p-partners__rail" role="tablist" aria-label="Parteneri">
          {partnerBenefits.map((p) => (
            <button key={p.slug} type="button" role="tab" aria-selected={p.slug === slug} className="p-partner-tab" onClick={() => setSlug(p.slug)}>
              <span className="p-partner-tab__logo">
                <img src={p.image} alt="" />
              </span>
              <span className="p-partner-tab__name">{p.name}</span>
            </button>
          ))}
        </div>
        <PartnerPanel key={partner.slug} partner={partner} onNavigate={onNavigate} />
      </div>
    </Page>
  )
}

function PartnerPanel({ partner, onNavigate }: { partner: PartnerBenefit; onNavigate?: (section: string) => void }) {
  const showcase = getPartnerShowcase(partner.slug)
  return (
    <section className="p-partner p-enter" role="tabpanel" aria-label={partner.name}>
      <header className="p-partner__head">
        <span className="p-partner__logo">
          <img src={partner.image} alt={partner.name} />
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="p-partner__name">{partner.name}</div>
          {partner.tagline && <div className="p-small p-muted">{partner.tagline}</div>}
        </div>
        {partner.website && (
          <Button size="sm" variant="ghost" iconRight={LuExternalLink} href={partner.website}>
            {partner.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}
          </Button>
        )}
      </header>

      <div className="p-partner__body">
        {(partner.intro || partner.highlight) && (
          <div className="p-partner__lead">
            {partner.intro && (
              <div className="p-stack" style={{ alignItems: 'flex-start' }}>
                <p className="p-prose">{partner.intro}</p>
                {partner.slug === 'bcr' && (
                  <Button variant="primary" iconRight={LuExternalLink} href={BCR_ONBOARDING_URL}>
                    Deschide contul George
                  </Button>
                )}
              </div>
            )}
            {partner.highlight && (
              <div className="p-perk">
                <span className="p-perk__amount">
                  <LuGift aria-hidden />
                  {partner.highlight.amount}
                </span>
                <span className="p-strong">{partner.highlight.title}</span>
                {partner.highlight.note && <span className="p-xs p-subtle">{partner.highlight.note}</span>}
              </div>
            )}
          </div>
        )}

        {partner.showBcrOffers && <BcrOffer tokens={DASHBOARD_TOKENS} />}
        {partner.slug === 'eldrive' && <EldriveOffer tokens={DASHBOARD_TOKENS} title="Oferta Eldrive pentru RIDElance" />}
        {showcase && <PartnerShowcase showcase={showcase} tokens={DASHBOARD_TOKENS} />}

        {partner.blocks.length > 0 && (
          <div className={partner.blocks.length > 1 ? 'p-grid p-grid--2' : 'p-grid'}>
            {partner.blocks.map((block) => (
              <Block key={block.title} block={block} onNavigate={onNavigate} />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

function Block({ block, onNavigate }: { block: BenefitBlock; onNavigate?: (section: string) => void }) {
  const section = block.link?.href.startsWith('section:') ? block.link.href.slice('section:'.length) : null
  return (
    <div className="p-benefit">
      {block.badge && <Badge tone="accent">{block.badge}</Badge>}
      <div className="p-strong" style={{ fontSize: 14.5 }}>
        {block.title}
      </div>
      {block.text && <p className="p-small p-muted" style={{ margin: 0, lineHeight: 1.6 }}>{block.text}</p>}
      {block.checks && (
        <ul className="p-ticks" style={{ gridTemplateColumns: '1fr' }}>
          {block.checks.map((c) => (
            <li key={c}>
              <LuCheck aria-hidden />
              {c}
            </li>
          ))}
        </ul>
      )}
      {block.rows && (
        <div className="p-lines">
          {block.rows.map((row) => (
            <div key={row.label}>
              <span className="p-muted">{row.label}</span>
              <span className="p-strong" style={{ textAlign: 'right' }}>
                {row.value}
              </span>
            </div>
          ))}
        </div>
      )}
      {block.contact && (
        <div className="p-stack p-stack--sm">
          <span className="p-strong p-small">{block.contact.name}</span>
          <div className="p-row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <Button size="sm" icon={LuMail} href={`mailto:${block.contact.email}`}>
              {block.contact.email}
            </Button>
            <Button size="sm" icon={LuPhone} href={`tel:${block.contact.phone.replace(/\s/g, '')}`}>
              {block.contact.phone}
            </Button>
          </div>
        </div>
      )}
      {block.whatsapp && (
        <div className="p-row" style={{ gap: 12, flexWrap: 'wrap', justifyContent: 'space-between' }}>
          <span className="p-num p-strong">{block.whatsapp.display}</span>
          <Button size="sm" variant="primary" icon={LuMessageCircle} href={`https://wa.me/${block.whatsapp.number}?text=${encodeURIComponent(block.whatsapp.message)}`}>
            Scrie pe WhatsApp
          </Button>
        </div>
      )}
      {block.link && (
        <div style={{ marginTop: 'auto', paddingTop: 6 }}>
          {section ? (
            <Button variant="primary" iconRight={LuArrowRight} disabled={!onNavigate} onClick={() => onNavigate?.(section)}>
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
