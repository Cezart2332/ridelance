import { useState } from 'react'

import type { FleetState } from '../../../services/fleetOnboarding.service'
import { userService } from '../../../services/user.service'
import { getErrorMessage } from '../../../utils/errorHandler'
import { Button, Field, Input, Note } from '../../dashboard/pfa-ui'

/**
 * Datele de contact ale administratorului.
 *
 * Emailul se arată, nu se editează și nu se mai confirmă aici: e adresa contului, confirmată la
 * înregistrare, iar o a doua confirmare în onboarding cerea încă un cod pentru ceva deja dovedit.
 * Schimbarea ei trece prin suport, nu printr-un câmp de pe un pas de configurare.
 *
 * Rămâne telefonul, care chiar e nou față de cont — și acela opțional cât timp furnizorul de SMS
 * nu e configurat.
 */
export function FleetContactVerification({ state, refresh }: { state: FleetState; refresh: () => Promise<void> }) {
  const [phoneCode, setPhoneCode] = useState('')
  const [phone, setPhone] = useState(state.phone ?? '')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const run = async (action: () => Promise<void>, message: string) => {
    setBusy(true)
    setError('')
    try {
      await action()
      await refresh()
      setMessage(message)
    } catch (e) {
      setError(getErrorMessage(e, 'Nu am putut verifica datele.'))
    } finally {
      setBusy(false)
    }
  }
  // Când serverul nu cere confirmarea, ecranul trebuie s-o spună: un câmp „de confirmat" care nu
  // blochează nimic arată ca un pas neterminat, iar omul așteaptă un cod care nu vine.
  const optional = !state.contactVerificationRequired

  return (
    <div className="o-stack" style={{ gap: 16 }}>
      {optional && <Note>Confirmarea telefonului e opțională deocamdată — poți continua fără ea.</Note>}

      {/* `disabled` pe lângă `readOnly`: fără el câmpul arată exact ca unul editabil și invită
          la tastat, deși nu primește nimic. */}
      <Field label="Email" htmlFor="fleet-email" hint="Se schimbă prin suport.">
        <Input id="fleet-email" value={state.email} disabled readOnly />
      </Field>

      <Field label="Telefon" htmlFor="fleet-phone" hint={state.phoneVerified ? '✓ Verificat' : undefined}>
        <Input
          id="fleet-phone"
          value={state.phoneVerified ? (state.phone ?? '') : phone}
          onChange={(e) => setPhone(e.target.value)}
          readOnly={state.phoneVerified}
        />
      </Field>
      {!state.phoneVerified && (
        <div className="o-stack" style={{ gap: 8 }}>
          <Button
            disabled={busy || !phone.trim()}
            onClick={() => void run(() => userService.sendPhoneCode(phone), 'Codul a fost trimis prin SMS.')}
          >
            Trimite codul prin SMS
          </Button>
          <Field label="Cod SMS" htmlFor="fleet-sms">
            <Input id="fleet-sms" value={phoneCode} onChange={(e) => setPhoneCode(e.target.value)} autoComplete="one-time-code" />
          </Field>
          <Button disabled={busy || phoneCode.length !== 6} onClick={() => void run(() => userService.confirmPhone(phoneCode), 'Telefon verificat.')}>
            Confirmă telefonul
          </Button>
        </div>
      )}
      {message && (
        <p role="status" className="o-okline">
          {message}
        </p>
      )}
      {error && <Note tone="neg">{error}</Note>}
    </div>
  )
}
