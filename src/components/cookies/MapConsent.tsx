import type { ReactNode } from 'react'
import { Button, Stack } from '@mui/material'
import { alpha, type SxProps, type Theme } from '@mui/material/styles'
import MapRoundedIcon from '@mui/icons-material/MapRounded'

import { TOKENS } from '../../constants/tokens'
import { showMaps, useCookieConsent } from '../../lib/cookieConsent'
import { MAPBOX_AVAILABLE } from '../../lib/mapbox'

/**
 * Harta Mapbox pornește doar cu acord sau când omul o cere. Până atunci, în locul ei stă un buton,
 * în aceeași cutie, ca pagina să nu sară.
 */
export function MapConsent({ sx, children }: { sx?: SxProps<Theme>; children: ReactNode }) {
  const { mapsAllowed } = useCookieConsent()
  // Fără token harta oricum nu pornește; componenta ei spune de ce.
  if (mapsAllowed || !MAPBOX_AVAILABLE) return <>{children}</>

  return (
    <Stack
      data-testid="map-consent"
      sx={[
        {
          width: '100%',
          minHeight: 200,
          alignItems: 'center',
          justifyContent: 'center',
          bgcolor: alpha(TOKENS.ink, 0.04),
          border: `1px solid ${TOKENS.border}`,
          borderRadius: `${TOKENS.radius.lg}px`,
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <Button
        variant="outlined"
        startIcon={<MapRoundedIcon />}
        onClick={showMaps}
        sx={{ bgcolor: TOKENS.paper, color: TOKENS.ink, borderColor: alpha(TOKENS.ink, 0.35), fontWeight: 700, textTransform: 'none' }}
      >
        Arată harta
      </Button>
    </Stack>
  )
}
