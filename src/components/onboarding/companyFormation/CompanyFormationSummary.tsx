import { useState } from 'react'
import { LuArrowRight, LuCheck } from 'react-icons/lu'

import type { OnboardingState } from '../../../services/onboarding.service'
import { Badge, Button, Check, Note } from '../../dashboard/pfa-ui'
import { PanelCard } from '../PanelCard'

/**
 * Ce se primește pe avans. O singură listă, deliberat: ecranul vine ÎNAINTEA întrebării „ai deja
 * PFA?", deci în momentul ăsta nu se știe pe ce ramură merge omul. Punctele sunt cele valabile
 * pe amândouă — înființarea apare condiționat, ca singurul lucru care chiar diferă.
 */
const INCLUDED = [
  'Înființarea PFA-ului, dacă nu ai deja unul: dosar ONRC, certificate și înregistrarea la ANAF',
  'Autorizația de transport alternativ și copia conformă, cu dosarul pregătit de noi',
  'Deschiderea conturilor de flotă Uber și Bolt pe numele tău',
  'Împuternicirile pentru ANAF, administrate de noi',
]

/**
 * Suma NU stă aici. Vine din `Pricing.RidelanceStart.OnboardingAdvanceBani` (backend), prin
 * starea de onboarding — o schimbare de preț nu are voie să ceară o modificare de cod în UI.
 */
const lei = (bani: number) =>
  (bani / 100).toLocaleString('ro-RO', { minimumFractionDigits: 0, maximumFractionDigits: 2 })

/**
 * RL-03 — ecranul de plată al înființării, luat ÎNAINTEA dosarului: ce se cumpără, cât costă și
 * ce urmează după.
 *
 * Nu mai recapitulează date completate, fiindcă la momentul ăsta nu există niciuna: dosarul se
 * deschide după plată, nu invers.
 */
export function CompanyFormationSummary({
  state,
  onPay,
  paying,
}: {
  state: OnboardingState
  onPay: () => void
  paying: boolean
}) {
  const [acknowledged, setAcknowledged] = useState(false)

  const amount = lei(state.onboardingAdvanceBani)

  return (
    <div className="o-stack" style={{ gap: 24 }}>
      {/*
        Fără titlu propriu: componenta trăiește într-un `OnboardingCard`, care are deja unul, iar
        două titluri unul sub altul se citesc ca două ecrane lipite.
      */}
      {state.paymentStatus === 'FAILED' && <Note tone="warn">Plata anterioară nu a trecut. Poți reîncerca acum.</Note>}

      <PanelCard title="Ce include">
        <ul className="o-included">
          {INCLUDED.map((item) => (
            <li key={item}>
              <LuCheck aria-hidden strokeWidth={2.5} />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </PanelCard>

      <PanelCard title="Avansul abonamentului">
        <p className="o-para">
          Pentru continuarea procedurii este necesară plata în avans a primei luni de abonament <strong>— {amount} lei</strong>.
        </p>
        <p className="o-para">
          Ne ocupăm de documentele necesare, de autorizația de transport și de setarea conturilor pentru desfășurarea
          activității independente.
        </p>

        {/*
          Partea care schimbă natura sumei: nu e un cost în plus, e prima lună de abonament
          plătită mai devreme. Fără rândul ăsta, ecranul cerea 299 de lei pentru „ceva", iar
          reducerea de la final apărea ca o surpriză nelegată de plata asta.
        */}
        <p className="o-para">
          Suma se întoarce integral la finalul înrolării, ca reducere pe primul abonament:{' '}
          <strong>PFA Full — o lună gratuită, PFAlone — două luni gratuite</strong>. Din luna următoare, prețul e cel normal.
        </p>

        <div className="o-amount">
          <p className="o-amount__value">{amount} lei</p>
          {!state.onboardingAdvanceIsRefundable && <Badge tone="warn">Nerambursabilă</Badge>}
        </div>

        {/*
          Bifa nu e formalitate: nerambursabilitatea e singura condiție pe care userul nu o poate
          deduce din nimic altceva de pe ecran, deci trebuie confirmată explicit înainte de plată.
        */}
        <Check checked={acknowledged} onChange={setAcknowledged}>
          Am înțeles că suma de {amount} lei reprezintă plata în avans a abonamentului Start, că nu se returnează în bani și
          că se recuperează integral ca reducere la primul abonament.
        </Check>

        <div className="o-paycta">
          <Button variant="primary" size="lg" block iconRight={LuArrowRight} disabled={paying || !state.canPay || !acknowledged} onClick={onPay}>
            {paying ? 'Se deschide plata...' : `Plătește ${amount} lei`}
          </Button>
        </div>

        {!acknowledged && (
          <p role="status" aria-live="polite" className="o-center-note">
            Bifează confirmarea de mai sus ca să poți plăti.
          </p>
        )}
      </PanelCard>
    </div>
  )
}
