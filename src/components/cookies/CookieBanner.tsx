import { Box, Button, Link, Stack, Typography } from '@mui/material'
import { alpha } from '@mui/material/styles'
import { Link as RouterLink, useLocation } from 'react-router-dom'

import { TOKENS } from '../../constants/tokens'
import { saveCookieChoice, useCookieConsent } from '../../lib/cookieConsent'
import { IS_PRERENDER } from '../../seo/prerenderMode'

/**
 * Zonele de lucru: acolo nu întreabă singur, ca să nu stea peste formulare și plată. Fără alegere
 * rulează doar ce e esențial, iar harta se deschide din butonul ei.
 */
const QUIET_PREFIXES = ['/app', '/admin', '/contabil', '/onboarding', '/onboarding-srl', '/poster', '/checkout', '/banca', '/semneaza', '/demo', '/dev']

const buttonSx = {
  flex: 1,
  py: 1.1,
  borderRadius: `${TOKENS.radius.md}px`,
  fontWeight: 800,
  fontSize: '0.92rem',
  textTransform: 'none',
  whiteSpace: 'nowrap',
  boxShadow: 'none',
} as const

/** Bannerul de cookies. Cele două butoane au aceeași mărime: refuzul e la fel de ușor ca acordul. */
export function CookieBanner() {
  const { open } = useCookieConsent()
  const { pathname } = useLocation()
  const quiet = QUIET_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))

  if (!open || quiet || IS_PRERENDER) return null

  return (
    <Box
      role="region"
      aria-label="Cookies"
      data-testid="cookie-banner"
      sx={{
        position: 'fixed',
        zIndex: (theme) => theme.zIndex.snackbar,
        left: { xs: 12, sm: 20 },
        right: { xs: 12, sm: 'auto' },
        bottom: { xs: 12, sm: 20 },
        width: { sm: 400 },
        p: { xs: 2, sm: 2.5 },
        bgcolor: '#fff',
        color: TOKENS.ink,
        border: `1px solid ${TOKENS.border}`,
        borderRadius: `${TOKENS.radius.xl}px`,
        boxShadow: '0 16px 48px rgba(16,16,29,0.22)',
      }}
    >
      <Typography sx={{ fontWeight: 800, fontSize: '1.02rem' }}>Folosim câteva cookies</Typography>
      <Typography sx={{ mt: 0.75, mb: 2, fontSize: '0.9rem', lineHeight: 1.55, color: alpha(TOKENS.ink, 0.78) }}>
        Unele țin site-ul în funcțiune. Altele, pentru hărți și statistici, pornesc doar dacă ești de acord.{' '}
        <Link component={RouterLink} to="/politica-cookies" sx={{ color: TOKENS.ink, fontWeight: 700 }}>
          Politica de cookies
        </Link>
      </Typography>
      <Stack direction="row" spacing={1}>
        <Button
          variant="outlined"
          onClick={() => saveCookieChoice('essential')}
          sx={{ ...buttonSx, color: TOKENS.ink, borderColor: alpha(TOKENS.ink, 0.45), '&:hover': { borderColor: TOKENS.ink, bgcolor: alpha(TOKENS.ink, 0.04) } }}
        >
          Doar esențiale
        </Button>
        <Button
          variant="contained"
          onClick={() => saveCookieChoice('all')}
          sx={{ ...buttonSx, bgcolor: TOKENS.primary, color: TOKENS.ink, '&:hover': { bgcolor: TOKENS.primaryStrong, boxShadow: 'none' } }}
        >
          Acceptă toate
        </Button>
      </Stack>
    </Box>
  )
}
