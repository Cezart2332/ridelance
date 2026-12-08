import { useState, type FormEvent } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { AuthLayout } from './shell/AuthLayout'
import { AuthFormHeader } from './shell/AuthFormHeader'
import { AuthSwitchLink } from './shell/AuthSwitchLink'
import { IS_NATIVE_APP } from '../../native/platform'
import { curtain } from '../../native/launch/curtainStore'
import { NativeLoginButton } from '../../native/launch/NativeLoginButton'
import { PasswordField } from './shell/PasswordField'
import { TrustRow } from './shell/TrustRow'
import { AuthAlert, AuthButton, AuthInput, AuthLink } from './shell/authUi'
import { mapAuthError, validateEmail, validateLoginPassword, type AuthErrorInfo } from './authValidation'
import { authService, isTwoFactorChallenge, type TwoFactorChallenge } from '../../services/auth.service'
import { TwoFactorStep } from './TwoFactorStep'
import { ROUTES } from '../../constants/routes'
import { loginDestination } from './loginDestination'

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [touched, setTouched] = useState({ email: false, password: false })
  const [serverError, setServerError] = useState<AuthErrorInfo | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [challenge, setChallenge] = useState<TwoFactorChallenge | null>(null)

  // Validăm la blur doar câmpurile completate; cele goale se validează la trimitere.
  // După prima validare, mesajul se actualizează pe măsură ce utilizatorul corectează valoarea.
  const emailError = touched.email ? validateEmail(email) : null
  const passwordError = touched.password ? validateLoginPassword(password) : null

  const enter = async (role: string) => {
    // În aplicație, cortina coboară din antet și acoperă ecranul; urcă înapoi peste dashboard.
    if (IS_NATIVE_APP) await curtain.cover()
    navigate(loginDestination(location.state?.returnTo, role), { replace: true })
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    // Butonul din aplicație rămâne apăsabil cât se încarcă (e pastila cu puncte), deci garda e aici.
    if (isLoading) return
    setTouched({ email: true, password: true })
    setServerError(null)

    if (validateEmail(email) || validateLoginPassword(password)) return

    setIsLoading(true)
    try {
      const result = await authService.login(email.trim(), password)
      // Echipa (Admin, Contabil) mai are un pas: codul 2FA sau configurarea lui.
      if (isTwoFactorChallenge(result)) {
        setChallenge(result)
        return
      }
      await enter(result.role)
    } catch (err) {
      setServerError(mapAuthError(err, 'login'))
    } finally {
      setIsLoading(false)
    }
  }

  if (challenge) {
    return (
      <AuthLayout accountForm>
        <TwoFactorStep
          challenge={challenge}
          onDone={(session) => void enter(session.role)}
          onRestart={() => {
            setChallenge(null)
            setPassword('')
          }}
        />
      </AuthLayout>
    )
  }

  return (
    <AuthLayout accountForm>
      <AuthFormHeader
        title="Bine ai revenit"
        subtitle={
          // Contul se creează pe site, odată cu înrolarea — aplicația e doar pentru conturile active.
          IS_NATIVE_APP ? 'Intră în contul tău RIDElance.' : (
            <AuthSwitchLink prompt="Nu ai încă un cont?" linkLabel="Creează cont" to={ROUTES.register} />
          )
        }
        error={serverError?.message}
      />

      {/* Vine de la resetarea parolei: parola s-a schimbat, acum se intră cu ea. */}
      {typeof location.state?.notice === 'string' && !serverError && (
        <AuthAlert severity="success" className="a-gap-alert">
          {location.state.notice}
        </AuthAlert>
      )}

      <form className="a-form" onSubmit={handleSubmit} noValidate>
        <div className="a-fields">
          <AuthInput
            // În aplicație, focusul din prima clipă deschide tastatura peste animația de pornire.
            autoFocus={!IS_NATIVE_APP}
            type="email"
            placeholder="Email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            onBlur={() => setTouched((current) => ({ ...current, email: current.email || Boolean(email.trim()) }))}
            disabled={isLoading}
            error={emailError}
            aria-label="Email"
            aria-required
          />

          <PasswordField
            label="Parolă"
            placeholder="Parola"
            autoComplete="current-password"
            value={password}
            onChange={setPassword}
            onBlur={() => setTouched((current) => ({ ...current, password: current.password || Boolean(password) }))}
            disabled={isLoading}
            error={passwordError}
          />
        </div>

        <div className="a-meta">
          {/*
            Backendul fixează cookie-ul de refresh la 7 zile, deci bifa nu schimbă încă nimic;
            devine reală când `Login.cs` primește un `MaxAge` variabil.
          */}
          <label className="a-check">
            <input type="checkbox" disabled={isLoading} />
            Ține-mă minte
          </label>
          <AuthLink to={ROUTES.forgotPassword} small>
            Ai uitat parola?
          </AuthLink>
        </div>

        {IS_NATIVE_APP ? (
          <NativeLoginButton loading={isLoading} style={{ marginTop: 'var(--auth-action-gap, 24px)' }} />
        ) : (
          <AuthButton type="submit" loading={isLoading} className="a-gap-cta">
            Intră în RIDElance
          </AuthButton>
        )}
      </form>

      <TrustRow />
    </AuthLayout>
  )
}
