import { LegalDocumentPage } from '../components/common/LegalDocumentPage'
import { Button } from '../components/dashboard/pfa-ui'
import { openCookieSettings } from '../lib/cookieConsent'

export function CookiesPolicyPage() {
  return (
    <LegalDocumentPage
      title="Politica de Cookies RIDElance"
      updatedAt="30.11.2026"
      documentPath="/cookies-policy.txt"
      errorMessage="Nu am putut încărca politica de cookies. Te rugăm să reîncarci pagina."
      action={
        <Button variant="secondary" onClick={openCookieSettings}>
          Setări cookies
        </Button>
      }
    />
  )
}
