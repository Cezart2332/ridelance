import { useState } from 'react'
import { LuLandmark } from 'react-icons/lu'

import { PFA_PATHS } from '../../config/pfaNavigation'
import { PFA_PLANS } from '../../data/plans'
import { stripeService, type AddonKey, type SubscriptionResponse } from '../../services/stripe.service'
import { getErrorMessage } from '../../utils/errorHandler'
import { Button, Note, PolicyCheck } from './pfa-ui'

const OPEN_BANKING_LEI = PFA_PLANS.find((plan) => plan.key === 'pfalone')?.addons?.find((addon) => addon.key === 'open-banking')?.monthlyLei

/**
 * PFAlone la finalul lunii gratuite de Open Banking: păstrează opțiunea (plătită) sau o refuză și
 * banca se deconectează. Ecran întreg, înaintea dashboardului.
 */
export function OpenBankingDecision({ subscription, onDeclined }: { subscription: SubscriptionResponse; onDeclined: () => void }) {
  const [policyAccepted, setPolicyAccepted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const keep = async () => {
    setBusy(true)
    setError('')
    const origin = window.location.origin
    // Opțiunea se cumpără ca orice schimbare de abonament: casa de marcat, dacă o avea, rămâne.
    const addons: AddonKey[] = ['open-banking', ...(subscription.hasCashRegisterAddon ? (['cash-register'] as const) : [])]
    try {
      await stripeService.redirectToPlan('pfalone', `${origin}${PFA_PATHS.home}?open_banking=1`, `${origin}${PFA_PATHS.home}`, {
        isPlanChange: true,
        cycle: subscription.billingCycle === 'Annual' ? 'annual' : 'monthly',
        addons,
      })
    } catch (cause) {
      setError(getErrorMessage(cause))
      setBusy(false)
    }
  }

  const decline = async () => {
    setBusy(true)
    setError('')
    try {
      await stripeService.declineOpenBanking()
      onDeclined()
    } catch (cause) {
      setError(getErrorMessage(cause))
      setBusy(false)
    }
  }

  return (
    <div style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: 16 }}>
      <div className="p-card" style={{ width: '100%', maxWidth: 440, padding: 28 }}>
        <div className="p-stack">
          <span className="p-item__icon p-item__icon--accent" style={{ width: 44, height: 44 }}>
            <LuLandmark aria-hidden />
          </span>
          <div>
            <h1 className="p-figure p-figure--md">Păstrezi Open Banking?</h1>
            <p className="p-muted" style={{ marginTop: 6 }}>Luna gratuită s-a încheiat.</p>
          </div>
          <PolicyCheck checked={policyAccepted} onChange={setPolicyAccepted} />
          {error && <Note tone="neg">{error}</Note>}
          <Button variant="primary" size="lg" block disabled={busy || !policyAccepted} onClick={() => void keep()}>
            Păstrez · +{OPEN_BANKING_LEI} lei / lună
          </Button>
          <Button variant="ghost" block disabled={busy} onClick={() => void decline()}>
            Renunț și deconectez banca
          </Button>
        </div>
      </div>
    </div>
  )
}
