import { useMemo, useState } from 'react'
import { LuArrowRight } from 'react-icons/lu'
import { MdDirectionsCarFilled } from 'react-icons/md'
import { Link } from 'react-router-dom'

import { getCarImageUrl, type Car } from '../../../services/cars.service'
import { formatCarOfferType, formatCarStatus, isCarRentDisabled } from '../../../utils/carLabels'
import { hasActiveDiscount } from '../../../utils/carPricing'
import { formatLei } from '../../../utils/vehiclePricing'
import CarListCard from '../../cars/CarListCard'
import type { FleetMapPoint } from '../../cars/map/FleetMap'
import { FleetMap } from '../../cars/map/LazyMaps'
import { cx } from '../../dashboard/pfa-ui'
import { hasCarPin, type SiteContext } from './shared'

type SortKey = 'recomandate' | 'pret-crescator' | 'pret-descrescator' | 'an'

const SORT_OPTIONS: { id: SortKey; label: string }[] = [
  { id: 'recomandate', label: 'Recomandate' },
  { id: 'pret-crescator', label: 'Preț crescător' },
  { id: 'pret-descrescator', label: 'Preț descrescător' },
  { id: 'an', label: 'An fabricație' },
]

/**
 * Flota firmei. Aranjamentul „Cu hartă” folosește cardurile platformei, cu harta alături; celelalte
 * au un card în culorile și fontul site-ului.
 *
 * Filtrele apar doar când au ce despărți — o flotă numai cu benzină n-are nevoie de un buton
 * „Benzină". Harta apare doar dacă măcar o mașină are pin.
 */
export function SiteFleet({ variant, context }: { variant: string; context: SiteContext }) {
  const { company, preview } = context
  const [engine, setEngine] = useState<string>('toate')
  const [sort, setSort] = useState<SortKey>('recomandate')
  const [activeCarId, setActiveCarId] = useState<string | null>(null)

  const engines = useMemo(() => [...new Set(company.cars.map((car) => car.engine).filter(Boolean))], [company.cars])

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

  const classic = variant === 'harta'
  // Harta are nevoie de cel puțin o mașină cu pin în flota întreagă, nu în filtrul curent.
  const showMap = classic && company.cars.some(hasCarPin)

  return (
    <div>
      {(engines.length > 1 || company.cars.length > 1) && (
        <div className="cs-fleet__tools">
          {engines.length > 1 ? (
            <div role="group" aria-label="Motorizare" className="cs-fleet__filters">
              {['toate', ...engines].map((option) => (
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
                {SORT_OPTIONS.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
              </select>
            </label>
          )}
        </div>
      )}

      {cars.length === 0 ? (
        <div className="cs-empty cs-empty--center">
          <strong>Nicio mașină cu acest filtru</strong>
          <button type="button" className="cs-link-btn" onClick={() => setEngine('toate')}>Toate mașinile</button>
        </div>
      ) : classic ? (
        <div className={cx('cs-fleet', showMap && 'cs-fleet--map')}>
          {/* Cardurile sunt ale platformei și rămân în culorile ei. */}
          <div className="cs-fleet__cards">
            {cars.map((car) => (
              // Trecerea peste card ridică pinul corespunzător.
              <div key={car.id} onMouseEnter={() => setActiveCarId(car.id)} onMouseLeave={() => setActiveCarId(null)}>
                <CarListCard car={car} companySlug={company.slug} />
              </div>
            ))}
          </div>
          {showMap && (
            <div id="harta-flotei" className="cs-fleet__map">
              <FleetMap points={mapPoints} activeId={activeCarId} onSelect={setActiveCarId} />
            </div>
          )}
        </div>
      ) : (
        <div className={`cs-cars cs-cars--${variant}`}>
          {cars.map((car) => <SiteCarCard key={car.id} car={car} companySlug={company.slug} />)}
        </div>
      )}
    </div>
  )
}

/** Mașina în culorile site-ului. Tot cardul e un singur link spre pagina ei. */
function SiteCarCard({ car, companySlug }: { car: Car; companySlug: string }) {
  const [failed, setFailed] = useState(false)
  const cover = car.images[0]
  const title = `${car.brand} ${car.model}`
  const note = isCarRentDisabled(car.status) ? formatCarStatus(car.status) : hasActiveDiscount(car) ? 'Reducere' : formatCarOfferType(car.offerType)
  return (
    <Link to={`/${companySlug}/${car.slug}`} className="cs-car">
      <span className="cs-car__photo">
        {cover && !failed ? (
          <img src={getCarImageUrl(cover.imageUrl)} alt="" loading="lazy" onError={() => setFailed(true)} />
        ) : (
          <MdDirectionsCarFilled aria-hidden />
        )}
        {note && <span className="cs-car__note">{note}</span>}
      </span>
      <span className="cs-car__body">
        <strong>{title}</strong>
        <span className="cs-car__meta">{[car.year, car.engine, car.transmission, car.location].filter(Boolean).join(' · ')}</span>
      </span>
      <span className="cs-car__price">
        {hasActiveDiscount(car) && <s>{formatLei(car.oldPrice!)}</s>}
        <strong>{formatLei(car.pricePerWeek)} lei</strong>
        <span>/ săptămână</span>
      </span>
      <LuArrowRight className="cs-car__go" aria-hidden />
    </Link>
  )
}
