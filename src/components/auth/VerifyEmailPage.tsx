import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { LuCircleCheck } from 'react-icons/lu'

import { authService } from '../../services/auth.service'
import { userService } from '../../services/user.service'
import { getErrorMessage } from '../../utils/errorHandler'
import { AuthFormHeader } from './shell/AuthFormHeader'
import { AuthLayout } from './shell/AuthLayout'
import { CodeInput } from './shell/CodeInput'
import { AuthButton } from './shell/authUi'
import { EMAIL_VERIFICATION, PHONE_VERIFICATION } from './emailVerification'
import { useVerificationPolicy } from './verificationPolicy'
import { loadPendingVerification, resetPendingVerification } from './verificationGate'
import { ROUTES } from '../../constants/routes'

/**
 * Confirmarea contului nou, în doi pași: codul din email, apoi codul din SMS.
 *
 * Telefonul vine al doilea fiindcă SMS-ul cere sesiune (`users/phone/send-code` e autorizat), iar
 * sesiunea există deja — pagina de înregistrare face login înainte să trimită aici.
 *
 * **Niciuna dintre confirmări nu blochează accesul.** Vezi `emailVerification.ts` pentru ce anume nu
 * e impus și ce ar trebui schimbat ca să devină obligatorii.
 */

interface LocationState {
  email?: string
  /** Numărul scris la înregistrare. Lipsește dacă s-a ajuns aici din alt flux. */
  phone?: string
  /** Unde se merge după confirmare. Vine din pagina de înregistrare, care știe tipul de cont. */
  next?: string
}

type Step = 'email' | 'phone'

const emptyCode = (length: number) => Array<string>(length).fill('')

export default function VerifyEmailPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const state = (location.state ?? {}) as LocationState

  const next = state.next ?? '/app'

  // Din înregistrare, adresa și numărul vin în `state`. Din poarta de confirmare (cine a plecat
  // de pe pagină și a revenit în aplicație) vin din profil, împreună cu ce mai lipsește.
  const [email, setEmail] = useState(state.email ?? '')
  const [phone, setPhone] = useState(state.phone ?? '')
  const [step, setStep] = useState<Step>('email')
  const [ready, setReady] = useState(Boolean(state.email))
  const [emailConfirmed, setEmailConfirmed] = useState(false)
  // Ce coduri sunt obligatorii pe mediul acesta (producție: da; site de test: nu).
  const policy = useVerificationPolicy()

  useEffect(() => {
    if (state.email) return
    let active = true
    userService
      .getProfile()
      .then(async (profile) => {
        if (!active) return
        const pending = await loadPendingVerification()
        if (!pending.email && !pending.phone) {
          navigate(next, { replace: true })
          return
        }
        setEmail(profile.email)
        setPhone(profile.phoneNumber ?? '')
        setEmailConfirmed(!pending.email)
        setStep(pending.email ? 'email' : 'phone')
        setReady(true)
      })
      // Fără sesiune n-are ce confirma aici: întâi autentificarea.
      .catch(() => active && navigate(ROUTES.login, { replace: true }))
    return () => {
      active = false
    }
  }, [state.email, next, navigate])

  /** Gata: starea confirmării se recitește, ca poarta din aplicație să nu-l trimită înapoi. */
  const finish = () => {
    resetPendingVerification()
    navigate(next, { replace: true })
  }

  const finishEmail = (confirmed: boolean) => {
    setEmailConfirmed(confirmed)
    if (phone) setStep('phone')
    else finish()
  }

  if (!ready) return <AuthLayout>{null}</AuthLayout>

  return (
    <AuthLayout>
      <StepIndicator step={step} emailConfirmed={emailConfirmed} hasPhone={Boolean(phone)} />
      {step === 'email' ? (
        <EmailStep email={email} required={policy?.emailRequired ?? false} canSkip={policy?.emailRequired === false} onDone={finishEmail} />
      ) : (
        <PhoneStep
          phone={phone}
          required={policy?.phoneRequired ?? false}
          canSkip={policy?.phoneRequired === false}
          onDone={finish}
        />
      )}
    </AuthLayout>
  )
}

function StepIndicator({ step, emailConfirmed, hasPhone }: { step: Step; emailConfirmed: boolean; hasPhone: boolean }) {
  if (!hasPhone) return null

  const items = [
    { key: 'email', label: 'Email', done: step === 'phone' && emailConfirmed },
    { key: 'phone', label: 'Telefon', done: false },
  ]

  return (
    <ol className="a-steps">
      {items.map((item, index) => (
        <li key={item.key} className={item.key === step ? 'a-steps__item is-current' : 'a-steps__item'}>
          {index > 0 && <span className="a-steps__line" aria-hidden />}
          <span className="a-steps__pill">
            {item.done && <LuCircleCheck aria-hidden />}
            {index + 1}. {item.label}
          </span>
        </li>
      ))}
    </ol>
  )
}

function useCooldown() {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    if (seconds <= 0) return
    const timer = setTimeout(() => setSeconds((value) => value - 1), 1000)
    return () => clearTimeout(timer)
  }, [seconds])
  return [seconds, setSeconds] as const
}

/** `required`: un cod greșit oprește pasul. `canSkip`: se poate trece mai departe fără cod. */
interface StepPolicy {
  required: boolean
  canSkip: boolean
}

function EmailStep({ email, required, canSkip, onDone }: StepPolicy & { email: string; onDone: (confirmed: boolean) => void }) {
  const [digits, setDigits] = useState(() => emptyCode(EMAIL_VERIFICATION.codeLength))
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [cooldown, setCooldown] = useCooldown()

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    setNotice(null)
    setIsLoading(true)

    try {
      await authService.verifyEmail(email, digits.join(''))
      onDone(true)
    } catch {
      if (required) {
        setError('Codul introdus nu este corect sau a expirat.')
        setIsLoading(false)
        return
      }
      onDone(false)
    }
  }

  const handleResend = async () => {
    setError(null)
    setNotice(null)
    try {
      await authService.resendVerification(email)
      setNotice('Am trimis un cod nou. Verifică-ți inboxul.')
      setCooldown(EMAIL_VERIFICATION.resendCooldownSeconds)
    } catch {
      setError('Nu am putut trimite codul. Încearcă din nou în câteva momente.')
    }
  }

  return (
    <>
      <AuthFormHeader
        title="Confirmă-ți adresa"
        subtitle={`Am trimis un cod din ${EMAIL_VERIFICATION.codeLength} cifre la ${email}. Introdu-l mai jos.`}
        error={error}
      />

      <form className="a-form" onSubmit={handleSubmit} noValidate>
        <CodeInput digits={digits} onChange={setDigits} disabled={isLoading} autoFocus />

        {notice && (
          <p className="a-status a-mt-sm" role="status">
            {notice}
          </p>
        )}

        <AuthButton type="submit" loading={isLoading} className="a-gap-cta">
          Confirmă adresa
        </AuthButton>
      </form>

      <ResendRow cooldown={cooldown} onResend={() => void handleResend()} />

      {canSkip && <SkipLink onClick={() => onDone(false)} />}
    </>
  )
}

function PhoneStep({ phone, required, canSkip, onDone }: StepPolicy & { phone: string; onDone: () => void }) {
  const [digits, setDigits] = useState(() => emptyCode(PHONE_VERIFICATION.codeLength))
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [cooldown, setCooldown] = useCooldown()
  const sentRef = useRef(false)

  const send = async () => {
    setError(null)
    setNotice(null)
    try {
      await userService.sendPhoneCode(phone)
      setNotice(`Am trimis codul prin SMS la ${phone}.`)
      setCooldown(PHONE_VERIFICATION.resendCooldownSeconds)
    } catch (err) {
      setError(getErrorMessage(err, 'Nu am putut trimite SMS-ul. Încearcă din nou în câteva momente.'))
    }
  }

  // SMS-ul pleacă singur la intrarea în pas. `ref`, nu doar efect: în StrictMode efectul rulează
  // de două ori în dezvoltare, iar fiecare SMS costă.
  useEffect(() => {
    if (sentRef.current) return
    sentRef.current = true
    void send()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    setNotice(null)
    setIsLoading(true)

    try {
      await userService.confirmPhone(digits.join(''))
      onDone()
    } catch {
      if (required) {
        setError('Codul introdus nu este corect sau a expirat.')
        setIsLoading(false)
        return
      }
      onDone()
    }
  }

  return (
    <>
      <AuthFormHeader
        title="Confirmă-ți telefonul"
        subtitle={`Introdu codul din ${PHONE_VERIFICATION.codeLength} cifre primit prin SMS la ${phone}.`}
        error={error}
      />

      <form className="a-form" onSubmit={handleSubmit} noValidate>
        <CodeInput digits={digits} onChange={setDigits} disabled={isLoading} autoFocus labelPrefix="Cifra SMS" />

        {notice && (
          <p className="a-status a-mt-sm" role="status">
            {notice}
          </p>
        )}

        <AuthButton type="submit" loading={isLoading} className="a-gap-cta">
          Confirmă telefonul
        </AuthButton>
      </form>

      <ResendRow cooldown={cooldown} onResend={() => void send()} />

      {canSkip && <SkipLink onClick={onDone} />}
    </>
  )
}

function ResendRow({ cooldown, onResend }: { cooldown: number; onResend: () => void }) {
  return (
    <p className="a-resend">
      Nu ai primit codul?{' '}
      <button type="button" className="a-link" onClick={onResend} disabled={cooldown > 0}>
        {cooldown > 0 ? `Retrimite în ${cooldown}s` : 'Retrimite'}
      </button>
    </p>
  )
}

function SkipLink({ onClick }: { onClick: () => void }) {
  return (
    <div className="a-skip">
      <button type="button" className="a-link a-link--muted" onClick={onClick}>
        Continuă
      </button>
    </div>
  )
}
