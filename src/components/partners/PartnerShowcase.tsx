import { motion, useReducedMotion } from 'motion/react'
import { Fragment, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { IconType } from 'react-icons'
import {
  MdAccountBalance,
  MdAccountCircle,
  MdArrowForward,
  MdBuild,
  MdBusiness,
  MdCheck,
  MdCheckCircle,
  MdCloud,
  MdCreditCard,
  MdDescription,
  MdDirectionsCar,
  MdDraw,
  MdFavorite,
  MdFitnessCenter,
  MdInsights,
  MdLink,
  MdLocalCarWash,
  MdLocalGasStation,
  MdLocationOn,
  MdPercent,
  MdReceipt,
  MdRedeem,
  MdSavings,
  MdSecurity,
  MdShoppingBag,
  MdSpeed,
  MdStore,
  MdSupportAgent,
  MdSync,
  MdVerified,
  MdWbSunny,
  MdWifi,
} from 'react-icons/md'
import { Link as RouterLink } from 'react-router-dom'

import { cx } from '../dashboard/pfa-ui'
import { FaqAccordion } from '../home/FaqSection'
import type {
  PartnerShowcase as ShowcaseData,
  Rich,
  ShowcaseAction,
  ShowcaseHeroCard,
  ShowcaseIcon,
  ShowcaseSection,
} from '../../data/partnerShowcases'

/**
 * Pagina unui partener, desenată din `data/partnerShowcases.ts`.
 *
 * Textul e al materialului primit, neschimbat; de aici vine doar forma, aceeași pe ambele
 * suprafețe (pagina publică de Parteneri și Beneficii). Nu repetă logoul și numele partenerului:
 * le are deja antetul panoului în care e pus.
 */

const ICONS: Record<ShowcaseIcon, IconType> = {
  account: MdAccountCircle,
  bank: MdAccountBalance,
  build: MdBuild,
  business: MdBusiness,
  card: MdCreditCard,
  carWash: MdLocalCarWash,
  cloud: MdCloud,
  document: MdDescription,
  fuel: MdLocalGasStation,
  gift: MdRedeem,
  heart: MdFavorite,
  insights: MdInsights,
  link: MdLink,
  location: MdLocationOn,
  percent: MdPercent,
  receipt: MdReceipt,
  register: MdStore,
  road: MdDirectionsCar,
  savings: MdSavings,
  security: MdSecurity,
  shopping: MdShoppingBag,
  signature: MdDraw,
  speed: MdSpeed,
  sport: MdFitnessCenter,
  sun: MdWbSunny,
  support: MdSupportAgent,
  sync: MdSync,
  verified: MdVerified,
  wifi: MdWifi,
}

const cols = (n: number) => ({ '--n': n }) as CSSProperties

/** Secțiunile intră la scroll, o singură dată. Fără mișcare pentru cine a cerut asta. */
function Reveal({ children }: { children: ReactNode }) {
  const reduceMotion = useReducedMotion()
  if (reduceMotion) return <div>{children}</div>
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  )
}

function IconTile({ icon, size = 44 }: { icon: ShowcaseIcon; size?: number }) {
  const Icon = ICONS[icon]
  return (
    <span className="p-show__tile" style={{ width: size, height: size }}>
      <Icon size={size * 0.5} aria-hidden />
    </span>
  )
}

function Pill({ label, strong = false }: { label: string; strong?: boolean }) {
  return <span className={cx('p-show__pill', strong && 'p-show__pill--strong')}>{label}</span>
}

function CheckList({ items, size = 'md' }: { items: string[]; size?: 'sm' | 'md' }) {
  return (
    <ul className={cx('p-show__checks', size === 'sm' && 'p-show__checks--sm')}>
      {items.map((item) => (
        <li key={item}>
          <MdCheck aria-hidden />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  )
}

function Heading({ title, lead, eyebrow }: { title?: string; lead?: string; eyebrow?: string }) {
  if (!title && !lead) return null
  return (
    <div className="p-show__heading">
      {eyebrow && <p className="p-show__eyebrow">{eyebrow}</p>}
      {title && <h3 className="p-show__h3">{title}</h3>}
      {lead && <p className="p-show__lead">{lead}</p>}
    </div>
  )
}

export function PartnerShowcase({ showcase }: { showcase: ShowcaseData }) {
  // Ancorele secțiunilor („Vezi ofertele”) sunt locale: un `#oferte` în URL s-ar bate cu rutarea.
  const sectionRefs = useRef(new Map<string, HTMLElement>())
  /** Filtrul ales în fiecare secțiune de carduri cu filtre, după indexul secțiunii. */
  const [filters, setFilters] = useState<Record<number, string>>({})
  const anchorRef = (id?: string) =>
    id
      ? (el: HTMLElement | null) => {
          if (el) sectionRefs.current.set(id, el)
          else sectionRefs.current.delete(id)
        }
      : undefined

  const rich = (value: Rich): ReactNode =>
    typeof value === 'string'
      ? value
      : value.map((part, index) => {
          if (typeof part === 'string') return <Fragment key={index}>{part}</Fragment>
          if ('strong' in part) return <strong key={index}>{part.strong}</strong>
          return (
            <a key={index} href={part.href} target="_blank" rel="noopener noreferrer">
              {part.link}
            </a>
          )
        })

  const actionButton = (action: ShowcaseAction, solid: boolean) => {
    const className = cx('p-show__btn', solid && 'p-show__btn--solid')
    if ('to' in action)
      return (
        <RouterLink key={action.label} to={action.to} className={className}>
          {action.label}
        </RouterLink>
      )
    if ('href' in action)
      return (
        <a key={action.label} href={action.href} target="_blank" rel="noopener noreferrer" className={className}>
          {action.label}
        </a>
      )
    return (
      <button
        key={action.label}
        type="button"
        className={className}
        onClick={() => sectionRefs.current.get(action.section)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
      >
        {action.label}
      </button>
    )
  }

  const heroCard = (c: ShowcaseHeroCard) => (
    <div className="p-show__herocard">
      <span aria-hidden className="p-show__ring" />
      <div className="p-show__herocard-body">
        {(c.top || c.status) && (
          <div className="p-show__herocard-top">
            {c.top && <strong>{c.top}</strong>}
            {c.status && <span>{c.status}</span>}
          </div>
        )}

        <div className="p-show__panel">
          {c.label && <p className="p-show__panel-label">{c.label}</p>}
          {c.title && <p className="p-show__panel-title">{c.title}</p>}
          {c.amount && (
            <div className="p-show__amount">
              {c.amount.prefix && <span>{c.amount.prefix}</span>}
              <strong>{c.amount.value}</strong>
              {c.amount.unit && <b>{c.amount.unit}</b>}
            </div>
          )}
          {c.text && <p className="p-show__panel-text">{rich(c.text)}</p>}
          {c.checks && (
            <div className="p-show__panel-sep">
              <CheckList items={c.checks} size="sm" />
            </div>
          )}
          {c.lines && (
            <div className="p-show__lines">
              {c.lines.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
          )}
          {c.chips && (
            <div className="p-show__chips">
              {c.chips.map((chip) => (
                <Pill key={chip} label={chip} />
              ))}
            </div>
          )}
          {c.stats && (
            <div className="p-show__minis">
              {c.stats.map((stat) => (
                <div key={stat.label}>
                  <strong>{stat.value}</strong>
                  <span>{stat.label}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {c.rows && (
          <div className="p-show__rows">
            {c.rows.map((row) => (
              <div key={row.title}>
                <div>
                  <strong>{row.title}</strong>
                  <span>{row.text}</span>
                </div>
                <b className={cx(row.positive && 'is-pos')}>{row.amount}</b>
              </div>
            ))}
          </div>
        )}

        {c.note && (
          <div className="p-show__smallnote">
            <strong>{c.note.title}</strong>
            <p>{c.note.text}</p>
          </div>
        )}
      </div>
    </div>
  )

  const section = (s: ShowcaseSection, sectionIndex: number): ReactNode => {
    switch (s.kind) {
      case 'cards': {
        const active = filters[sectionIndex] ?? 'all'
        const visible = s.filters && active !== 'all' ? s.cards.filter((item) => item.category === active) : s.cards
        const filterButton = (key: string, label: string) => (
          <button key={key} type="button" aria-pressed={active === key} onClick={() => setFilters((prev) => ({ ...prev, [sectionIndex]: key }))}>
            {label}
          </button>
        )
        return (
          <div ref={anchorRef(s.id)} className="p-show__anchor">
            <Heading title={s.title} lead={s.lead} eyebrow={s.eyebrow} />
            {s.filters && (
              <div role="group" aria-label="Filtrează beneficiile" className="p-show__filters">
                {filterButton('all', s.filters.all)}
                {s.filters.items.map((item) => filterButton(item.key, item.label))}
              </div>
            )}
            <div className={cx('p-show__cards', s.cards.length === 4 && 'p-show__cards--4')}>
              {visible.map((item) => (
                <div key={item.title} className="p-show__card p-show__card--hover p-show__card--col">
                  <IconTile icon={item.icon} />
                  <strong className="p-show__card-title">{item.title}</strong>
                  <p className="p-show__card-text">{item.text}</p>
                  {item.value && (
                    <div className="p-show__card-foot">
                      <Pill label={item.value} strong />
                    </div>
                  )}
                </div>
              ))}
            </div>
            {s.note && <p className="p-show__note">{s.note}</p>}
          </div>
        )
      }

      case 'stats':
        return (
          <div className="p-show__stats" style={cols(s.items.length)}>
            {s.items.map((item) => (
              <div key={item.title} className="p-show__stat">
                <strong>{item.value}</strong>
                <div>
                  <b>{item.title}</b>
                  <span>{item.text}</span>
                </div>
              </div>
            ))}
          </div>
        )

      case 'steps':
        return (
          <div ref={anchorRef(s.id)} className="p-show__anchor">
            <Heading title={s.title} lead={s.lead} eyebrow={s.eyebrow} />
            <ol className="p-show__steps" style={cols(s.items.length)}>
              {s.items.map((step, index) => (
                <li key={step.title} className={cx('p-show__card', 'p-show__step', index === 0 && 'is-first')}>
                  <span className="p-show__step-no">{String(index + 1).padStart(2, '0')}</span>
                  <strong className="p-show__card-title">{step.title}</strong>
                  <p className="p-show__card-text">{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        )

      case 'spotlight':
        return (
          <div ref={anchorRef(s.id)} className="p-show__anchor p-show__spotlight">
            <div>
              {s.icon && (
                <div className="p-show__spot-icon">
                  <IconTile icon={s.icon} />
                </div>
              )}
              {s.eyebrow && <p className="p-show__eyebrow">{s.eyebrow}</p>}
              <h3 className="p-show__h3">{s.title}</h3>
              {s.paragraphs.map((paragraph) => (
                <p key={paragraph} className="p-show__para">
                  {paragraph}
                </p>
              ))}
              {s.checks && (
                <div className="p-show__mt">
                  <CheckList items={s.checks} />
                </div>
              )}
              {s.note && <p className="p-show__boxnote">{s.note}</p>}
            </div>
            {heroCard(s.card)}
          </div>
        )

      case 'faq':
        return (
          <div className="p-show__faq">
            <div>
              <Heading title={s.title} lead={s.lead} eyebrow={s.eyebrow} />
              {s.link && (
                <a href={s.link.href} target="_blank" rel="noopener noreferrer" className="p-show__link p-show__link--up">
                  {s.link.label}
                </a>
              )}
            </div>
            <FaqAccordion items={s.items} dense idPrefix={`partner-faq-${sectionIndex}`} />
          </div>
        )

      case 'aboutSteps':
        return (
          <div ref={anchorRef(s.id)} className="p-show__anchor">
            <Heading title={s.title} lead={s.lead} />
            <div className="p-show__about">
              <div className="p-show__card p-show__card--brand">
                <IconTile icon={s.about.icon} />
                <strong className="p-show__about-title">{s.about.title}</strong>
                {s.about.paragraphs.map((paragraph) => (
                  <p key={paragraph} className="p-show__about-text">
                    {paragraph}
                  </p>
                ))}
                {s.about.link && (
                  <a href={s.about.link.href} target="_blank" rel="noopener noreferrer" className="p-show__link p-show__link--down">
                    {s.about.link.label}
                  </a>
                )}
                {s.about.stats && (
                  <div className="p-show__about-stats" style={cols(s.about.stats.length)}>
                    {s.about.stats.map((stat) => (
                      <div key={stat.label}>
                        <strong>{stat.value}</strong>
                        <span>{stat.label}</span>
                      </div>
                    ))}
                  </div>
                )}
                {s.about.labels && (
                  <div className="p-show__chips p-show__chips--loose">
                    {s.about.labels.map((label, index) => (
                      <Pill key={label} label={label} strong={index === 0} />
                    ))}
                  </div>
                )}
              </div>

              <ol className="p-show__card p-show__numbered">
                {s.steps.map((step, index) => (
                  <li key={step.title}>
                    <span>{index + 1}</span>
                    <div>
                      <strong>{step.title}</strong>
                      <p>{step.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )

      case 'chain':
        return (
          <div ref={anchorRef(s.id)} className="p-show__anchor p-show__chain">
            <Heading title={s.title} lead={s.lead} />
            <div className="p-show__chain-row" style={{ '--chain': s.items.map(() => 'minmax(0, 1fr)').join(' auto ') } as CSSProperties}>
              {s.items.flatMap((item, index) => {
                const node = (
                  <div key={item.title} className="p-show__card">
                    <IconTile icon={item.icon} size={40} />
                    <strong className="p-show__card-title p-show__card-title--tight">{item.title}</strong>
                    <p className="p-show__card-text p-show__card-text--tight">{item.text}</p>
                  </div>
                )
                if (index === s.items.length - 1) return [node]
                return [
                  node,
                  <span key={`${item.title}-arrow`} aria-hidden className="p-show__arrow">
                    <MdArrowForward size={24} />
                  </span>,
                ]
              })}
            </div>
          </div>
        )

      case 'locations':
        return (
          <div>
            <div className="p-show__loc-head">
              <Heading title={s.title} lead={s.lead} />
              <div className="p-show__loc-price">
                <Pill label={s.price} strong />
              </div>
            </div>
            <div className="p-show__places">
              {s.items.map((place) => (
                <div key={place.city} className="p-show__card p-show__card--hover p-show__place">
                  <MdLocationOn aria-hidden />
                  <div>
                    <strong>{place.city}</strong>
                    <span>{place.county}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )

      case 'callout':
        return (
          <div className="p-show__card p-show__card--brand p-show__callout">
            <div>
              <strong>{s.title}</strong>
              <p>{s.text}</p>
            </div>
            <div className="p-show__callout-badge">
              <Pill label={s.badge} strong />
            </div>
          </div>
        )

      case 'products':
        return (
          <div ref={anchorRef(s.id)} className="p-show__anchor">
            <Heading title={s.title} lead={s.lead} />
            <div className="p-show__products">
              {s.items.map((product) => (
                <div key={product.name} className="p-show__card p-show__card--hover p-show__card--col p-show__product">
                  <div>
                    <Pill label={product.label} strong />
                  </div>
                  <strong className="p-show__product-name">{product.name}</strong>
                  <p className="p-show__product-desc">{product.description}</p>
                  <p className="p-show__product-price">
                    {product.price}
                    <span> {product.unit}</span>
                  </p>
                  <p className="p-show__product-tax">{product.taxNote}</p>
                  <ul className="p-show__product-features">
                    {product.features.map((feature) => (
                      <li key={feature}>
                        <MdCheckCircle aria-hidden />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="p-show__firstyear">
                    <div>
                      <strong>{product.firstYear.title}</strong>
                      <span>{product.firstYear.subtitle}</span>
                    </div>
                    <div className="p-show__firstyear-value">
                      <span>{product.firstYear.prefix}</span>
                      <strong>{product.firstYear.value}</strong>
                      <b>{product.firstYear.unit}</b>
                    </div>
                  </div>
                  <a href={product.cta.href} target="_blank" rel="noopener noreferrer" className="p-show__btn p-show__btn--solid p-show__btn--block">
                    {product.cta.label}
                  </a>
                </div>
              ))}
            </div>
            <p className="p-show__footnote">{s.footnote}</p>
          </div>
        )

      case 'notes':
        return (
          <div className="p-show__notes">
            {s.items.map((note, index) => (
              <div key={index} className={cx('p-show__card', note.label ? 'p-show__card--wash' : 'p-show__card--muted')}>
                {note.label && <p className="p-show__panel-label p-show__panel-label--caps">{note.label}</p>}
                {note.title && (
                  <p className={cx('p-show__note-title', note.titleUnit && 'p-show__note-title--lg', note.label && 'p-show__mt-xs')}>
                    {note.title}
                    {note.titleUnit && <span> {note.titleUnit}</span>}
                  </p>
                )}
                <p className={cx('p-show__note-text', note.title && 'p-show__mt-xs')}>{rich(note.text)}</p>
              </div>
            ))}
          </div>
        )
    }
  }

  const { hero, cta, footer } = showcase

  return (
    <div className="p-show">
      {showcase.intro && <p className="p-show__intro">{rich(showcase.intro)}</p>}

      {/* Hero: promisiunea parteneriatului, lângă oferta principală */}
      <div className="p-show__hero">
        <div>
          <p className="p-show__eyebrow">{hero.eyebrow}</p>
          <h2 className="p-show__h2">{hero.headline}</h2>
          <p className="p-show__hero-lead">{rich(hero.lead)}</p>
          <div className="p-show__actions">{hero.actions.map((action, index) => actionButton(action, index === 0))}</div>
          {hero.micro && (
            <div className="p-show__micro">
              {hero.micro.map((item) => (
                <span key={item}>
                  <MdCheck aria-hidden />
                  {item}
                </span>
              ))}
            </div>
          )}
        </div>
        {heroCard(hero.card)}
      </div>

      {showcase.sections.map((s, index) => (
        <Reveal key={index}>{section(s, index)}</Reveal>
      ))}

      {/* Îndemnul final: banda închisă la culoare, ca pagina să aibă un capăt */}
      {cta && (
        <Reveal>
          <div className="p-show__cta">
            <div>
              <p className="p-show__cta-title">{cta.title}</p>
              <p className="p-show__cta-text">{cta.text}</p>
            </div>
            <div className="p-show__cta-action">{actionButton(cta.action, true)}</div>
          </div>
        </Reveal>
      )}

      <div className="p-show__foot">
        <strong>{footer.left}</strong>
        {footer.right && <span>{footer.right}</span>}
        {footer.link && (
          <a href={footer.link.href} target="_blank" rel="noopener noreferrer">
            {footer.link.label}
          </a>
        )}
      </div>
    </div>
  )
}
