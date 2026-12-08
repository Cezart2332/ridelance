import { useRef, useState } from 'react'
import { LuCheck, LuExternalLink, LuQrCode } from 'react-icons/lu'

import { cx } from '../dashboard/pfa-ui'
import {
  BCR_OFFER_CAMPAIGN,
  BCR_OFFER_CTA,
  BCR_OFFER_HERO,
  BCR_OFFER_LEGAL,
  BCR_OFFER_SECTION,
  BCR_OFFER_VALIDITY,
  BCR_OFFER_VARIANTS,
  type BcrTextSegment,
  type BcrVariant,
} from '../../data/bcrOffer'
import { BCR_ACCOUNT } from '../../data/partners'

/**
 * Oferta BCR × RIDElance — aceeași componentă în pagina publică de Parteneri și în Beneficii.
 *
 * Textul vine întreg din `data/bcrOffer.ts` și nu se rescrie aici: sunt comisioane bancare și
 * clauze de campanie. PFA și SRL stau pe același comutator: aceleași rubrici cu alte cifre.
 */
export function BcrOffer({ showQr = true }: { showQr?: boolean }) {
  const [variantId, setVariantId] = useState<BcrVariant['id']>('pfa')
  const variant = BCR_OFFER_VARIANTS.find((entry) => entry.id === variantId) ?? BCR_OFFER_VARIANTS[0]
  const variantsRef = useRef<HTMLDivElement>(null)

  // Derulare, nu link cu ancoră: un `href="#..."` ar fi schimbat ruta.
  const scrollToVariants = () => variantsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  return (
    <div className="p-bcr">
      <Hero onSeeOffer={scrollToVariants} />
      <Validity />

      <div ref={variantsRef}>
        <h3 className="p-bcr__h3">{BCR_OFFER_SECTION.title}</h3>
        <p className="p-bcr__lede">{BCR_OFFER_SECTION.text}</p>

        <div role="tablist" aria-label="Tip client" className="p-bcr__tabs">
          {BCR_OFFER_VARIANTS.map((entry) => (
            <button key={entry.id} type="button" role="tab" aria-selected={entry.id === variantId} onClick={() => setVariantId(entry.id)}>
              {entry.tab}
            </button>
          ))}
        </div>

        <div className="p-bcr__split">
          <ProductCard variant={variant} />
          <div className="p-bcr__col">
            <FreePeriods variant={variant} />
            <DiscountConditions variant={variant} />
          </div>
        </div>
      </div>

      <Campaign />
      <CallToAction showQr={showQr} />
      <Legal />
    </div>
  )
}

function Hero({ onSeeOffer }: { onSeeOffer: () => void }) {
  const { eyebrow, titleLines, lead, offer, seeOffer, openAccount } = BCR_OFFER_HERO
  return (
    <div className="p-bcr__hero">
      <div>
        <span className="p-bcr__eyebrow">{eyebrow}</span>
        <h2 className="p-bcr__title">
          {titleLines.map((line) => (
            <span key={line}>{line}</span>
          ))}
        </h2>
        <p className="p-bcr__lead">
          <Segments segments={lead} />
        </p>
        <div className="p-bcr__actions">
          <button type="button" className="p-bcr__btn p-bcr__btn--solid" onClick={onSeeOffer}>
            {seeOffer}
          </button>
          <a className="p-bcr__btn" href={BCR_ACCOUNT.url} target="_blank" rel="noopener noreferrer">
            {openAccount}
            <LuExternalLink aria-hidden />
          </a>
        </div>
      </div>

      <div className="p-bcr__amount">
        <span className="p-bcr__label p-bcr__label--brand">{offer.label}</span>
        <strong>{offer.amount}</strong>
        <b>{offer.period}</b>
        <div>
          <b>{offer.totalTitle}</b>
          <span>{offer.totalNote}</span>
        </div>
      </div>
    </div>
  )
}

function Validity() {
  return (
    <div className="p-bcr__validity">
      <div>
        <strong>{BCR_OFFER_VALIDITY.title}</strong>
        <p>{BCR_OFFER_VALIDITY.text}</p>
      </div>
      <span className="p-bcr__pill p-bcr__pill--brand">{BCR_OFFER_VALIDITY.badge}</span>
    </div>
  )
}

/** Produsul bancar: ce e, ce include, cât costă. */
function ProductCard({ variant }: { variant: BcrVariant }) {
  return (
    <div className="p-bcr__card">
      <h4>{variant.title}</h4>
      <p className="p-bcr__text">{variant.lead}</p>

      <div className="p-bcr__pills">
        {variant.pills.map((pill) => (
          <span key={pill} className="p-bcr__pill">
            {pill}
          </span>
        ))}
      </div>

      <div className="p-bcr__benefits">
        {variant.benefits.map((benefit) => (
          <div key={benefit.title} className="p-bcr__benefit">
            <LuCheck aria-hidden />
            <div>
              <strong>{benefit.title}</strong>
              <p>{benefit.text}</p>
            </div>
          </div>
        ))}
      </div>

      <FeeTable variant={variant} />
    </div>
  )
}

/** Grila de comisioane: tabel adevărat, derulează pe orizontală pe ecran mic. */
function FeeTable({ variant }: { variant: BcrVariant }) {
  return (
    <div className="p-bcr__fees">
      <table>
        <thead>
          <tr>
            {BCR_OFFER_SECTION.feeTableHeaders.map((heading) => (
              <th key={heading}>{heading}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {variant.fees.map((row) => (
            <tr key={row.payments}>
              <td>{row.payments}</td>
              <td>{row.standard}</td>
              <td>{row.discounted}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Perioadele fără comision, după vechimea firmei. */
function FreePeriods({ variant }: { variant: BcrVariant }) {
  return (
    <div className="p-bcr__col p-bcr__col--tight">
      {variant.freePeriods.map((period) => (
        <div key={period.scope} className={cx('p-bcr__period', period.featured && 'is-on')}>
          <span className="p-bcr__label">{period.scope}</span>
          <strong>{period.headline}</strong>
          <p>{period.text}</p>
        </div>
      ))}
    </div>
  )
}

/** Condițiile care aduc procente. Procentul stă în stânga, ca să se citească coloana. */
function DiscountConditions({ variant }: { variant: BcrVariant }) {
  return (
    <div className="p-bcr__card">
      <h4>{variant.discountsTitle}</h4>
      <p className="p-bcr__text">{variant.discountsLead}</p>
      <div className="p-bcr__discounts">
        {variant.discounts.map((discount) => (
          <div key={discount.title} className="p-bcr__discount">
            <span>{discount.value}</span>
            <div>
              <strong>{discount.title}</strong>
              <p>{discount.text}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Beneficiul care e al nostru, nu al băncii — de aceea stă separat. */
function Campaign() {
  return (
    <div className="p-bcr__band">
      <div>
        <h4>{BCR_OFFER_CAMPAIGN.title}</h4>
        <p className="p-bcr__lead p-bcr__lead--sm">
          <Segments segments={BCR_OFFER_CAMPAIGN.text} />
        </p>
      </div>
      <div className="p-bcr__stat">
        <span className="p-bcr__label">{BCR_OFFER_CAMPAIGN.statLabel}</span>
        <strong>{BCR_OFFER_CAMPAIGN.statValue}</strong>
        <small>{BCR_OFFER_CAMPAIGN.statNote}</small>
      </div>
    </div>
  )
}

/** Închiderea: butonul și codul QR, din aceeași sursă (`BCR_ACCOUNT`). */
function CallToAction({ showQr }: { showQr: boolean }) {
  return (
    <div className={cx('p-bcr__hero', 'p-bcr__cta', !showQr && 'p-bcr__cta--solo')}>
      <div>
        <h3 className="p-bcr__h3">{BCR_OFFER_CTA.title}</h3>
        <p className="p-bcr__lead p-bcr__lead--sm">{BCR_OFFER_CTA.text}</p>
        <div className="p-bcr__actions">
          <a className="p-bcr__btn p-bcr__btn--solid p-bcr__btn--lg" href={BCR_ACCOUNT.url} target="_blank" rel="noopener noreferrer">
            {BCR_OFFER_CTA.button}
            <LuExternalLink aria-hidden />
          </a>
        </div>
      </div>
      {showQr && (
        <div className="p-bcr__qr">
          <img src={BCR_ACCOUNT.qrImage} alt={BCR_ACCOUNT.qrLabel} />
          <span>
            <LuQrCode aria-hidden />
            {BCR_ACCOUNT.qrLabel}
          </span>
        </div>
      )}
    </div>
  )
}

/** Notele de subsol: condițiile în care oferta de mai sus e adevărată. */
function Legal() {
  return (
    <div className="p-bcr__legal">
      {BCR_OFFER_LEGAL.map((entry) => (
        <p key={entry.label}>
          <strong>{entry.label}</strong> {entry.text}
        </p>
      ))}
    </div>
  )
}

/** Frazele care au o bucată îngroșată în mijloc. */
function Segments({ segments }: { segments: readonly BcrTextSegment[] }) {
  return (
    <>
      {segments.map((segment) => (segment.strong ? <strong key={segment.text}>{segment.text}</strong> : <span key={segment.text}>{segment.text}</span>))}
    </>
  )
}
