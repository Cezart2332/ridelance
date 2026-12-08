import { Button, cx } from '../../dashboard/pfa-ui'
import { formatLei } from '../../../utils/vehiclePricing'

/**
 * Bara fixă de jos, pe mobil. Apare abia după ce cardul inline a ieșit din ecran;
 * `safe-area-inset-bottom` ține butonul deasupra barei de navigație de pe iPhone.
 */
interface VehicleMobilePriceBarProps {
  pricePerWeek: number
  waitlist: boolean
  visible: boolean
  onRequest: () => void
}

export function VehicleMobilePriceBar({ pricePerWeek, waitlist, visible, onRequest }: VehicleMobilePriceBarProps) {
  return (
    // Ascunsă înseamnă și inertă: altfel butonul rămâne accesibil cu tastatura de sub ecran.
    <div className={cx('s-vdp-bar', visible && 'is-on')} aria-hidden={!visible}>
      <div>
        <strong>{formatLei(pricePerWeek)} lei</strong>
        <span>pe săptămână</span>
      </div>
      <Button variant="primary" size="lg" onClick={onRequest} tabIndex={visible ? undefined : -1}>
        {waitlist ? 'Anunță-mă' : 'Solicită mașina'}
      </Button>
    </div>
  )
}
