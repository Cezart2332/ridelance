import { STRIPE_PUBLIC_KEY } from '../lib/runtimeConfig'
import { useState } from 'react'
import { LuArrowLeft, LuCircleCheck, LuLock } from 'react-icons/lu'
import { loadStripe } from '@stripe/stripe-js'
import { EmbeddedCheckout, EmbeddedCheckoutProvider } from '@stripe/react-stripe-js'
import { motion } from 'motion/react'
import logo from '../assets/logo.svg'
import { stripeService, type CheckoutKind } from '../services/stripe.service'
import { Button, Note } from '../components/dashboard/pfa-ui'
import { DiscountCodeField } from '../components/dashboard/srl/DiscountCodeField'
import { formatLei } from '../shared/money'
import { getErrorMessage } from '../utils/errorHandler'
import { IS_NATIVE_APP } from '../native/platform'
import './checkout.css'
import { completedPath } from './checkoutReturn'

// Initialize Stripe outside component render
const stripePromise = loadStripe(STRIPE_PUBLIC_KEY)

/**
 * Ce promite ecranul de plată, în funcție de ce se cumpără.
 *
 * Lista era una singură pentru orice plată: cine cumpăra „Înființare PFA" — un serviciu plătit o
 * dată, executat de oameni în câteva zile — citea „acces instant în platformă" și „anulezi oricând
 * fără costuri suplimentare". Două promisiuni pe care produsul ăla nu le face.
 *
 * Rândul de reînnoire nu e aici: vine din plan (`stripe_checkout_renewal`), fiindcă diferă între
 * lunar și anual și e deja scris o singură dată în `data/plans.ts`.
 */
const ASSURANCES: Record<CheckoutKind, string[]> = {
  subscription: [
    'Acces imediat în platformă după plată',
    'Factură automată trimisă pe email',
    'Anulezi oricând, din contul tău — fără costuri suplimentare',
  ],
  service: [
    'Plată unică — fără abonament și fără reînnoire',
    'Factură automată trimisă pe email',
    'Urmărești fiecare etapă din contul tău RIDElance',
  ],
  advance: [
    'Avans din primul abonament, nu un cost în plus',
    'Factură automată trimisă pe email',
    'Dosarul pleacă la partenerul contabil imediat după plată',
  ],
}

const isCheckoutKind = (value: string | null): value is CheckoutKind =>
  value === 'subscription' || value === 'service' || value === 'advance'

/** Ce a pus în sessionStorage pagina care a pornit plata; se citește o singură dată, la montare. */
function readCheckoutSession() {
  const kind = sessionStorage.getItem('stripe_checkout_kind')
  return {
    clientSecret: sessionStorage.getItem('stripe_client_secret') || null,
    cancelUrl: sessionStorage.getItem('stripe_cancel_url') || '/app',
    successUrl: sessionStorage.getItem('stripe_success_url') || '/app',
    title: sessionStorage.getItem('stripe_checkout_title') || 'Plată RIDElance',
    price: sessionStorage.getItem('stripe_checkout_price') || '',
    desc: sessionStorage.getItem('stripe_checkout_desc') || '',
    renewal: sessionStorage.getItem('stripe_checkout_renewal') || '',
    // Serviciu, nu abonament: e varianta cu cele mai puține promisiuni, deci cea în care o
    // etichetă lipsă nu poate promite ceva ce nu se livrează.
    kind: isCheckoutKind(kind) ? kind : ('service' as CheckoutKind),
  }
}

export default function CheckoutPage() {
  const [{ clientSecret: openedSecret, cancelUrl, successUrl, title, price, desc, renewal, kind }] = useState(readCheckoutSession)
  const [clientSecret, setClientSecret] = useState(openedSecret)
  const [code, setCode] = useState<string | null>(null)
  const [dueNowBani, setDueNowBani] = useState<number | null>(null)
  const [applying, setApplying] = useState(false)
  const [codeError, setCodeError] = useState<string | null>(null)

  /** Plata se reface cu reducerea; un cod greșit lasă formularul de dinainte pe loc. */
  const applyCode = async (next: string) => {
    if (!clientSecret) return
    setApplying(true)
    setCodeError(null)
    try {
      const discounted = await stripeService.applyCheckoutDiscount(clientSecret, next)
      // Și în sesiune: la o reîncărcare a paginii, plata veche e deja închisă.
      sessionStorage.setItem('stripe_client_secret', discounted.clientSecret)
      setClientSecret(discounted.clientSecret)
      setDueNowBani(discounted.amountTotalBani)
      setCode(next)
    } catch (err) {
      setCodeError(getErrorMessage(err, 'Nu am putut aplica codul de reducere.'))
    } finally {
      setApplying(false)
    }
  }

  const handleCancel = () => {
    // Clear storage on cancel
    sessionStorage.removeItem('stripe_client_secret')
    sessionStorage.removeItem('stripe_checkout_kind')
    sessionStorage.removeItem('stripe_checkout_title')
    sessionStorage.removeItem('stripe_checkout_price')
    sessionStorage.removeItem('stripe_checkout_desc')
    sessionStorage.removeItem('stripe_checkout_renewal')
    window.location.href = cancelUrl
  }

  if (!clientSecret) {
    return (
      <div className="p-root s-checkout-missing" data-theme="light">
        <div className="s-checkout-missing__card">
          <h1>Sesiune lipsă</h1>
          <p>Nu s-a detectat nicio sesiune de plată activă. Te rugăm să reiei procesul de plată din aplicație.</p>
          <Button variant="primary" size="lg" block onClick={() => (window.location.href = '/app')}>
            Mergi la Dashboard
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="p-root s-checkout" data-theme="light">
      <header className="s-checkout__bar">
        <button type="button" className="s-checkout__back" onClick={handleCancel}>
          <LuArrowLeft aria-hidden />
          {IS_NATIVE_APP ? 'Înapoi' : 'Înapoi la site'}
        </button>
        <img src={logo} alt="Ridelance" onClick={() => (window.location.href = '/app')} />
      </header>

      <div className="s-checkout__main">
        <motion.aside
          className="s-checkout__summary"
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
        >
          <div>
            <span className="s-checkout__eyebrow">Sumar Comandă</span>
            <h1 className="s-checkout__title">{title}</h1>
            {price && <p className={renewal ? 's-checkout__price' : 's-checkout__price s-checkout__price--last'}>{price}</p>}
            {dueNowBani !== null && <p className="s-checkout__due">De plată acum: {formatLei(dueNowBani / 100)}</p>}
            {renewal && <p className="s-checkout__renewal">{renewal}</p>}
            {desc && <p className="s-checkout__desc">{desc}</p>}

            {/* Ce promite exact plata asta — vezi ASSURANCES. */}
            <ul className="s-checkout__assure">
              {ASSURANCES[kind].map((line) => (
                <li key={line}>
                  <LuCircleCheck aria-hidden />
                  {line}
                </li>
              ))}
            </ul>
          </div>

          <div className="s-checkout__secure">
            <span>
              <LuLock aria-hidden />
            </span>
            <div>
              <strong>Plată securizată prin Stripe</strong>
              <small>Conexiune criptată SSL de nivel bancar.</small>
            </div>
          </div>
        </motion.aside>

        <motion.div
          className="s-checkout__form"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2, ease: 'easeOut' }}
        >
          <div>
            <DiscountCodeField busy={applying} applied={code} onApply={(next) => void applyCode(next)} />
            {codeError && (
              <div className="s-checkout__codeerror">
                <Note tone="neg">{codeError}</Note>
              </div>
            )}
            {/* Cheia: formularul Stripe nu acceptă alt secret după montare, deci se montează din nou. */}
            <EmbeddedCheckoutProvider
              key={clientSecret}
              stripe={stripePromise}
              options={IS_NATIVE_APP ? { clientSecret, onComplete: () => window.location.assign(completedPath(successUrl, clientSecret)) } : { clientSecret }}
            >
              <EmbeddedCheckout />
            </EmbeddedCheckoutProvider>
          </div>
        </motion.div>
      </div>
    </div>
  )
}
