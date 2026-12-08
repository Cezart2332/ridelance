import { useEffect, useState, type FormEvent } from 'react'
import QRCode from 'qrcode'

import { authService, type AuthSession, type TwoFactorChallenge } from '../../services/auth.service'
import { getErrorMessage } from '../../utils/errorHandler'
import { AuthFormHeader } from './shell/AuthFormHeader'
import { AuthAlert, AuthButton, AuthInput } from './shell/authUi'

/**
 * O singură cerere de configurare per token: efectul rulează de două ori în dev (StrictMode), iar
 * două cereri simultane ar genera două secrete și s-ar ciocni pe același cont.
 */
const setupRequests = new Map<string, Promise<{ secret: string; qr: string }>>()

function requestSetup(challengeToken: string) {
  let request = setupRequests.get(challengeToken)
  if (!request) {
    request = authService.startTwoFactorSetup(challengeToken).then(async ({ secret, qrText }) => ({
      secret,
      qr: await QRCode.toDataURL(qrText, { margin: 1, width: 200 }),
    }))
    setupRequests.set(challengeToken, request)
  }
  return request
}

function CodeField({ value, onChange, recovery, disabled }: { value: string; onChange: (value: string) => void; recovery: boolean; disabled: boolean }) {
  return (
    <AuthInput
      autoFocus
      value={value}
      onChange={(event) => onChange(recovery ? event.target.value : event.target.value.replace(/\D/g, '').slice(0, 6))}
      placeholder={recovery ? 'xxxxx-xxxxx' : '000000'}
      autoComplete="one-time-code"
      disabled={disabled}
      aria-label="Cod de autentificare"
      inputMode={recovery ? 'text' : 'numeric'}
      inputClassName="a-input--code"
    />
  )
}

/** Login, pasul 2: codul din aplicație (sau un cod de recuperare). */
function VerifyStep({ challenge, onDone, onRestart }: { challenge: TwoFactorChallenge; onDone: (session: AuthSession) => void; onRestart: () => void }) {
  const [code, setCode] = useState('')
  const [recovery, setRecovery] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy || !code.trim()) return
    setBusy(true)
    setError(null)
    try {
      onDone(await authService.verifyTwoFactor(challenge.challengeToken, code))
    } catch (cause) {
      setError(getErrorMessage(cause, 'Codul nu este corect.'))
      setCode('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="a-form" onSubmit={submit} noValidate>
      <AuthFormHeader title="Cod de autentificare" subtitle={recovery ? 'Un cod de recuperare salvat la configurare.' : 'Codul din aplicația de autentificare.'} error={error ?? undefined} />
      <CodeField value={code} onChange={setCode} recovery={recovery} disabled={busy} />
      <AuthButton type="submit" loading={busy} disabled={!code.trim()} className="a-gap-cta">
        Verifică
      </AuthButton>
      <div className="a-row a-row--between a-mt-sm">
        <button
          type="button"
          className="a-link a-link--sm"
          onClick={() => {
            setRecovery((value) => !value)
            setCode('')
          }}
        >
          {recovery ? 'Folosește codul din aplicație' : 'Folosește un cod de recuperare'}
        </button>
        <button type="button" className="a-link a-link--sm a-link--muted" onClick={onRestart}>
          Înapoi
        </button>
      </div>
    </form>
  )
}

/** Configurarea obligatorie: codul QR, primul cod, apoi codurile de recuperare. */
function SetupStep({ challenge, onDone, onRestart }: { challenge: TwoFactorChallenge; onDone: (session: AuthSession) => void; onRestart: () => void }) {
  const [setup, setSetup] = useState<{ secret: string; qr: string } | null>(null)
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<{ session: AuthSession; codes: string[] } | null>(null)

  useEffect(() => {
    let active = true
    requestSetup(challenge.challengeToken)
      .then((value) => {
        if (active) setSetup(value)
      })
      .catch((cause) => {
        if (active) setError(getErrorMessage(cause, 'Configurarea nu a putut porni.'))
      })
    return () => {
      active = false
    }
  }, [challenge.challengeToken])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy || code.length !== 6) return
    setBusy(true)
    setError(null)
    try {
      const result = await authService.confirmTwoFactorSetup(challenge.challengeToken, code)
      setDone({ session: result.session, codes: result.recoveryCodes })
    } catch (cause) {
      setError(getErrorMessage(cause, 'Codul nu este corect.'))
      setCode('')
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    const text = done.codes.join('\n')
    return (
      <div>
        <AuthFormHeader title="Codurile de recuperare" subtitle="Fiecare merge o singură dată, dacă nu ai telefonul. Nu le mai vezi după acest pas." />
        <div className="a-codes a-mono">
          {done.codes.map((item) => (
            <div key={item}>{item}</div>
          ))}
        </div>
        <div className="a-row a-mt-sm">
          <AuthButton variant="text" onClick={() => void navigator.clipboard?.writeText(text)}>
            Copiază
          </AuthButton>
          <a
            className="a-btn a-btn--text"
            href={`data:text/plain;charset=utf-8,${encodeURIComponent(`Coduri de recuperare RIDElance\n\n${text}\n`)}`}
            download="ridelance-coduri-recuperare.txt"
          >
            Descarcă
          </a>
        </div>
        <AuthButton onClick={() => onDone(done.session)} className="a-gap-cta">
          Am salvat codurile
        </AuthButton>
      </div>
    )
  }

  return (
    <form className="a-form" onSubmit={submit} noValidate>
      <AuthFormHeader title="Autentificare în doi pași" subtitle="Scanează codul cu Authy, Google Authenticator sau altă aplicație, apoi scrie codul afișat." error={error ?? undefined} />
      {setup ? (
        <div className="a-qr">
          <img src={setup.qr} alt="Cod QR pentru aplicația de autentificare" />
          <span className="a-qr__hint">Sau introdu cheia manual:</span>
          <span className="a-qr__secret a-mono">{setup.secret.match(/.{1,4}/g)?.join(' ')}</span>
        </div>
      ) : (
        !error && <p className="a-status">Se pregătește codul…</p>
      )}
      {error && !setup ? (
        <AuthButton variant="outline" onClick={onRestart}>
          Înapoi la autentificare
        </AuthButton>
      ) : (
        <>
          <CodeField value={code} onChange={setCode} recovery={false} disabled={busy || !setup} />
          <AuthButton type="submit" loading={busy} disabled={code.length !== 6} className="a-gap-cta">
            Activează
          </AuthButton>
        </>
      )}
      {error && setup && (
        <AuthAlert severity="info" className="a-mt">
          Verifică ora telefonului dacă un cod corect e refuzat.
        </AuthAlert>
      )}
    </form>
  )
}

/** Pasul 2FA al echipei: verificare sau, prima dată, configurare. */
export function TwoFactorStep(props: { challenge: TwoFactorChallenge; onDone: (session: AuthSession) => void; onRestart: () => void }) {
  return props.challenge.twoFactor === 'SETUP' ? <SetupStep {...props} /> : <VerifyStep {...props} />
}
