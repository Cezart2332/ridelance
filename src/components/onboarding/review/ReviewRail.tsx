import type { ReactNode } from 'react'

import { SUPPORT_EMAIL } from '../dialogs/SupportEmailDialog'
import { useOnboardingSupport } from '../supportContext'
import { REVIEW_HOURS, type ReviewMode } from './reviewModel'

/**
 * Rail-ul din dreapta cât pasul e la noi: cât durează și când lucrăm. Înlocuiește lista „Ce ai de
 * făcut aici", care pe un pas predat nu mai are ce cere.
 */
export function ReviewRail({ mode, eta }: { mode: ReviewMode; eta: string | null }) {
  const support = useOnboardingSupport()

  return (
    <div className="o-rrail">
      {mode === 'pending' && eta && (
        <Card label="Durata verificării">
          <span className="o-review__eta">{eta}</span>
        </Card>
      )}

      <Card label="Program onboarding">
        <span className="o-review__days">{REVIEW_HOURS.days}</span>
        <span className="o-review__time">{REVIEW_HOURS.time}</span>
        {/* Pe telefon adresa e deja în subsolul paginii, deci aici ar fi apărut a doua oară. */}
        <button type="button" onClick={support.openEmail} className="o-review__mail">
          {SUPPORT_EMAIL}
        </button>
      </Card>
    </div>
  )
}

function Card({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="o-rcard">
      <span className="o-review__label">{label}</span>
      {children}
    </div>
  )
}
