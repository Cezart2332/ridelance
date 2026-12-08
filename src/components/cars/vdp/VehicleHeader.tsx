import type { CSSProperties, ReactNode } from 'react'
import { MdOutlineCalendarMonth, MdOutlineHandshake, MdOutlineLocalGasStation, MdOutlineLocationOn, MdOutlineSavings, MdOutlineSettings } from 'react-icons/md'

import type { Car } from '../../../services/cars.service'
import { formatCarOfferType, formatCarStatus, getCarStatusColor, isStayOffer } from '../../../utils/carLabels'
import { formatLei } from '../../../utils/vehiclePricing'
import { StayAsterisk, StayPriceNote } from '../StayPriceNote'
import { CarOwnerBlock } from '../CarOwnerBlock'
import { FavoriteButton } from '../FavoriteButton'

/**
 * Blocul de titlu: H1 display, un rând de metadate separate prin „·" și un rând de pastile.
 * Fără rating: nu avem recenzii, iar un rating inventat e mai rău decât unul lipsă.
 */

/** Sub acest prag nu se afișează nimic: „3 persoane" sună a anunț mort. */
const VIEWS_THRESHOLD = 20

export function VehicleHeader({ car }: { car: Car }) {
  const views = car.stats?.viewsLast7Days ?? 0
  const isAvailable = car.status === 'Available'

  const meta = [
    `${car.year}`,
    car.engine,
    car.transmission,
    car.location,
    views >= VIEWS_THRESHOLD ? `${views} vizualizări în ultimele 7 zile` : null,
  ].filter((item): item is string => Boolean(item))

  return (
    <div className="s-vdp-head">
      <div>
        <div className="s-vdp-head__top">
          <h1 className="s-vdp-head__title">
            {car.brand} {car.model} {car.year}
          </h1>
          <FavoriteButton carId={car.id} carTitle={`${car.brand} ${car.model} ${car.year}`} variant="outlined" />
        </div>
        <p className="s-vdp-head__meta">
          {meta.map((item, index) => (
            <span key={item}>
              {index > 0 && <i aria-hidden>·</i>}
              {item}
            </span>
          ))}
        </p>
      </div>

      {car.owner && <CarOwnerBlock owner={car.owner} size={32} />}

      <div className="s-vdp-head__chips">
        <Chip icon={<MdOutlineCalendarMonth />} label={String(car.year)} />
        <Chip icon={<MdOutlineSettings />} label={car.transmission} />
        <Chip icon={<MdOutlineLocalGasStation />} label={car.engine} />
        <Chip icon={<MdOutlineLocationOn />} label={car.location} />
        {isStayOffer(car.offerType) ? (
          <StayPriceNote>
            <Chip icon={<MdOutlineHandshake />} label={formatCarOfferType(car.offerType)} asterisk />
          </StayPriceNote>
        ) : (
          <Chip icon={<MdOutlineHandshake />} label={formatCarOfferType(car.offerType)} />
        )}
        {car.garantie != null && car.garantie > 0 && <Chip icon={<MdOutlineSavings />} label={`Garanție ${formatLei(car.garantie)} lei`} />}
        {/* Statusul apare doar când spune ceva: „Disponibil” e presupunerea implicită. */}
        {!isAvailable && <Chip label={formatCarStatus(car.status)} tone={getCarStatusColor(car.status)} />}
      </div>
    </div>
  )
}

/** Pastila: border 1px, iconiță într-un cerc la stânga. */
function Chip({ icon, label, tone, asterisk }: { icon?: ReactNode; label: string; tone?: string; asterisk?: boolean }) {
  return (
    <span className={tone ? 's-vdp-chip s-vdp-chip--tone' : 's-vdp-chip'} style={tone ? ({ '--tone': tone } as CSSProperties) : undefined}>
      {icon && <span className="s-vdp-chip__icon">{icon}</span>}
      <span className="s-vdp-chip__label">
        {label}
        {asterisk && <StayAsterisk />}
      </span>
    </span>
  )
}
