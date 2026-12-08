import type { CSSProperties, ReactNode } from 'react'
import { LuMap } from 'react-icons/lu'

import { Button } from '../dashboard/pfa-ui'
import { showMaps, useCookieConsent } from '../../lib/cookieConsent'
import { MAPBOX_AVAILABLE } from '../../lib/mapbox'

/**
 * Harta Mapbox pornește doar cu acord sau când omul o cere. Până atunci, în locul ei stă un buton,
 * în aceeași cutie, ca pagina să nu sară.
 */
export function MapConsent({ style, children }: { style?: CSSProperties; children: ReactNode }) {
  const { mapsAllowed } = useCookieConsent()
  // Fără token harta oricum nu pornește; componenta ei spune de ce.
  if (mapsAllowed || !MAPBOX_AVAILABLE) return <>{children}</>

  return (
    <div data-testid="map-consent" className="p-map-consent" style={style}>
      <Button variant="secondary" icon={LuMap} onClick={showMaps}>
        Arată harta
      </Button>
    </div>
  )
}
