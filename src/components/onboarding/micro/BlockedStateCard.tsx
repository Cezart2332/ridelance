import { LuExternalLink } from 'react-icons/lu'

import type { EligibilityProfile } from '../../../services/onboarding.service'
import { Button } from '../../dashboard/pfa-ui'
import { OnboardingCard } from './OnboardingCard'

interface BlockedStateCardProps {
  eyebrow: string
  eligibility: EligibilityProfile
  onContactSupport: () => void
  /** Întoarcere la ecranul anterior: condiția se poate schimba, deci nu e o fundătură. */
  onBack: () => void
}

/** Atestatul e singura condiție pe care userul o poate rezolva singur, imediat. */
const ATTESTATION_HINT = 'atestat'

/**
 * Ecranul de blocaj. Nu e o fundătură: spune exact ce condiție nu e îndeplinită, ce se poate face
 * mai departe, și lasă rail-ul întreg — utilizatorul se poate întoarce și poate încărca alt
 * document.
 *
 * Motivele vin de la server (`EligibilityRules.cs`), nu din frontend. Aici nu se decide nimic.
 */
export function BlockedStateCard({ eyebrow, eligibility, onContactSupport, onBack }: BlockedStateCardProps) {
  const missingAttestation = eligibility.reasons.some((r) => r.toLowerCase().includes(ATTESTATION_HINT))

  return (
    <OnboardingCard
      eyebrow={eyebrow}
      icon="shield"
      tone="danger"
      title="Momentan nu îndeplinești condițiile de eligibilitate"
      footer={
        <div className="o-foot">
          <Button variant="ghost" onClick={onBack}>
            Înapoi la pasul anterior
          </Button>
          <Button variant="primary" onClick={onContactSupport}>
            Suport
          </Button>
        </div>
      }
    >
      <div className="o-stack" style={{ gap: 16 }}>
        <ul className="o-reasons" aria-label="Condiții neîndeplinite">
          {eligibility.reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>

        {missingAttestation && (
          <div className="o-inset">
            <p className="o-inset__title">Atestatul se eliberează de Autoritatea Rutieră Română.</p>
            <Button variant="link" size="sm" href="https://www.arr.ro" iconRight={LuExternalLink}>
              Deschide site-ul ARR
            </Button>
          </div>
        )}
      </div>
    </OnboardingCard>
  )
}
