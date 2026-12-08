import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { LuHourglass } from 'react-icons/lu'

import { Button } from '../components/dashboard/pfa-ui'
import { ROUTES } from '../constants/routes'
import { authService } from '../services/auth.service'
import { DeleteAccountDialog } from '../components/common/DeleteAccountDialog'
import type { NativeUnavailableReason } from './platform'
import './native.css'

/**
 * Ce vede în aplicație un cont care n-are încă dashboard.
 *
 * Aplicația nu face onboarding și nu vinde abonamente, deci aici nu există buton spre ele — nici
 * link spre site pentru plată, pe care magazinele de aplicații nu-l acceptă. Omul află de ce nu
 * vede nimic, poate verifica din nou după ce contul se activează, se poate deconecta sau își poate
 * șterge contul — fără dashboard n-ajunge în Profil, iar magazinele cer ștergerea din aplicație.
 * Conturile echipei nu au opțiunea: le închide un admin.
 */
const MESSAGES: Record<NativeUnavailableReason, { title: string; text: string }> = {
  onboarding: {
    title: 'Contul tău e încă în înrolare',
    text: 'Aplicația arată dashboardul PFA după ce înrolarea e finalizată și validată de echipa RIDElance.',
  },
  srl: {
    title: 'Contul firmei nu e încă configurat',
    text: 'Aplicația arată dashboardul SRL după ce configurarea contului firmei e finalizată.',
  },
  abonament: {
    title: 'Contul tău nu este activ',
    text: 'Dashboardul nu este disponibil momentan pentru acest cont. Pentru detalii, scrie-ne la suport.',
  },
  rol: {
    title: 'Aplicația e pentru PFA și SRL',
    text: 'Conturile de administrare și de contabil se folosesc din platforma web RIDElance.',
  },
  eroare: {
    title: 'Nu am putut verifica contul',
    text: 'Verifică conexiunea la internet și încearcă din nou.',
  },
}

export function NativeUnavailablePage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const reason = (params.get('motiv') as NativeUnavailableReason | null) ?? 'onboarding'
  const message = MESSAGES[reason] ?? MESSAGES.onboarding
  const [deleting, setDeleting] = useState(false)

  const logout = async () => {
    await authService.logout()
    navigate(ROUTES.login, { replace: true })
  }

  return (
    <div className="n-unavail">
      <div className="n-unavail__box">
        <span className="n-unavail__icon">
          <LuHourglass aria-hidden />
        </span>
        <h1>{message.title}</h1>
        <p>{message.text}</p>
        <div className="n-unavail__actions">
          <Button variant="primary" size="lg" block onClick={() => navigate('/app', { replace: true })}>
            Verifică din nou
          </Button>
          <Button variant="ghost" block onClick={() => void logout()}>
            Deconectare
          </Button>
          {reason !== 'rol' && (
            <Button variant="ghost" block className="n-unavail__delete" onClick={() => setDeleting(true)}>
              Șterge contul
            </Button>
          )}
        </div>
        <DeleteAccountDialog open={deleting} onClose={() => setDeleting(false)} />
      </div>
    </div>
  )
}
