import { Link } from 'react-router-dom'
import { LuArrowRight, LuCar } from 'react-icons/lu'

import { cx } from '../../dashboard/pfa-ui'
import { getCarImageUrl } from '../../../services/cars.service'
import type { FleetMapPoint } from './FleetMap'

/**
 * Cardul care se deschide peste pin, la click pe o mașină: poză, preț și cele trei specificații
 * după care se filtrează oricum, cu drumul spre anunț la un click.
 *
 * Lățime fixă, nu procentuală: un popup ancorat de un punct de pe hartă nu are un părinte a
 * cărui lățime să însemne ceva.
 */

const formatPrice = (value: number) => `${Math.round(value).toLocaleString('ro-RO')} lei`

export function CarMapCard({ point }: { point: FleetMapPoint }) {
  const discounted = point.oldPrice != null && point.oldPrice > point.pricePerWeek

  return (
    <div className="p-mapcard">
      <div className="p-mapcard__media">
        {point.imageUrl ? <img src={getCarImageUrl(point.imageUrl)} alt="" loading="lazy" /> : <LuCar aria-hidden />}
        {/* Verdele apare o singură dată în tot cardul, exact ca pe pin, și înseamnă același lucru. */}
        <span className={cx('p-mapcard__status', point.available && 'is-on')}>{point.statusLabel}</span>
      </div>
      <div className="p-mapcard__body">
        <div className="p-mapcard__title">{point.title}</div>
        {point.specs.length > 0 && (
          <div className="p-mapcard__specs">
            {point.specs.map((spec) => (
              <span key={spec}>{spec}</span>
            ))}
          </div>
        )}
        <div className="p-mapcard__price">
          <strong>{formatPrice(point.pricePerWeek)}</strong>
          <span>/ săptămână</span>
          {discounted && <s>{formatPrice(point.oldPrice!)}</s>}
        </div>
        <Link to={`/masini/${point.slug}`} className="p-mapcard__go">
          Vezi anunțul
          <LuArrowRight aria-hidden />
        </Link>
      </div>
    </div>
  )
}
