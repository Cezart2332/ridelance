import { useState, type CSSProperties, type ReactNode } from 'react'
import { MdDirectionsCarFilled, MdPhotoLibrary } from 'react-icons/md'
import { Link, useNavigate } from 'react-router-dom'

import { getCarImageUrl, type Car } from '../../services/cars.service'
import {
  formatCarOfferType,
  formatCarStatus,
  getCarStatusColor,
  isCarRentDisabled,
  isStayOffer,
} from '../../utils/carLabels'
import { hasActiveDiscount } from '../../utils/carPricing'
import { formatLei } from '../../utils/vehiclePricing'
import { CarOwnerBlock } from './CarOwnerBlock'
import { FavoriteButton } from './FavoriteButton'
import { StayAsterisk, StayPriceNote } from './StayPriceNote'

/**
 * Cardul public de mașină — unul singur, folosit în listă, pe landing și în dashboard.
 *
 * Rolul lui s-a schimbat: nu mai deschide formularul, ci duce pe pagina de detaliu. De aceea
 * butonul nu se dezactivează niciodată — și o mașină indisponibilă are o pagină care merită
 * citită, iar acolo CTA-ul devine „Anunță-mă”.
 *
 * Nici click-ul nu se mai numără aici: el duce la o vizualizare, care se contorizează pe VDP.
 *
 * Cardul întreg e clicabil, dar titlul și butonul sunt linkuri reale, ca să funcționeze
 * „deschide în tab nou” și navigarea de la tastatură. Rădăcina rămâne `Box` cu `onClick`,
 * altfel ar ieși ancore imbricate.
 *
 * Chiar e un card: fundal alb, chenar, colțuri, umbră. Până acum poza și textul stăteau direct pe
 * fundalul paginii, iar de când fundalul are tenta albastră din logo nu mai era clar unde se
 * termină un anunț și începe următorul. Albul cardului e și motivul pentru care `paper` a rămas
 * alb curat în tokeni.
 */

interface CarListCardProps {
  car: Car
  /** Dashboardul deschide într-un tab nou, ca sesiunea de lucru să nu se piardă. */
  newTab?: boolean
  /**
   * Slug-ul firmei, pe mini-site-ul ei: linkul devine `/{firma}/{masina}`.
   *
   * Lipsește în rest, unde anunțul se deschide la `/masini/{masina}` — aceeași pagină, dar adresa
   * spune de unde a fost deschisă, iar pe pagina firmei asta e tot ce se răsfoiește.
   */
  companySlug?: string
  /**
   * Adresa detaliului, când nu e pagina publică. În dashboard pe telefon (și în aplicație, unde
   * pagina publică nu există) mașina se deschide în dashboard, nu într-un tab nou.
   */
  to?: string
}

export default function CarListCard({ car, newTab = false, companySlug, to: toOverride }: CarListCardProps) {
  const navigate = useNavigate()

  const to = toOverride ?? (companySlug ? `/${companySlug}/${car.slug}` : `/masini/${car.slug}`)
  const linkProps = newTab ? { target: '_blank' as const, rel: 'noopener' } : {}

  const cover = car.images[0]
  // O poză care nu se încarcă lasă iconița de mașină, nu un dreptunghi gol cu imagine ruptă.
  const [coverFailed, setCoverFailed] = useState(false)
  const photoCount = car.images.length
  const title = `${car.brand} ${car.model}, ${car.year}`
  const discounted = hasActiveDiscount(car)
  const unavailable = isCarRentDisabled(car.status)
  const categories = [...car.uberCategories, ...car.boltCategories].slice(0, 3)

  const open = () => {
    if (newTab) {
      window.open(to, '_blank', 'noopener')
      return
    }
    navigate(to)
  }

  return (
    // Cardul întreg e clicabil; titlul și butonul sunt linkuri reale (tab nou, tastatură).
    <div className="s-car" onClick={open}>
      <div className="s-car__cover">
        {cover && !coverFailed ? (
          // Absolut, nu în grilă: poza umple cutia și se vede mijlocul ei.
          <img src={getCarImageUrl(cover.imageUrl)} alt={title} loading="lazy" onError={() => setCoverFailed(true)} />
        ) : (
          <MdDirectionsCarFilled className="s-car__placeholder" aria-hidden />
        )}

        {isStayOffer(car.offerType) ? (
          <span className="s-car__corner">
            <StayPriceNote>
              <Pill static>
                {formatCarOfferType(car.offerType)}
                <StayAsterisk />
              </Pill>
            </StayPriceNote>
          </span>
        ) : (
          <Pill style={{ top: 8, left: 8 }}>{formatCarOfferType(car.offerType)}</Pill>
        )}

        {/* Colțul din dreapta-sus e al inimii; pastila de reducere/status stă sub ea. */}
        <span className="s-car__fav">
          <FavoriteButton carId={car.id} carTitle={title} />
        </span>

        {discounted ? (
          <Pill style={{ top: 50, right: 8, background: '#ef4444', color: '#fff' }}>Reducere</Pill>
        ) : (
          unavailable && <Pill style={{ top: 50, right: 8, color: getCarStatusColor(car.status) }}>{formatCarStatus(car.status)}</Pill>
        )}

        {photoCount > 1 && (
          <Pill style={{ bottom: 8, right: 8 }}>
            <MdPhotoLibrary aria-hidden />
            {photoCount} poze
          </Pill>
        )}
      </div>

      <div className="s-car__body">
        <Link to={to} {...linkProps} onClick={(event) => event.stopPropagation()} className="s-car__title">
          {title}
        </Link>

        <p className="s-car__meta">{[car.engine, car.transmission, car.location].filter(Boolean).join(' · ')}</p>

        {categories.length > 0 && (
          <div className="s-car__cats">
            {categories.map((category) => (
              <span key={category}>{category}</span>
            ))}
          </div>
        )}

        <div className="s-car__foot">
          <div className="s-car__price">
            {discounted && <s>{formatLei(car.oldPrice!)}</s>}
            <strong>{formatLei(car.pricePerWeek)} lei</strong>
            <span>/ săptămână</span>
          </div>

          {car.owner && (
            <div className="s-car__owner">
              <CarOwnerBlock owner={car.owner} />
            </div>
          )}

          <Link to={to} {...linkProps} onClick={(event) => event.stopPropagation()} className="s-car__cta">
            Vezi detalii
          </Link>
        </div>
      </div>
    </div>
  )
}

/** Pastilă albă peste imagine — fundal opac, nu translucid: pozele sunt imprevizibile. */
function Pill({ children, style, static: inFlow }: { children: ReactNode; style?: CSSProperties; static?: boolean }) {
  return (
    <span className={inFlow ? 's-car__pill s-car__pill--static' : 's-car__pill'} style={style}>
      {children}
    </span>
  )
}
