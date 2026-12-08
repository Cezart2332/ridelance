import { STRIPE_PUBLIC_KEY } from '../../../lib/runtimeConfig'
import { loadStripe } from '@stripe/stripe-js'
import { EmbeddedCheckout, EmbeddedCheckoutProvider } from '@stripe/react-stripe-js'
import { useState } from 'react'

import { carsService, type Car, type ListingQuota } from '../../../services/cars.service'
import { getErrorMessage } from '../../../utils/errorHandler'
import { Button, Dialog, Note } from '../pfa-ui'
import { DiscountCodeField } from './DiscountCodeField'
import { EXTRA_LISTING_LEI } from './paidExtras'

const stripePromise = loadStripe(STRIPE_PUBLIC_KEY)

type Step =
  | { kind: 'choose' }
  | { kind: 'pay'; secret: string; code: string | null }
  | { kind: 'done'; message: string }

/**
 * Publicarea unui anunț de flotă.
 *
 * Când s-au folosit toate anunțurile incluse în abonament, mașina se poate publica drept **anunț
 * extra**: 39,90 lei pe lună. Nu se publică nimic automat: firma alege să plătească, iar după
 * plată anunțul intră în piață pe locul lui. Plata se face aici, în dialog (checkout Stripe
 * integrat), ca firma să nu piardă pagina.
 *
 * Numărul de înmatriculare ascuns nu se mai întreabă aici: e în formularul mașinii, unde se urcă
 * și pozele.
 */
export function PublishCarDialog({
  car,
  quota,
  onClose,
  onChanged,
}: {
  car: Car | null
  quota: ListingQuota | null
  onClose: () => void
  /** Anunțul s-a publicat sau s-a plătit ceva: lista se reîncarcă. */
  onChanged: () => void
}) {
  const [step, setStep] = useState<Step>({ kind: 'choose' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!car) return null

  const extraPaid = car.paymentStatus === 'Paid'
  const needsExtra = !extraPaid && quota !== null && quota.remaining === 0

  const close = () => {
    setStep({ kind: 'choose' })
    setError(null)
    onClose()
  }

  const finish = (message: string) => {
    setStep({ kind: 'done', message })
    onChanged()
  }

  const start = async () => {
    setBusy(true)
    setError(null)
    try {
      if (needsExtra) {
        setStep({ kind: 'pay', secret: await carsService.createExtraListingCheckout(car.id), code: null })
      } else {
        await carsService.toggleActive(car.id)
        finish('Anunțul e publicat.')
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Nu am putut publica anunțul.'))
    } finally {
      setBusy(false)
    }
  }

  /** Reface plata cu codul de reducere; un cod greșit lasă plata de dinainte pe loc. */
  const applyCode = async (code: string) => {
    setBusy(true)
    setError(null)
    try {
      setStep({ kind: 'pay', secret: await carsService.createExtraListingCheckout(car.id, code), code })
    } catch (err) {
      setError(getErrorMessage(err, 'Nu am putut aplica codul de reducere.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open
      onClose={close}
      width={step.kind === 'pay' ? 900 : 600}
      title={step.kind === 'pay' ? `Anunț extra — ${EXTRA_LISTING_LEI} lei / lună` : `Publică ${car.brand} ${car.model}`}
      footer={
        step.kind === 'choose' ? (
          <>
            <Button variant="ghost" onClick={close} disabled={busy}>
              Anulează
            </Button>
            <Button variant="primary" onClick={() => void start()} loading={busy} disabled={busy}>
              {needsExtra ? `Plătește anunțul extra (${EXTRA_LISTING_LEI} lei / lună)` : 'Publică anunțul'}
            </Button>
          </>
        ) : (
          <Button variant="secondary" onClick={close}>
            {step.kind === 'done' ? 'Închide' : 'Renunță'}
          </Button>
        )
      }
    >
      {error && (
        <div style={{ marginBottom: 16 }}>
          <Note tone="neg">{error}</Note>
        </div>
      )}

      {step.kind === 'choose' &&
        (needsExtra ? (
          <Note title={`Ai folosit toate cele ${quota?.included} anunțuri incluse în abonament.`}>
            Poți publica mașina asta ca anunț extra, cu {EXTRA_LISTING_LEI} lei pe lună. Îl poți opri oricând din meniul mașinii.
          </Note>
        ) : (
          <p className="p-muted" style={{ margin: 0 }}>
            {extraPaid
              ? 'Mașina are un anunț extra plătit: se publică pe locul ei.'
              : `Anunțul intră într-unul dintre locurile incluse în abonament${quota ? ` (mai ai ${quota.remaining} din ${quota.included})` : ''}.`}
          </p>
        ))}

      {step.kind === 'pay' && (
        <div style={{ minHeight: 420 }}>
          <DiscountCodeField busy={busy} applied={step.code} onApply={(code) => void applyCode(code)} />
          <EmbeddedCheckoutProvider
            key={step.secret}
            stripe={stripePromise}
            options={{
              clientSecret: step.secret,
              onComplete: () => finish('Plata e confirmată. Anunțul extra intră în piață în câteva secunde.'),
            }}
          >
            <EmbeddedCheckout />
          </EmbeddedCheckoutProvider>
        </div>
      )}

      {step.kind === 'done' && <Note tone="pos">{step.message}</Note>}
    </Dialog>
  )
}
