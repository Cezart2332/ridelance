import { LuLandmark } from 'react-icons/lu'

import { Button } from '../../components/dashboard/pfa-ui'
import '../accounting/ui/accounting.css'

/**
 * Locul estimărilor de taxe cât timp profilul fiscal nu e confirmat (spec §6.2). Înlocuiește
 * complet cardul „Cât să pui deoparte” și secțiunea „Taxe estimate”: fără sume, fără „—”, fără
 * componente, fără texte despre aprobare.
 */
export function FiscalProfileInviteCard({ onStart }: { onStart?: () => void }) {
  return (
    // Bordura albastră rămâne: cardul e o invitație și trebuie să se vadă dintre celelalte.
    <section className="ac-invite" aria-labelledby="fp-invite-title" data-testid="fiscal-profile-invite">
      <span className="ac-invite__icon" aria-hidden>
        <LuLandmark />
      </span>
      <h2 id="fp-invite-title" className="ac-invite__title">
        Activează estimările de taxe
      </h2>
      {onStart && (
        <Button variant="primary" onClick={onStart}>
          Alege situația
        </Button>
      )}
    </section>
  )
}
