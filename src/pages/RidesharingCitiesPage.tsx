import { useMemo, useRef, useState } from 'react'
import { staticPageSeo, usePageSeo } from '../seo/pageSeo'
import { LuSearch } from 'react-icons/lu'

import { cx } from '../components/dashboard/pfa-ui'
import { SitePage } from '../components/site/SitePage'
import { CoverageMap } from '../components/cities/LazyCoverageMap'
import {
  COVERAGE_CHECKED_AT,
  COVERAGE_DISCLAIMER,
  countFor,
  EXTRA_SOURCE,
  PLATFORMS,
  LOCATION_COUNT,
  RIDESHARING_LOCATIONS,
  type Platform,
  type PlatformId,
  type RidesharingLocation,
} from '../data/ridesharingCities'

/**
 * Unde se poate lucra pe ridesharing în România.
 *
 * Pagina răspunde la o singură întrebare, pusă de cineva care se gândește să înceapă: „platformele
 * astea merg și la mine în oraș?". Ordinea de pe ecran e ordinea în care se caută răspunsul —
 * titlul, cifrele, harta, apoi orașele. Harta ocupă toată lățimea fiindcă e prima verificare pe
 * care o face omul: se uită unde stă și vede dacă e punct acolo.
 *
 * Culorile mărcilor apar **doar** în logourile lor. Pe o pagină care compară trei companii,
 * colorarea secțiunilor în culoarea uneia ar fi arătat ca reclama lor, nu ca un material al nostru.
 */

const normalize = (value: string) =>
  value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export function RidesharingCitiesPage() {
  usePageSeo(
    staticPageSeo(
      'Unde poți conduce pe Uber, Bolt și Blue',
      '/orase-ridesharing',
      `${LOCATION_COUNT} de orașe și zone, strânse din comunicările oficiale ale celor trei platforme. Caută-ți orașul înainte să-ți deschizi PFA-ul — de el depinde dacă ai unde lucra.`,
    ),
  )
  const [activePlatform, setActivePlatform] = useState<PlatformId | null>(null)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const mapRef = useRef<HTMLDivElement>(null)

  /**
   * Alegerea unui oraș dintr-un card aduce și harta în cadru.
   *
   * Fără asta, click-ul pe un card muta harta pe ascuns: ea e deasupra, iar cardurile sunt cu
   * câteva ecrane mai jos. Omul apăsa și nu se întâmpla nimic vizibil.
   *
   * Deselectarea nu mișcă nimic — n-are ce arăta.
   */
  const selectFromCard = (name: string | null) => {
    setSelected(name)
    if (!name) return

    mapRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const visible = useMemo(() => {
    const needle = normalize(query.trim())
    return RIDESHARING_LOCATIONS.filter((location) => {
      if (activePlatform && !location.platforms.includes(activePlatform)) return false
      return !needle || normalize(location.name).includes(needle)
    })
  }, [activePlatform, query])

  return (
    <SitePage thin="Unde poți conduce" bold="pe Uber, Bolt și Blue." photo="city">
      <section className="s-cities">
        <div className="s-container">
          <Coverage />

          <div ref={mapRef} className="s-cities__map">
            {/* Harta primește toată lățimea și e cea mai înaltă bucată de pe pagină: la 47 de puncte
                pe o țară, orice tăiere din ea începe să lipească orașele unul de altul. */}
            <CoverageMap
              locations={RIDESHARING_LOCATIONS}
              activePlatform={activePlatform}
              selected={selected}
              onSelect={setSelected}
            />
            <MapLegend />
          </div>

          <div className="s-cities__list">
            <Toolbar
              activePlatform={activePlatform}
              onPlatform={setActivePlatform}
              query={query}
              onQuery={setQuery}
              count={visible.length}
            />

            {visible.length === 0 ? (
              <div className="s-cities__empty">Niciun oraș nu se potrivește cu ce ai căutat.</div>
            ) : (
              <div className="s-cities__grid">
                {visible.map((location) => (
                  <CityCard
                    key={location.name}
                    location={location}
                    activePlatform={activePlatform}
                    selected={selected === location.name}
                    onSelect={() => selectFromCard(selected === location.name ? null : location.name)}
                  />
                ))}
              </div>
            )}
          </div>

          <Sources />
        </div>
      </section>
    </SitePage>
  )
}

/**
 * Cifrele de acoperire.
 *
 * Cifrele stau pe o bandă, despărțite de linii, nu în trei cartonașe. Sunt trei mărimi de același
 * fel, care se citesc una lângă alta — trei cutii le-ar fi făcut să pară trei subiecte diferite.
 */
function Coverage() {
  return (
    <div>
      <p className="s-cities__lede">
        {LOCATION_COUNT} de orașe și zone, strânse din comunicările oficiale ale celor trei
        platforme. Caută-ți orașul înainte să-ți deschizi PFA-ul — de el depinde dacă ai unde lucra.
      </p>

      <div className="s-cities__stats">
        {PLATFORMS.map((platform) => (
          <div key={platform.id}>
            <PlatformLogo platform={platform} height={17} />
            <strong>{countFor(platform.id)}</strong>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Filtrul pe platformă și căutarea. Filtrarea se face cu logourile, nu cu numele scris. */
function Toolbar({
  activePlatform,
  onPlatform,
  query,
  onQuery,
  count,
}: {
  activePlatform: PlatformId | null
  onPlatform: (platform: PlatformId | null) => void
  query: string
  onQuery: (value: string) => void
  count: number
}) {
  return (
    <div>
      <div className="s-cities__toolbar">
        <div className="s-cities__chips" role="group" aria-label="Filtrează după platformă">
          <FilterChip active={activePlatform === null} onClick={() => onPlatform(null)}>
            <b>Toate</b>
          </FilterChip>

          {PLATFORMS.map((platform) => (
            <FilterChip
              key={platform.id}
              active={activePlatform === platform.id}
              onClick={() => onPlatform(activePlatform === platform.id ? null : platform.id)}
              label={platform.name}
            >
              <PlatformLogo platform={platform} height={15} />
            </FilterChip>
          ))}
        </div>

        <div className="s-cities__search">
          <LuSearch aria-hidden />
          <input
            value={query}
            onChange={(event) => onQuery(event.target.value)}
            placeholder="Caută un oraș"
            aria-label="Caută un oraș"
          />
        </div>
      </div>

      <p className="s-cities__meta">
        {count} {count === 1 ? 'rezultat' : 'rezultate'} · verificat {COVERAGE_CHECKED_AT}
      </p>
    </div>
  )
}

function FilterChip({
  active,
  onClick,
  label,
  children,
}: {
  active: boolean
  onClick: () => void
  label?: string
  children: React.ReactNode
}) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} aria-label={label} className={cx('s-cities__chip', active && 'is-on')}>
      {children}
    </button>
  )
}

/**
 * Cardul unui oraș.
 *
 * Cele trei mărci stau sub o linie, la baza cardului, nu amestecate în text: sunt răspunsul la
 * întrebarea pentru care s-a deschis pagina, iar pe aceeași poziție în fiecare card se citesc pe
 * verticală, cu ochiul, fără să fie nevoie să citești numele orașelor.
 *
 * Click-ul duce la punctul de pe hartă. Legătura merge în ambele sensuri — un card apăsat mută
 * harta, un punct apăsat aprinde cardul — altfel cele două ar fi două liste care se ignoră.
 */
function CityCard({
  location,
  activePlatform,
  selected,
  onSelect,
}: {
  location: RidesharingLocation
  activePlatform: PlatformId | null
  selected: boolean
  onSelect: () => void
}) {
  return (
    <button type="button" onClick={onSelect} aria-pressed={selected} className={cx('s-cities__card', selected && 'is-on')}>
      <strong>{location.name}</strong>

      {/* `margin-top: auto` împinge rândul la baza cardului, ca linia să cadă la aceeași înălțime
          în toată grila, indiferent dacă orașul are sau nu o precizare deasupra. */}
      <span className="s-cities__logos">
        {PLATFORMS.map((platform) => {
          const available = location.platforms.includes(platform.id)
          const dimmed = Boolean(activePlatform) && activePlatform !== platform.id
          return (
            <PlatformLogo
              key={platform.id}
              platform={platform}
              height={14}
              // Trei stări, nu două: disponibil, indisponibil, și „nu despre asta întrebi acum".
              opacity={available ? (dimmed ? 0.35 : 1) : 0.14}
              grayscale={!available}
              suffix={available ? undefined : ' — indisponibil'}
            />
          )
        })}
      </span>
    </button>
  )
}

/** Ce înseamnă mărimea punctelor de pe hartă. Fără ea, harta cere ghicit. */
function MapLegend() {
  const entries = [
    { size: 14, label: 'trei platforme' },
    { size: 10, label: 'două platforme' },
    { size: 7, label: 'o platformă' },
  ]

  return (
    <div className="s-cities__legend">
      {entries.map((entry) => (
        <span key={entry.label}>
          <i aria-hidden style={{ width: entry.size, height: entry.size }} />
          {entry.label}
        </span>
      ))}
      <span className="s-cities__hint">· apasă un punct sau un card ca să le legi între ele</span>
    </div>
  )
}

/**
 * Sursele, ca notă de subsol.
 *
 * Trebuie să existe — ele fac lista verificabilă — dar nu sunt motivul pentru care intră cineva pe
 * pagină. Aveau titlu de secțiune, linkuri de 0,84rem și săgeți colorate, adică greutatea unui
 * capitol. Acum sunt un singur rând mic și gri, la subsol: se găsesc când sunt căutate și nu se
 * bagă în seamă când nu.
 *
 * Rămân linkuri adevărate, nu text: o sursă pe care n-o poți deschide nu e o sursă.
 */
function Sources() {
  const sources = [
    ...PLATFORMS.map((platform) => ({ url: platform.sourceUrl, label: platform.name })),
    EXTRA_SOURCE,
  ]

  return (
    <p className="s-cities__sources">
      {COVERAGE_DISCLAIMER} Surse:{' '}
      {sources.map((source, index) => (
        <span key={source.url}>
          {index > 0 && ', '}
          <a href={source.url} target="_blank" rel="noopener noreferrer">
            {source.label}
          </a>
        </span>
      ))}
      .
    </p>
  )
}

/**
 * Logoul unei platforme, la o înălțime dată.
 *
 * Lățimea vine din raportul mărcii, nu din `auto`: logourile au proporții foarte diferite — Uber e
 * de trei ori mai lat decât înalt, Bolt mai puțin de două — iar fără lățime rezervată rândul
 * tresare la încărcarea imaginilor.
 */
function PlatformLogo({
  platform,
  height,
  opacity = 1,
  grayscale = false,
  suffix = '',
}: {
  platform: Platform
  height: number
  opacity?: number
  grayscale?: boolean
  suffix?: string
}) {
  return (
    <img
      src={platform.logo}
      alt={`${platform.name}${suffix}`}
      // Pagina are peste 150 de astfel de logouri, aproape toate sub prima vedere.
      loading="lazy"
      decoding="async"
      width={Math.round(height * platform.aspect)}
      height={height}
      className="s-cities__logo"
      style={{ height, width: height * platform.aspect, opacity, filter: grayscale ? 'grayscale(1)' : undefined }}
    />
  )
}

export default RidesharingCitiesPage
