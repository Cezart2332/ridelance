import { useEffect, useState } from 'react'
import { LuCircleCheck, LuSmartphone } from 'react-icons/lu'

import { Badge, Button, Card, Field, Input, Note } from '../../pfa-ui'
import { userService } from '../../../../services/user.service'
import { getErrorMessage } from '../../../../utils/errorHandler'

/**
 * Confirmarea numărului de telefon, prin cod trimis pe SMS.
 *
 * Numărul se poate schimba de aici: cel care confirmă un număr nou îl vrea pe acela. Schimbarea
 * anulează pe server confirmarea veche — o bifă rămasă pe un număr care nu mai e al contului ar
 * spune exact pe dos față de ce garantează.
 */

/** Cât ține butonul de retrimitere blocat. Aceeași pauză ca pe server. */
const RESEND_SECONDS = 90

export function PhoneVerificationPanel() {
  const [phone, setPhone] = useState('')
  const [verified, setVerified] = useState(false)
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [codeSent, setCodeSent] = useState(false)
  const [code, setCode] = useState('')
  const [cooldown, setCooldown] = useState(0)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    userService
      .getProfile()
      .then((profile) => {
        if (cancelled) return
        setPhone(profile.phoneNumber ?? '')
        setVerified(profile.isPhoneVerified)
      })
      .catch(() => {
        // Panoul lipsește dacă profilul nu se încarcă; restul paginii nu are de suferit.
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (cooldown <= 0) return

    const timer = window.setTimeout(() => setCooldown((seconds) => seconds - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [cooldown])

  const send = async () => {
    setSending(true)
    setError(null)
    try {
      await userService.sendPhoneCode(phone)
      setCodeSent(true)
      setCooldown(RESEND_SECONDS)
    } catch (cause) {
      setError(getErrorMessage(cause, 'Nu am putut trimite codul. Încearcă din nou.'))
    } finally {
      setSending(false)
    }
  }

  const confirm = async () => {
    setConfirming(true)
    setError(null)
    try {
      await userService.confirmPhone(code)
      setVerified(true)
      setCodeSent(false)
      setCode('')
    } catch (cause) {
      setError(getErrorMessage(cause, 'Codul nu a putut fi verificat.'))
    } finally {
      setConfirming(false)
    }
  }

  if (loading) return null

  return (
    <Card
      title="Număr de telefon"
      icon={LuSmartphone}
      aside={
        verified ? (
          <Badge tone="pos" icon={LuCircleCheck}>
            Confirmat
          </Badge>
        ) : undefined
      }
    >
      <div className="p-fields" style={{ maxWidth: 640 }}>
        <Field label="Număr de telefon">
          <Input
            type="tel"
            autoComplete="tel"
            value={phone}
            onChange={(event) => {
              setPhone(event.target.value)
              setCodeSent(false)
            }}
            placeholder="07XX XXX XXX"
          />
        </Field>
        {codeSent && (
          <Field label="Codul din SMS">
            <Input value={code} onChange={(event) => setCode(event.target.value)} inputMode="numeric" maxLength={6} />
          </Field>
        )}
      </div>

      {error && (
        <div style={{ marginTop: 16 }}>
          <Note tone="neg">{error}</Note>
        </div>
      )}
      {codeSent && !error && (
        <div style={{ marginTop: 16 }}>
          <Note>Am trimis codul pe {phone}.</Note>
        </div>
      )}

      <div className="p-row p-row--wrap" style={{ gap: 10, marginTop: 16 }}>
        <Button
          variant={codeSent ? 'secondary' : 'primary'}
          onClick={() => void send()}
          loading={sending}
          disabled={sending || !phone.trim() || cooldown > 0}
        >
          {cooldown > 0 ? `Retrimite în ${cooldown}s` : codeSent ? 'Retrimite codul' : 'Trimite codul'}
        </Button>

        {codeSent && (
          <Button variant="primary" onClick={() => void confirm()} loading={confirming} disabled={confirming || code.trim().length < 6}>
            Confirmă numărul
          </Button>
        )}
      </div>
    </Card>
  )
}
