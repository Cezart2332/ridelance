import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'

import { authService } from '../../services/auth.service'
import { getErrorMessage } from '../../utils/errorHandler'
import { ROUTES } from '../../constants/routes'
import { AuthLayout } from './shell/AuthLayout'
import { AuthFormHeader } from './shell/AuthFormHeader'
import { AuthSwitchLink } from './shell/AuthSwitchLink'
import { CodeInput } from './shell/CodeInput'
import { PasswordField } from './shell/PasswordField'
import { AuthButton, AuthInput } from './shell/authUi'
import { validateEmail, validateNewPassword, validatePasswordConfirmation } from './authValidation'

/** Aceleași valori ca `Domain/Users/PasswordReset.cs`. */
const CODE_LENGTH = 6
const RESEND_COOLDOWN_SECONDS = 60

type Step = 'email' | 'reset'

/**
 * Parola uitată, în doi pași: adresa, apoi codul primit pe email împreună cu parola nouă.
 *
 * Primul pas spune același lucru oricare ar fi adresa: un mesaj diferit pentru o adresă fără cont
 * ar fi transformat formularul într-o listă a celor înregistrați.
 */
export default function ForgotPasswordPage() {
  const navigate = useNavigate()
  const [step, setStep] = useState<Step>('email')
  const [email, setEmail] = useState('')
  const [emailTouched, setEmailTouched] = useState(false)
  const [digits, setDigits] = useState(() => Array<string>(CODE_LENGTH).fill(''))
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [touched, setTouched] = useState({ password: false, confirmation: false })
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [cooldown, setCooldown] = useState(0)

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setTimeout(() => setCooldown((value) => value - 1), 1000)
    return () => clearTimeout(timer)
  }, [cooldown])

  const emailError = emailTouched ? validateEmail(email) : null
  const passwordError = touched.password ? validateNewPassword(password) : null
  const confirmationError = touched.confirmation ? validatePasswordConfirmation(password, confirmation) : null

  const sendCode = async () => {
    setError(null)
    setNotice(null)
    setIsLoading(true)
    try {
      await authService.forgotPassword(email.trim())
      setStep('reset')
      setNotice(`Dacă există un cont pentru ${email.trim()}, am trimis acolo un cod din ${CODE_LENGTH} cifre.`)
      setCooldown(RESEND_COOLDOWN_SECONDS)
    } catch (err) {
      setError(getErrorMessage(err, 'Nu am putut trimite codul. Încearcă din nou în câteva momente.'))
    } finally {
      setIsLoading(false)
    }
  }

  const handleEmail = (event: FormEvent) => {
    event.preventDefault()
    setEmailTouched(true)
    if (validateEmail(email)) return
    void sendCode()
  }

  const handleReset = async (event: FormEvent) => {
    event.preventDefault()
    setTouched({ password: true, confirmation: true })
    const code = digits.join('')
    if (code.length !== CODE_LENGTH) {
      setError(`Introdu codul din ${CODE_LENGTH} cifre primit pe email.`)
      return
    }
    if (validateNewPassword(password) || validatePasswordConfirmation(password, confirmation)) return

    setError(null)
    setIsLoading(true)
    try {
      await authService.resetPassword(email.trim(), code, password)
      navigate(ROUTES.login, { replace: true, state: { notice: 'Parola a fost schimbată. Autentifică-te cu parola nouă.' } })
    } catch (err) {
      setError(getErrorMessage(err, 'Nu am putut schimba parola. Verifică codul și încearcă din nou.'))
      setIsLoading(false)
    }
  }

  const header = (
    <AuthFormHeader
      title="Resetare parolă"
      subtitle={<AuthSwitchLink prompt="Ți-ai amintit parola?" linkLabel="Autentifică-te" to={ROUTES.login} />}
      error={error}
    />
  )

  if (step === 'email') {
    return (
      <AuthLayout>
        {header}
        <form className="a-form" onSubmit={handleEmail} noValidate>
          <AuthInput
            autoFocus
            type="email"
            placeholder="Email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            onBlur={() => setEmailTouched(true)}
            disabled={isLoading}
            error={emailError}
            aria-label="Email"
            aria-required
          />
          <AuthButton type="submit" loading={isLoading} className="a-gap-cta">
            Trimite codul
          </AuthButton>
        </form>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout>
      {header}
      <form className="a-form" onSubmit={handleReset} noValidate>
        {notice && (
          <p className="a-status" role="status">
            {notice}
          </p>
        )}

        <CodeInput digits={digits} onChange={setDigits} disabled={isLoading} autoFocus />

        <div className="a-fields a-mt">
          <PasswordField
            label="Parola nouă"
            placeholder="Parola nouă"
            autoComplete="new-password"
            value={password}
            onChange={setPassword}
            onBlur={() => setTouched((current) => ({ ...current, password: true }))}
            disabled={isLoading}
            error={passwordError}
            showStrength
          />
          <PasswordField
            label="Repetă parola"
            placeholder="Repetă parola"
            autoComplete="new-password"
            value={confirmation}
            onChange={setConfirmation}
            onBlur={() => setTouched((current) => ({ ...current, confirmation: true }))}
            disabled={isLoading}
            error={confirmationError}
          />
        </div>

        <AuthButton type="submit" loading={isLoading} className="a-gap-cta">
          Schimbă parola
        </AuthButton>
      </form>

      <div className="a-row a-row--center a-mt">
        <button type="button" className="a-link a-link--sm" disabled={cooldown > 0 || isLoading} onClick={() => void sendCode()}>
          {cooldown > 0 ? `Retrimite codul în ${cooldown}s` : 'Retrimite codul'}
        </button>
        <button
          type="button"
          className="a-link a-link--sm"
          onClick={() => {
            setStep('email')
            setError(null)
            setNotice(null)
          }}
        >
          Altă adresă
        </button>
      </div>
    </AuthLayout>
  )
}
