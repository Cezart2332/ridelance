import { loadStripe } from '@stripe/stripe-js'
import { EmbeddedCheckout, EmbeddedCheckoutProvider } from '@stripe/react-stripe-js'
import { useEffect, useState } from 'react'

import { STRIPE_PUBLIC_KEY } from '../../../lib/runtimeConfig'
import { carsService } from '../../../services/cars.service'
import { getErrorMessage } from '../../../utils/errorHandler'
import { Button, Dialog, Note, Spinner } from '../pfa-ui'
import { DiscountCodeField } from './DiscountCodeField'
import { HIDDEN_PLATE_LEI } from './paidExtras'

const stripePromise = loadStripe(STRIPE_PUBLIC_KEY)

/**
 * Plata opțiunii „număr de înmatriculare ascuns” pentru o mașină: o singură dată, în dialog
 * (checkout Stripe integrat). După plată, serverul blurează numărul în pozele mașinii.
 */
export function HiddenPlateCheckoutDialog({
  carId,
  onClose,
  onPaid,
}: {
  /** `null` = închis. */
  carId: string | null
  /** Închis fără plată: mașina rămâne cu numărul la vedere. */
  onClose: () => void
  onPaid: () => void
}) {
  const [secret, setSecret] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [paid, setPaid] = useState(false)
  const [code, setCode] = useState<string | null>(null)
  const [applying, setApplying] = useState(false)

  /** Reface plata cu codul; un cod greșit lasă plata de dinainte pe loc. */
  const applyCode = async (next: string) => {
    if (!carId) return
    setApplying(true)
    setError(null)
    try {
      setSecret(await carsService.createHiddenPlateCheckout(carId, next))
      setCode(next)
    } catch (err) {
      setError(getErrorMessage(err, 'Nu am putut aplica codul de reducere.'))
    } finally {
      setApplying(false)
    }
  }

  useEffect(() => {
    if (!carId) return undefined
    let cancelled = false
    carsService
      .createHiddenPlateCheckout(carId)
      .then((next) => !cancelled && setSecret(next))
      .catch((err) => !cancelled && setError(getErrorMessage(err, 'Nu am putut deschide plata.')))
    return () => {
      cancelled = true
    }
  }, [carId])

  if (!carId) return null
  const close = paid ? onPaid : onClose

  return (
    <Dialog
      open
      onClose={close}
      width={860}
      title={`Număr de înmatriculare ascuns — ${HIDDEN_PLATE_LEI} lei`}
      footer={<Button onClick={close}>{paid ? 'Închide' : 'Renunță'}</Button>}
    >
      <div className="p-stack" style={{ gap: 14 }}>
        {error && <Note tone="neg">{error}</Note>}
        {paid && <Note tone="pos">Plata e confirmată. Numărul se blurează în poze în mai puțin de un minut.</Note>}
        {!error && !paid && !secret && (
          <div className="p-center" style={{ padding: '48px 0' }}>
            <Spinner />
          </div>
        )}
        {!paid && secret && (
          <div style={{ minHeight: 420 }}>
            <DiscountCodeField busy={applying} applied={code} onApply={(next) => void applyCode(next)} />
            <EmbeddedCheckoutProvider key={secret} stripe={stripePromise} options={{ clientSecret: secret, onComplete: () => setPaid(true) }}>
              <EmbeddedCheckout />
            </EmbeddedCheckoutProvider>
          </div>
        )}
      </div>
    </Dialog>
  )
}
