import type { ReactNode } from 'react'
import type { IconType } from 'react-icons'
import { FaWhatsapp } from 'react-icons/fa'
import { LuCheck, LuGlobe, LuMail, LuMapPin, LuNavigation, LuPhone } from 'react-icons/lu'

import { uploadUrl } from '../../../lib/api'
import type { CompanyPageBlock } from '../../../services/company.service'
import { PlaceMap } from '../../cars/map/LazyMaps'
import { cx } from '../../dashboard/pfa-ui'
import { highlightIcon } from '../highlightIcons'
import { hasPin } from '../sections'
import { blockDefinition, filledItems, isFilled } from './blocks'
import { buttonHref, directionsUrl, normalizeUrl, type SiteContext } from './shared'
import { SiteFleet } from './SiteFleet'
import { SiteHero } from './SiteHero'

/** Un bloc al site-ului, desenat după tip. Aranjamentul (`variant`) e atribut pe secțiune și îl face CSS-ul. */
interface BlockProps {
  block: CompanyPageBlock
  context: SiteContext
}

export function SiteBlock({ block, context }: BlockProps) {
  if (block.type === 'hero') return <SiteHero block={block} context={context} />

  const definition = blockDefinition(block.type)!
  const cars = context.company.cars.length
  const title = block.title.trim() || (block.type === 'flota' && cars > 0 ? `Flota (${cars})` : definition.title)

  if (!isFilled(block, context.company)) {
    // Doar în constructor: vizitatorul nu vede niciodată un bloc gol.
    return (
      <div className="cs-wrap">
        <div className="cs-ghost">
          <strong>{title || definition.label}</strong>
          <span>Fără conținut încă</span>
        </div>
      </div>
    )
  }

  // Blocurile de text își poartă titlul în ele, lângă fotografie.
  const ownTitle = block.type === 'text' || block.type === 'banner'
  return (
    <div className="cs-wrap">
      {!ownTitle && title && <h2 className="cs-title">{title}</h2>}
      <div className="cs-block__body">{renderBody(block, context)}</div>
    </div>
  )
}

function renderBody(block: CompanyPageBlock, context: SiteContext): ReactNode {
  const { company } = context
  switch (block.type) {
    case 'despre':
      return <div className="cs-about"><p>{company.publicDescription}</p></div>
    case 'avantaje':
      return <Highlights context={context} />
    case 'flota':
      return <SiteFleet variant={block.variant} context={context} />
    case 'program':
      return <Schedule context={context} />
    case 'intrebari':
      return <Faq context={context} open={block.variant === 'coloane'} />
    case 'locatie':
      return <Pickup context={context} />
    case 'contact':
      return <Contact context={context} />
    case 'text':
      return <TextBlock block={block} context={context} />
    case 'banner':
      return <Banner block={block} context={context} />
    case 'galerie':
      return (
        <div className="cs-gallery">
          {filledItems(block).map((item, index) => (
            <figure key={`${item.imageUrl}-${index}`}>
              <img src={uploadUrl(item.imageUrl)} alt={item.title} loading="lazy" />
              {item.title && <figcaption>{item.title}</figcaption>}
            </figure>
          ))}
        </div>
      )
    case 'cifre':
      return (
        <div className="cs-stats">
          {filledItems(block).map((item, index) => (
            <div key={index} className="cs-stat">
              <strong>{item.value}</strong>
              <span>{item.title}</span>
            </div>
          ))}
        </div>
      )
    case 'pasi':
      return (
        <ol className="cs-steps">
          {filledItems(block).map((item, index) => (
            <li key={index} className="cs-step">
              <span className="cs-step__no">{index + 1}</span>
              <div>
                <strong>{item.title}</strong>
                {item.text && <p>{item.text}</p>}
              </div>
            </li>
          ))}
        </ol>
      )
    case 'tarife':
      return (
        <div className="cs-prices">
          {filledItems(block).map((item, index) => (
            <div key={index} className="cs-price">
              <span className="cs-price__name">{item.title}</span>
              {item.value && <strong>{item.value}</strong>}
              {item.text && (
                <ul>
                  {item.text.split('\n').filter((line) => line.trim()).map((line, row) => (
                    <li key={row}><LuCheck aria-hidden />{line}</li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )
    case 'recenzii':
      return (
        <div className="cs-quotes">
          {filledItems(block).map((item, index) => (
            <blockquote key={index} className="cs-quote">
              <p>{item.text}</p>
              {item.title && <footer>{item.title}</footer>}
            </blockquote>
          ))}
        </div>
      )
    default:
      return null
  }
}

function BlockButton({ block, context }: BlockProps) {
  const href = buttonHref(block.buttonTarget, block.buttonUrl, context)
  if (!href || !block.buttonLabel.trim()) return null
  const outside = href.startsWith('https://')
  return (
    <a className="cs-btn cs-btn--accent" href={href} {...(outside ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
      {block.buttonLabel}
    </a>
  )
}

function TextBlock({ block, context }: BlockProps) {
  const photo = block.variant === 'simplu' ? null : block.imageUrl
  return (
    <div className={cx('cs-media', photo && 'cs-media--photo')}>
      <div className="cs-media__text">
        {block.title && <h2 className="cs-title">{block.title}</h2>}
        {block.text && <p className="cs-prose">{block.text}</p>}
        <BlockButton block={block} context={context} />
      </div>
      {photo && <img className="cs-media__photo" src={uploadUrl(photo)} alt="" loading="lazy" />}
      {!photo && context.editing && block.variant !== 'simplu' && <div className="cs-ghost cs-ghost--photo"><span>Fotografie</span></div>}
    </div>
  )
}

function Banner({ block, context }: BlockProps) {
  const photo = block.variant === 'foto' && block.imageUrl
  return (
    <div className="cs-banner">
      {photo && <img className="cs-banner__photo" src={uploadUrl(photo)} alt="" loading="lazy" />}
      <div className="cs-banner__text">
        {block.title && <h2 className="cs-title">{block.title}</h2>}
        {block.text && <p>{block.text}</p>}
      </div>
      <BlockButton block={block} context={context} />
    </div>
  )
}

function Highlights({ context }: { context: SiteContext }) {
  return (
    <div className="cs-highlights">
      {context.company.content.highlights.map((highlight, index) => {
        const Icon = highlightIcon(highlight.iconKey)
        return (
          <div key={`${highlight.title}-${index}`} className="cs-highlight">
            <div className="cs-highlight__top">
              <span className="cs-highlight__icon"><Icon aria-hidden /></span>
              <span className="cs-highlight__no">{String(index + 1).padStart(2, '0')}</span>
            </div>
            <div>
              <strong>{highlight.title}</strong>
              {highlight.text && <p>{highlight.text}</p>}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function Schedule({ context }: { context: SiteContext }) {
  const { schedule, coverageAreas, coverageNote } = context.company.content
  const areas = coverageAreas.length > 0 || Boolean(coverageNote)
  return (
    <div className={cx('cs-schedule', schedule.length > 0 && areas && 'cs-schedule--2')}>
      {schedule.length > 0 && (
        <div className="cs-hours">
          {schedule.map((row, index) => (
            <div key={`${row.day}-${index}`}>
              <strong>{row.day}</strong>
              <span>{row.hours}</span>
            </div>
          ))}
        </div>
      )}
      {areas && (
        <div>
          {coverageAreas.length > 0 && (
            <div className="cs-areas">
              {coverageAreas.map((area) => <span key={area}>{area}</span>)}
            </div>
          )}
          {coverageNote && <p className="cs-muted cs-pre">{coverageNote}</p>}
        </div>
      )}
    </div>
  )
}

function Faq({ context, open }: { context: SiteContext; open: boolean }) {
  return (
    <div className="cs-faq">
      {context.company.content.faq.map((entry, index) =>
        open ? (
          <div key={index} className="cs-faq__open">
            <strong>{entry.question}</strong>
            <p>{entry.answer}</p>
          </div>
        ) : (
          <details key={index}>
            <summary>{entry.question}</summary>
            <p>{entry.answer}</p>
          </details>
        ),
      )}
    </div>
  )
}

/** Adresa firmei, cu harta lângă ea. Fără pin rămân adresa și indicația scrise de om. */
function Pickup({ context }: { context: SiteContext }) {
  const { company, preview, theme } = context
  const { pickup } = company
  const pinned = hasPin(pickup)
  return (
    <div className={cx('cs-pickup', pinned && 'cs-pickup--map')}>
      <div className="cs-pickup__info">
        {pickup.address && <p className="cs-pickup__address"><LuMapPin aria-hidden />{pickup.address}</p>}
        {pickup.note && <p className="cs-muted cs-pre">{pickup.note}</p>}
        {pinned && (
          <div>
            <a className="cs-btn cs-btn--outline" href={directionsUrl(pickup.latitude!, pickup.longitude!)} target="_blank" rel="noopener noreferrer">
              <LuNavigation aria-hidden />
              Deschide în hărți
            </a>
          </div>
        )}
      </div>
      {pinned && (
        <div className="cs-pickup__map">
          {/* În previzualizare harta stă locului: una care prinde rotița ar bloca derularea. */}
          <PlaceMap latitude={pickup.latitude!} longitude={pickup.longitude!} accent={theme.accent} height={300} interactive={!preview} />
        </div>
      )}
    </div>
  )
}

function Contact({ context }: { context: SiteContext }) {
  const { company } = context
  const hasButtons = Boolean(company.phone || company.email || company.whatsAppEnabled)
  if (!hasButtons && !company.location && !company.website) {
    return (
      <div className="cs-contact">
        <p className="cs-muted">Firma nu a făcut publice date de contact. Poți trimite o cerere direct de pe anunțul mașinii care te interesează.</p>
      </div>
    )
  }
  return (
    <div className="cs-contact">
      <div className="cs-contact__stack">
        {(company.location || company.website) && (
          <div className="cs-contact__lines">
            {company.location && <ContactLine icon={LuMapPin}>{company.location}</ContactLine>}
            {company.website && (
              <ContactLine icon={LuGlobe}>
                <a href={normalizeUrl(company.website)} target="_blank" rel="noopener noreferrer">{company.website}</a>
              </ContactLine>
            )}
          </div>
        )}
        {hasButtons && (
          <div className="cs-contact__buttons">
            {company.whatsAppEnabled && company.phone && (
              <a className="cs-btn cs-btn--accent" href={`https://wa.me/${company.phone.replace(/\D/g, '')}`} target="_blank" rel="noopener">
                <FaWhatsapp aria-hidden />
                WhatsApp
              </a>
            )}
            {company.phone && (
              <a className="cs-btn cs-btn--outline" href={`tel:${company.phone.replace(/\s/g, '')}`}>
                <LuPhone aria-hidden />
                {company.phone}
              </a>
            )}
            {company.email && (
              <a className="cs-btn cs-btn--outline" href={`mailto:${company.email}`}>
                <LuMail aria-hidden />
                {company.email}
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function ContactLine({ icon: Icon, children }: { icon: IconType; children: ReactNode }) {
  return (
    <div className="cs-line">
      <span className="cs-line__icon"><Icon aria-hidden /></span>
      <div className="cs-line__text">{children}</div>
    </div>
  )
}
