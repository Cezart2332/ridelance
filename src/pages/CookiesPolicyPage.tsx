import { Button } from '@mui/material'

import { LegalDocumentPage } from '../components/common/LegalDocumentPage'
import { TOKENS } from '../constants/tokens'
import { openCookieSettings } from '../lib/cookieConsent'

export function CookiesPolicyPage() {
  return (
    <LegalDocumentPage
      title="Politica de Cookies RIDElance"
      updatedAt="30.11.2026"
      documentPath="/cookies-policy.txt"
      errorMessage="Nu am putut încărca politica de cookies. Te rugăm să reîncarci pagina."
      action={
        <Button
          variant="outlined"
          onClick={openCookieSettings}
          sx={{ color: TOKENS.ink, borderColor: TOKENS.borderHover, fontWeight: 700, textTransform: 'none' }}
        >
          Setări cookies
        </Button>
      }
    />
  )
}
