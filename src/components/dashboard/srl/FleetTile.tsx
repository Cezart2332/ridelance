import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { LuCar } from 'react-icons/lu'

import { srlCarPath } from '../../../config/srlNavigation'
import { getCarImageUrl, type Car } from '../../../services/cars.service'
import type { Rental } from '../../../services/rentals.service'
import { Badge, formatNumber } from '../pfa-ui'
import { carName, carSpecs, formatDay } from './data/fleet'

/** Fotografia unei mașini, cu iconița în loc când lipsește sau nu se încarcă. */
export function CarPhoto({ car }: { car: Car }) {
  const [failed, setFailed] = useState(false)
  const cover = getCarImageUrl(car.images[0]?.imageUrl)
  return cover && !failed ? <img src={cover} alt="" loading="lazy" onError={() => setFailed(true)} /> : <LuCar aria-hidden />
}

export function AvailabilityBadge({ rental }: { rental: Rental | null }) {
  if (!rental) return <Badge tone="pos">Disponibilă</Badge>
  if (rental.status === 'upcoming' || rental.status === 'draft') return <Badge tone="accent">Rezervată</Badge>
  return <Badge>Închiriată</Badge>
}

export function CarPrice({ car }: { car: Car }) {
  return (
    <span className="p-fcar__price">
      {formatNumber(car.pricePerWeek, 0)} <small>lei / săpt.</small>
    </span>
  )
}

/** Mașina pe scurt, pe Acasă: toată cartela duce în dosarul ei. */
export function FleetTile({ car, rental, listing }: { car: Car; rental: Rental | null; listing?: ReactNode }) {
  return (
    <Link to={srlCarPath(car.id)} className="p-fcar p-fcar--link">
      <span className="p-fcar__media">
        <CarPhoto car={car} />
        {listing}
      </span>
      <span className="p-fcar__body">
        <span className="p-row p-row--between">
          <strong className="p-fcar__name p-ellipsis">{carName(car)}</strong>
          <AvailabilityBadge rental={rental} />
        </span>
        <span className="p-small p-subtle p-ellipsis">{carSpecs(car)}</span>
        <span className="p-fcar__foot">
          <CarPrice car={car} />
          {rental && <span className="p-small p-muted p-nowrap">până pe {formatDay(rental.endAtUtc, false)}</span>}
        </span>
      </span>
    </Link>
  )
}
