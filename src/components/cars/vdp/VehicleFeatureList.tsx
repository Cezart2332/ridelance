import { useState } from 'react'

import { cx } from '../../dashboard/pfa-ui'
import type { Car } from '../../../services/cars.service'
import { formatCarOfferType } from '../../../utils/carLabels'
import { formatLei } from '../../../utils/vehiclePricing'

/**
 * Dotările, pe două coloane. Lista se taie cu un fade și un buton „Vezi toate", expandat pe loc.
 * Coloana a doua apare doar dacă anunțul are atuuri.
 */

/** De la câte iteme pe coloană începe trunchierea. */
const VISIBLE = 6

interface FeatureColumn {
  label: string
  items: string[]
}

export function VehicleFeatureList({ car }: { car: Car }) {
  const [expanded, setExpanded] = useState(false)

  const columns: FeatureColumn[] = [
    {
      label: 'Vehicul',
      items: [
        `An fabricație ${car.year}`,
        `Cutie ${car.transmission.toLowerCase()}`,
        `Motorizare ${car.engine.toLowerCase()}`,
        `Disponibilă în ${car.location}`,
        formatCarOfferType(car.offerType),
        ...(car.garantie != null && car.garantie > 0 ? [`Garanție ${formatLei(car.garantie)} lei, restituibilă`] : []),
      ],
    },
  ]

  if (car.badges.length > 0) {
    columns.push({ label: 'Atuuri', items: car.badges })
  }

  const total = columns.reduce((sum, column) => sum + column.items.length, 0)
  const long = columns.some((column) => column.items.length > VISIBLE)
  const truncated = !expanded && long

  return (
    <div>
      <div className={cx('s-vdp-feat', columns.length > 1 && 's-vdp-feat--2', truncated && 's-vdp-feat--fade')}>
        {columns.map((column) => (
          <div key={column.label} className="s-vdp-feat__col">
            <strong>{column.label}</strong>
            {(expanded ? column.items : column.items.slice(0, VISIBLE)).map((item) => (
              <span key={item}>{item}</span>
            ))}
          </div>
        ))}
      </div>

      {long && (
        <button type="button" className="s-vdp-pillbtn" onClick={() => setExpanded((value) => !value)}>
          {expanded ? 'Arată mai puțin' : `Vezi toate cele ${total} detalii`}
        </button>
      )}
    </div>
  )
}
