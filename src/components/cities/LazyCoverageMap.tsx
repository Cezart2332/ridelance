import { Suspense, lazy, type ComponentProps } from 'react'

import { reloadOnceOnChunkError } from '../../utils/lazyWithRetry'
import { IS_PRERENDER } from '../../seo/prerenderMode'
import type { CoverageMap as CoverageMapType } from './CoverageMap'
import { MapConsent } from '../cookies/MapConsent'
import { Skeleton } from '../dashboard/pfa-ui'
import { MAP_FRAME_STYLE } from './mapFrame'

/**
 * Harta acoperirii, încărcată abia când se randează.
 *
 * Aceeași politică ca la hărțile din anunțuri (`cars/map/LazyMaps.tsx`): `mapbox-gl` are 1,8 MB,
 * iar pagina asta e una publică, pe care intră lume de pe telefon. Legată static, biblioteca ar
 * fi ajuns în bundle-ul comun și ar fi încetinit fiecare pagină a site-ului, nu doar asta.
 */
const CoverageMapLazy = lazy(() =>
  import('./CoverageMap').then((m) => ({ default: m.CoverageMap })).catch(reloadOnceOnChunkError),
)

export function CoverageMap(props: ComponentProps<typeof CoverageMapType>) {
  // În pagina salvată la build rămâne doar locul hărții; harta o desenează aplicația, în browser.
  if (IS_PRERENDER) return <div style={{ ...MAP_FRAME_STYLE, background: 'var(--surface-2)' }} />

  return (
    <MapConsent style={MAP_FRAME_STYLE}>
      {/* Aceeași cutie ca harta, ca pagina să nu tresară când se termină încărcarea. */}
      <Suspense fallback={<Skeleton style={MAP_FRAME_STYLE} h="auto" />}>
        <CoverageMapLazy {...props} />
      </Suspense>
    </MapConsent>
  )
}
