import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import type { IconType } from 'react-icons'
import { FaWhatsapp } from 'react-icons/fa'
import { LuArrowLeft, LuArrowRight, LuGlobe, LuMail, LuMapPin, LuNavigation, LuPhone } from 'react-icons/lu'
import { MdVerified } from 'react-icons/md'

import CarListCard from '../cars/CarListCard'
import { FleetMap, PlaceMap } from '../cars/map/LazyMaps'
import type { FleetMapPoint } from '../cars/map/FleetMap'
import { OwnerAvatar } from '../common/OwnerAvatar'
import '../site/site.css'
import { cx } from '../dashboard/pfa-ui'
import { uploadUrl } from '../../lib/api'
import type { Car } from '../../services/cars.service'
import type { PublicCompany } from '../../services/company.service'
import { formatCarStatus } from '../../utils/carLabels'
import { hasActiveDiscount } from '../../utils/carPricing'
import { normalizeContent, normalizeTheme, themeVars, withAlpha } from './companyTheme'
import { highlightIcon } from './highlightIcons'
import { hasPin, visibleSections, type SectionId } from './sections'

/**
 * Mini-site-ul public al unei firme.
 *
 * Un singur component pentru două locuri: pagina publică de la `/{slug}` și previzualizarea din
 * editorul de flotă. Previzualizarea nu are cum să mintă, fiindcă nu e o a doua implementare — e
 * exact ce vede vizitatorul, cu datele nesalvate încă.
 *
 * Tot conținutul e pe o singură pagină. Meniul derulează, nu navighează: o flotă cu patru mașini
 * n-are nevoie de cinci rute, iar linkul distribuit trebuie să ducă la tot.
 *
 * Pagina are bara ei de sus, în locul barei RIDElance (vezi `siteHeader`): logo-ul și numele firmei,
 * secțiunile și un buton mic înapoi spre RIDElance. Pe ecran lat secțiunile stau în bară; pe
 * telefon coboară într-o bandă care se derulează lateral. Pragurile sunt pe lățimea containerului:
 * previzualizarea din dashboard e un panou îngust într-un ecran lat și trebuie să arate ca pagina
 * văzută pe un ecran de lățimea panoului, nu ca o pagină de desktop strivită.
 *
 * Culorile firmei trăiesc într-un set de variabile CSS puse pe containerul de aici. În afara lui
 * — subsolul — nimic nu se tematizează. Pagina e a firmei, dar e găzduită la noi: butonul înapoi
 * spre RIDElance și subsolul o spun fără să scrie nicăieri „găzduit de".
 */

interface CompanySiteProps {
  company: PublicCompany
  /** În editor: fără bară lipită, fără linkuri care navighează. */
  preview?: boolean
}

/** Inițialele iau culoarea firmei când nu există logo: altfel o pastilă albastră stă într-un antet verde. */
const avatarStyle = (company: PublicCompany): CSSProperties | undefined =>
  company.logoUrl ? undefined : { background: 'var(--cs-accent)', color: 'var(--cs-button-text)' }

export function CompanySite({ company, preview = false }: CompanySiteProps) {
  const theme = normalizeTheme(company.theme)
  const content = normalizeContent(company.content)
  const sections = visibleSections({ ...company, content })
  const [active, setActive] = useState<SectionId | null>(null)

  // Cheia se schimbă doar când chiar apare sau dispare o secțiune — exact când observatorul
  // trebuie refăcut.
  const sectionKey = sections.map((section) => section.id).join(',')

  useEffect(() => {
    if (preview) return

    const observed = sectionKey
      .split(',')
      .map((id) => document.getElementById(`sectiune-${id}`))
      .filter((element): element is HTMLElement => element !== null)

    if (observed.length === 0) return

    // Banda de sus a ferestrei, sub bara fixă: secțiunea „activă" e cea care tocmai a ajuns
    // acolo, nu cea care ocupă cel mai mult ecran — altfel Flota, fiind cea mai înaltă, ar fi
    // rămas marcată aproape tot timpul. Banda ține până la jumătatea ecranului tocmai ca ultima
    // secțiune să apuce să intre în ea: la capătul paginii nu mai există scroll care s-o ridice.
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]

        if (visible) {
          setActive(visible.target.id.replace('sectiune-', '') as SectionId)
        }
      },
      { rootMargin: '-140px 0px -45% 0px' },
    )

    observed.forEach((element) => observer.observe(element))
    return () => observer.disconnect()
  }, [preview, sectionKey])

  const hasContact = Boolean(company.phone || company.email || company.whatsAppEnabled)
  const has = (id: SectionId) => sections.some((section) => section.id === id)

  return (
    <div className={cx('cs', preview && 'cs--preview')} style={themeVars(theme) as CSSProperties}>
      <SiteTopBar company={company} sections={sections} active={active} preview={preview} />

      <div className="cs__body">
        <div className="cs__inner">
          <Hero company={company} preview={preview} />

          <div className="cs__sections">
            {has('despre') && (
              <Section id="despre" title="Despre noi">
                <div className="cs-about">
                  <p>{company.publicDescription}</p>
                </div>
              </Section>
            )}

            {has('avantaje') && (
              <Section id="avantaje" title="De ce noi">
                <div className="cs-highlights">
                  {content.highlights.map((highlight, index) => {
                    const Icon = highlightIcon(highlight.iconKey)
                    return (
                      <div key={`${highlight.title}-${index}`} className="cs-highlight">
                        <div className="cs-highlight__top">
                          <span className="cs-highlight__icon">
                            <Icon aria-hidden />
                          </span>
                          <span className="cs-highlight__no">{String(index + 1).padStart(2, '0')}</span>
                        </div>
                        <strong>{highlight.title}</strong>
                        {highlight.text && <p>{highlight.text}</p>}
                      </div>
                    )
                  })}
                </div>
              </Section>
            )}

            <Section id="flota" title={company.cars.length === 0 ? 'Flota' : `Flota (${company.cars.length})`}>
              <FleetCatalogue company={company} preview={preview} />
            </Section>

            {has('program') && (
              <Section id="program" title="Program și zone de predare">
                <div className={cx('cs-schedule', content.schedule.length > 0 && 'cs-schedule--2')}>
                  {content.schedule.length > 0 && (
                    <div className="cs-hours">
                      {content.schedule.map((row, index) => (
                        <div key={`${row.day}-${index}`}>
                          <strong>{row.day}</strong>
                          <span>{row.hours}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {(content.coverageAreas.length > 0 || content.coverageNote) && (
                    <div>
                      {content.coverageAreas.length > 0 && (
                        <div className="cs-areas">
                          {content.coverageAreas.map((area) => (
                            <span key={area}>{area}</span>
                          ))}
                        </div>
                      )}
                      {content.coverageNote && <p className="cs-muted cs-pre">{content.coverageNote}</p>}
                    </div>
                  )}
                </div>
              </Section>
            )}

            {has('intrebari') && (
              <Section id="intrebari" title="Întrebări frecvente">
                <div className="cs-faq">
                  {content.faq.map((entry, index) => (
                    <details key={`${entry.question}-${index}`}>
                      <summary>{entry.question}</summary>
                      <p>{entry.answer}</p>
                    </details>
                  ))}
                </div>
              </Section>
            )}

            {has('locatie') && (
              <Section id="locatie" title="Unde ne găsiți">
                <PickupBlock company={company} accent={theme.accent} preview={preview} />
              </Section>
            )}

            <Section id="contact" title="Contact">
              <div className="cs-contact">
                {hasContact || company.location || company.website ? (
                  <div className="cs-contact__stack">
                    <div className="cs-contact__lines">
                      {company.location && <ContactLine icon={LuMapPin}>{company.location}</ContactLine>}
                      {company.website && (
                        <ContactLine icon={LuGlobe}>
                          <a href={normalizeUrl(company.website)} target="_blank" rel="noopener noreferrer">
                            {company.website}
                          </a>
                        </ContactLine>
                      )}
                    </div>
                    {hasContact && <ContactButtons company={company} />}
                  </div>
                ) : (
                  <p className="cs-muted">
                    Firma nu a făcut publice date de contact. Poți trimite o cerere direct de pe anunțul mașinii care te interesează.
                  </p>
                )}
              </div>
            </Section>
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * Antetul: textul firmei într-un panou, fotografia în celălalt. Fără cover, fotografia e prima
 * mașină din flotă; fără niciuna, panoul de text ocupă tot rândul.
 */
function Hero({ company, preview }: { company: PublicCompany; preview: boolean }) {
  const theme = normalizeTheme(company.theme)
  const firstCar = company.cars.find((car) => car.images.length > 0)
  // Calea vine relativă de la API; fără origine, fundalul s-ar cere de la adresa paginii.
  const photo = uploadUrl(company.coverImageUrl ?? firstCar?.images[0]?.imageUrl)
  const hasPhoto = photo.length > 0
  const photoCaption = company.coverImageUrl ? null : firstCar ? `${firstCar.brand} ${firstCar.model}, ${firstCar.year}` : null
  const Action = preview ? 'span' : 'a'

  return (
    <div className={cx('cs-hero', hasPhoto && 'cs-hero--photo')}>
      <div className="cs-hero__text">
        <div className="cs-hero__brand">
          <OwnerAvatar name={company.legalName} logoUrl={company.logoUrl} size={52} className="cs-hero__avatar" style={avatarStyle(company)} />
          {company.location && (
            <span className="cs-hero__place">
              <i aria-hidden />
              {company.location}
            </span>
          )}
        </div>

        <h1 className="cs-hero__title">
          {company.legalName}
          {/* În titlu, nu lângă el: bifa rămâne lipită de ultimul cuvânt. */}
          {company.isVerified && <MdVerified className="cs-hero__verified" title="Flotă verificată RIDElance" />}
        </h1>

        {company.tagline && <p className="cs-hero__tagline">{company.tagline}</p>}

        <div className="cs-hero__actions">
          <Action href={preview ? undefined : '#sectiune-flota'} className="cs-btn cs-btn--ink">
            Vezi mașinile
            <LuArrowRight aria-hidden />
          </Action>
          <Action href={preview ? undefined : '#sectiune-contact'} className="cs-btn cs-btn--bg">
            Contact
          </Action>
        </div>

        <span aria-hidden className="cs-hero__ring" />
      </div>

      {hasPhoto && (
        <div className="cs-hero__photo" style={{ backgroundImage: `url(${photo})` }}>
          <span
            className="cs-hero__shade"
            style={{ background: `linear-gradient(0deg, ${withAlpha(theme.heroOverlay, Math.max(theme.heroOverlayOpacity, 40) / 100)}, transparent 55%)` }}
          />
          {company.isVerified && <span className="cs-hero__badge">Partener verificat RIDElance</span>}
          {photoCaption && <p className="cs-hero__caption">{photoCaption}</p>}
        </div>
      )}
    </div>
  )
}

/**
 * Bara de sus a mini-site-ului, în locul barei RIDElance: firma în stânga, secțiunile (în bară pe
 * ecran lat, într-o bandă derulabilă pe îngust) și un buton mic înapoi spre RIDElance.
 */
function SiteTopBar({
  company,
  sections,
  active,
  preview,
}: {
  company: PublicCompany
  sections: { id: SectionId; label: string }[]
  active: SectionId | null
  preview: boolean
}) {
  const links = [
    ...sections.map((section) => ({ id: section.id, label: section.label, href: `#sectiune-${section.id}` })),
    ...(company.cars.some(hasCarPin) ? [{ id: 'harta' as const, label: 'Hartă', href: '#harta-flotei' }] : []),
  ]
  const showLinks = links.length > 1
  const Anchor = preview ? 'span' : 'a'

  const renderLinks = () =>
    links.map((link) => (
      <Anchor
        key={link.id}
        href={preview ? undefined : link.href}
        aria-current={active === link.id ? 'location' : undefined}
        className={cx('cs-bar__link', active === link.id && 'is-on')}
      >
        {link.label}
      </Anchor>
    ))

  return (
    // `html` are deja `scroll-behavior: smooth`, deci ancorele derulează lin fără cod.
    <header className="cs-bar">
      <div className="cs-bar__row">
        <Anchor href={preview ? undefined : '#'} aria-label={preview ? undefined : `${company.legalName} — începutul paginii`} className="cs-bar__brand">
          <OwnerAvatar name={company.legalName} logoUrl={company.logoUrl} size={36} style={avatarStyle(company)} />
          <span>{company.legalName}</span>
        </Anchor>

        {showLinks && (
          <nav aria-label="Secțiunile paginii" className="cs-bar__links cs-bar__links--wide">
            {renderLinks()}
          </nav>
        )}

        {preview ? (
          <span className="cs-bar__back" aria-label="Înapoi la RIDElance">
            <LuArrowLeft aria-hidden />
            RIDElance
          </span>
        ) : (
          <RouterLink to="/" className="cs-bar__back" aria-label="Înapoi la RIDElance">
            <LuArrowLeft aria-hidden />
            RIDElance
          </RouterLink>
        )}
      </div>

      {showLinks && (
        <nav aria-label="Secțiunile paginii" className="cs-bar__links cs-bar__links--narrow">
          {renderLinks()}
        </nav>
      )}
    </header>
  )
}

type SortKey = 'recomandate' | 'pret-crescator' | 'pret-descrescator' | 'an'

const SORT_OPTIONS: { id: SortKey; label: string }[] = [
  { id: 'recomandate', label: 'Recomandate' },
  { id: 'pret-crescator', label: 'Preț crescător' },
  { id: 'pret-descrescator', label: 'Preț descrescător' },
  { id: 'an', label: 'An fabricație' },
]

function hasCarPin(car: Car): boolean {
  return car.details?.latitude != null && car.details?.longitude != null
}

/**
 * Catalogul flotei: filtre, carduri și harta cu prețuri alături.
 *
 * Filtrele apar doar când au ce despărți — o flotă numai cu benzină n-are nevoie de un buton
 * „Benzină" care arată exact aceeași listă. Harta apare doar dacă măcar o mașină are pin; o hartă
 * goală centrată pe București ar fi fost o informație inventată.
 */
function FleetCatalogue({ company, preview }: { company: PublicCompany; preview: boolean }) {
  const [engine, setEngine] = useState<string>('toate')
  const [sort, setSort] = useState<SortKey>('recomandate')
  const [activeCarId, setActiveCarId] = useState<string | null>(null)

  const engines = useMemo(
    () => [...new Set(company.cars.map((car) => car.engine).filter(Boolean))],
    [company.cars],
  )

  const cars = useMemo(() => {
    const list = company.cars.filter((car) => engine === 'toate' || car.engine === engine)
    if (sort === 'pret-crescator') return [...list].sort((a, b) => a.pricePerWeek - b.pricePerWeek)
    if (sort === 'pret-descrescator') return [...list].sort((a, b) => b.pricePerWeek - a.pricePerWeek)
    if (sort === 'an') return [...list].sort((a, b) => b.year - a.year)
    return list
  }, [company.cars, engine, sort])

  const mapPoints = useMemo<FleetMapPoint[]>(
    () =>
      cars.filter(hasCarPin).map((car) => ({
        id: car.id,
        slug: car.slug,
        latitude: car.details!.latitude!,
        longitude: car.details!.longitude!,
        title: `${car.brand} ${car.model}, ${car.year}`,
        pricePerWeek: car.pricePerWeek,
        oldPrice: hasActiveDiscount(car) ? car.oldPrice : undefined,
        imageUrl: car.images[0]?.imageUrl,
        specs: [car.location, car.engine, car.transmission].filter(Boolean).slice(0, 3),
        statusLabel: formatCarStatus(car.status),
        available: car.status === 'Available',
      })),
    [cars],
  )

  if (company.cars.length === 0) {
    return (
      <div className="cs-empty">
        <p className="cs-muted">{preview ? 'Aici apar mașinile publicate ale flotei.' : 'Firma nu are anunțuri active acum. Revino mai târziu.'}</p>
      </div>
    )
  }

  // Harta are nevoie de cel puțin o mașină cu pin în flota întreagă, nu în filtrul curent.
  const showMap = company.cars.some(hasCarPin)
  const filterOptions = ['toate', ...engines]

  return (
    <div>
      <div className="cs-fleet__tools">
        {engines.length > 1 ? (
          <div role="group" aria-label="Motorizare" className="cs-fleet__filters">
            {filterOptions.map((option) => (
              <button key={option} type="button" aria-pressed={engine === option} onClick={() => setEngine(option)}>
                {option === 'toate' ? 'Toate mașinile' : option}
              </button>
            ))}
          </div>
        ) : (
          <span />
        )}

        {company.cars.length > 1 && (
          <label className="cs-fleet__sort">
            <span>Sortare</span>
            <select value={sort} onChange={(event) => setSort(event.target.value as SortKey)}>
              {SORT_OPTIONS.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className={cx('cs-fleet', showMap && 'cs-fleet--map')}>
        {cars.length === 0 ? (
          <div className="cs-empty cs-empty--center">
            <strong>Nicio mașină cu acest filtru</strong>
            <button type="button" className="cs-link-btn" onClick={() => setEngine('toate')}>
              Toate mașinile
            </button>
          </div>
        ) : (
          // Cardurile sunt ale platformei și rămân în culorile ei.
          <div className="cs-fleet__cards">
            {cars.map((car) => (
              <div
                key={car.id}
                // Trecerea peste card ridică pinul corespunzător.
                onMouseEnter={() => setActiveCarId(car.id)}
                onMouseLeave={() => setActiveCarId(null)}
              >
                <CarListCard car={car} companySlug={company.slug} />
              </div>
            ))}
          </div>
        )}

        {showMap && (
          <div id="harta-flotei" className="cs-fleet__map">
            <FleetMap points={mapPoints} activeId={activeCarId} onSelect={setActiveCarId} />
          </div>
        )}
      </div>
    </div>
  )
}

function Section({ id, title, children }: { id: SectionId; title: string; children: ReactNode }) {
  return (
    <section id={`sectiune-${id}`} className="cs-section">
      <h2 className="cs-section__title">{title}</h2>
      {children}
    </section>
  )
}

function ContactLine({ icon: Icon, children }: { icon: IconType; children: ReactNode }) {
  return (
    <div className="cs-line">
      <span className="cs-line__icon">
        <Icon aria-hidden />
      </span>
      <div className="cs-line__text">{children}</div>
    </div>
  )
}

function ContactButtons({ company }: { company: PublicCompany }) {
  return (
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
  )
}

/**
 * Adresa firmei, cu harta lângă ea. Harta e ilustrația unei adrese: butonul „Deschide în hărți"
 * stă sub ea. Fără pin rămân adresa și indicația scrise de om.
 */
function PickupBlock({ company, accent, preview }: { company: PublicCompany; accent: string; preview: boolean }) {
  const { pickup } = company
  const pinned = hasPin(pickup)

  return (
    <div className={cx('cs-pickup', pinned && 'cs-pickup--map')}>
      <div className="cs-pickup__info">
        {pickup.address && (
          <p className="cs-pickup__address">
            <LuMapPin aria-hidden />
            {pickup.address}
          </p>
        )}
        {pickup.note && <p className="cs-muted cs-pre">{pickup.note}</p>}
        {pinned && !preview && (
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
          <PlaceMap
            latitude={pickup.latitude!}
            longitude={pickup.longitude!}
            accent={accent}
            height={preview ? 200 : 300}
            // În previzualizare harta stă locului: o hartă care prinde rotița ar bloca derularea.
            interactive={!preview}
          />
        </div>
      )}
    </div>
  )
}

/**
 * Link către aplicația de hărți a dispozitivului.
 *
 * `google.com/maps/search/?api=1&query=` e forma pe care Android o predă aplicației Google Maps,
 * iOS o deschide în Apple Maps prin redirecționare, iar un desktop o arată în browser. Un link
 * `geo:` ar fi fost mai curat, dar nu face nimic pe desktop.
 */
function directionsUrl(latitude: number, longitude: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`
}

/** Un website scris „firma.ro" e tot un website; fără schemă, browserul l-ar lua ca rută internă. */
function normalizeUrl(website: string): string {
  return /^https?:\/\//i.test(website) ? website : `https://${website}`
}

export default CompanySite
