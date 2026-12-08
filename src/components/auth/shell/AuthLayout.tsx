import type { ReactNode } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import { AuthSlider } from './AuthSlider'
import { AuthLink } from './authUi'
import { useMediaQuery } from '../../dashboard/pfa-ui'
import logoWithMotto from '../../../assets/logowithmotto.svg'
import { IS_NATIVE_APP } from '../../../native/platform'
import { NativeAuthLayout } from '../../../native/launch/NativeAuthLayout'

interface AuthLayoutProps {
  children: ReactNode
  /** Rezervă același spațiu pentru login și înregistrare, inclusiv pe mobil. */
  accountForm?: boolean
}

/**
 * Cadrul comun pentru autentificare, cont nou, confirmare și resetarea parolei.
 *
 * Logoul stă deasupra, pe mijloc, ca un titlu. Dedesubt, un card centrat — nu pe toată pagina, cu
 * aer în jur — împărțit în două: slide-urile în stânga, formularul în dreapta. Sub `md` rămâne
 * doar formularul; slide-urile nu se montează deloc, ca imaginile să nu se descarce pe telefon.
 */
export function AuthLayout({ children, accountForm = false }: AuthLayoutProps) {
  const showSlider = useMediaQuery('(min-width: 900px)')

  // Aplicația mobilă are cadrul ei: antetul curbat în care se strânge cortina de la pornire.
  if (IS_NATIVE_APP) return <NativeAuthLayout>{children}</NativeAuthLayout>

  return (
    <div className={accountForm ? 'a-shell a-shell--account' : 'a-shell'}>
      <RouterLink to="/" aria-label="RIDElance — pagina principală" className="a-shell__logo">
        <img src={logoWithMotto} alt="RIDElance — Independent. Dar nu singur." />
      </RouterLink>

      <div className="a-shell__frame">
        <div className="a-card">
          {showSlider && <AuthSlider />}

          <main className="a-main">
            <div className="a-main__inner">{children}</div>
          </main>
        </div>

        {!showSlider && (
          <div className="a-back">
            <AuthLink to="/" muted>
              ← Înapoi la site
            </AuthLink>
          </div>
        )}
      </div>
    </div>
  )
}
