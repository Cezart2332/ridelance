import { useState } from 'react'
import { LuCheck, LuCopy } from 'react-icons/lu'

import { Button, IconButton, cx } from '../../dashboard/pfa-ui'
import type { EldriveStation } from '../../../data/eldrive'
import { DAY_PRICE, NIGHT_PRICE, NONSTOP_PRICE, googleMapsUrl, wazeUrl } from './stationRates'

/** Cardul de la pinul ales: tariful stației și cum ajungi la ea. */
export function EldriveStationCard({ station }: { station: EldriveStation }) {
  const [copied, setCopied] = useState(false)
  const nonstop = station.tariff === 'nonstop'

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(station.address)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1400)
    } catch {
      // Clipboard blocat (context nesecurizat, permisiune refuzată): adresa e oricum afișată.
    }
  }

  return (
    <div className="p-station">
      <strong className="p-station__name">{station.name}</strong>
      <p className="p-station__address">{station.address}</p>
      <div className={cx('p-station__rates', nonstop && 'p-station__rates--one')}>
        {nonstop ? (
          <Rate label="Non-stop · 24/7" price={NONSTOP_PRICE} tone="nonstop" />
        ) : (
          <>
            <Rate label="Noapte · 22–06" price={NIGHT_PRICE} tone="night" />
            <Rate label="Zi · 06–22" price={DAY_PRICE} />
          </>
        )}
      </div>
      <div className="p-station__actions">
        <Button variant="primary" size="sm" href={googleMapsUrl(station)}>
          Google Maps
        </Button>
        <Button variant="secondary" size="sm" href={wazeUrl(station)}>
          Waze
        </Button>
        <IconButton icon={copied ? LuCheck : LuCopy} size="sm" label="Copiază adresa" onClick={() => void copy()} />
      </div>
    </div>
  )
}

function Rate({ label, price, tone }: { label: string; price: string; tone?: 'night' | 'nonstop' }) {
  return (
    <div className={cx('p-station__rate', tone && `is-${tone}`)}>
      <span>{label}</span>
      <strong>
        {price} <small>lei/kWh</small>
      </strong>
    </div>
  )
}
