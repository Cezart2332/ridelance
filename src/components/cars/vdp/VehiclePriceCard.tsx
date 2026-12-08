import { useState, type ReactNode } from 'react'
import { LuCheck, LuCopy } from 'react-icons/lu'
import { FaFacebook, FaWhatsapp } from 'react-icons/fa'
import { MdOutlineSavings } from 'react-icons/md'
import { Link } from 'react-router-dom'

import { Button, cx } from '../../dashboard/pfa-ui'
import type { Car } from '../../../services/cars.service'
import { hasActiveDiscount } from '../../../utils/carPricing'
import { approxDailyPrice, formatLei } from '../../../utils/vehiclePricing'

/**
 * Cardul lateral — singurul loc din pagină care cere o decizie. Unitatea e săptămâna; echivalentul
 * zilnic apare cu „≈", mic și gri. Nu există sumă totală sau checkout: pagina generează un lead.
 */

interface VehiclePriceCardProps {
  car: Car
  /** Mașina nu e disponibilă: CTA-ul devine listă de așteptare. */
  waitlist: boolean
  onRequest: () => void
  /** Cardul inline de pe mobil nu are umbră proprie; cel din coloană da. */
  elevated?: boolean
  /** În dashboard: fără butoanele de distribuire și fără linkurile spre site. */
  inDashboard?: boolean
}

export function VehiclePriceCard({ car, waitlist, onRequest, elevated = true, inDashboard = false }: VehiclePriceCardProps) {
  const discounted = hasActiveDiscount(car)
  const url = typeof window === 'undefined' ? '' : window.location.href
  const shareText = `${car.brand} ${car.model} ${car.year} — ${formatLei(car.pricePerWeek)} lei/săptămână`
  const deposit = car.garantie != null && car.garantie > 0

  return (
    <div className={cx('s-vdp-price', elevated && 's-vdp-price--elevated')}>
      <div className="s-vdp-price__amount">
        {discounted && <s>{formatLei(car.oldPrice!)}</s>}
        <strong>{formatLei(car.pricePerWeek)} lei</strong>
      </div>
      <p className="s-vdp-price__unit">pe săptămână · ≈ {formatLei(approxDailyPrice(car.pricePerWeek))} lei / zi</p>

      {deposit && (
        <>
          <hr className="s-vdp-price__rule" />
          <div className="s-vdp-price__row">
            <span>Garanție</span>
            <strong>{formatLei(car.garantie!)} lei</strong>
          </div>
        </>
      )}

      <Button variant="primary" size="lg" block onClick={onRequest} style={{ marginTop: 24 }}>
        {waitlist ? 'Anunță-mă când e liberă' : 'Solicită mașina'}
      </Button>

      {deposit && (
        <>
          <hr className="s-vdp-price__rule" />
          <div className="s-vdp-price__deposit">
            <MdOutlineSavings aria-hidden />
            <div>
              <strong>Garanție restituibilă</strong>
              <span>Se returnează la predarea mașinii.</span>
            </div>
          </div>
        </>
      )}

      {!inDashboard && (
        <>
          <hr className="s-vdp-price__rule" />
          <ShareRow url={url} text={shareText} />
          <div className="s-vdp-price__links">
            <Link to="/masini">Vezi toate mașinile</Link>
            <Link to="/servicii">Cum funcționează RIDElance</Link>
          </div>
        </>
      )}
    </div>
  )
}

/** Trei butoane rotunde: linkul anunțului, atât. */
function ShareRow({ url, text }: { url: string; text: string }) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    await navigator.clipboard.writeText(url).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const open = (href: string) => window.open(href, '_blank', 'noopener,noreferrer')

  return (
    <div className="s-vdp-share">
      <ShareButton label={copied ? 'Link copiat' : 'Copiază linkul'} onClick={copy}>
        {copied ? <LuCheck /> : <LuCopy />}
      </ShareButton>
      <ShareButton label="Trimite pe WhatsApp" onClick={() => open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`)}>
        <FaWhatsapp />
      </ShareButton>
      <ShareButton label="Trimite pe Facebook" onClick={() => open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`)}>
        <FaFacebook />
      </ShareButton>
    </div>
  )
}

function ShareButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label}>
      {children}
    </button>
  )
}
