import { useEffect, useState } from 'react'

import { api } from '../../../../../lib/axios'
import { userService } from '../../../../../services/user.service'
import { getErrorMessage } from '../../../../../utils/errorHandler'
import { Button, Card, Field, Input, Note, Status } from '../../../pfa-ui'

const MIN_LENGTH = 8
const RESEND_SECONDS = 90

/** Parola nouă cere și parola curentă: o sesiune uitată deschisă nu ajunge ca să preiei contul. */
export function PasswordCard() {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const submit = async () => {
    setError(null)
    setDone(false)
    if (next.length < MIN_LENGTH) return setError(`Parola nouă trebuie să aibă cel puțin ${MIN_LENGTH} caractere.`)
    if (next !== confirm) return setError('Confirmarea nu coincide cu parola nouă.')
    setSaving(true)
    try {
      await api.post('/users/change-password', { currentPassword: current, newPassword: next })
      setCurrent('')
      setNext('')
      setConfirm('')
      setDone(true)
    } catch (cause) {
      setError(getErrorMessage(cause, 'Parola nu a putut fi schimbată.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card title="Parolă">
      <form
        className="p-stack"
        style={{ maxWidth: 560 }}
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <Field label="Parola curentă">
          <Input type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
        </Field>
        <div className="p-fields">
          <Field label="Parola nouă">
            <Input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
          </Field>
          <Field label="Confirmă parola nouă">
            <Input type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </Field>
        </div>
        {error && <Note tone="neg">{error}</Note>}
        {done && <Note tone="pos">Parola a fost schimbată.</Note>}
        <div>
          <Button type="submit" variant="primary" loading={saving} disabled={!current || !next || !confirm}>
            Schimbă parola
          </Button>
        </div>
      </form>
    </Card>
  )
}

/** Telefonul, confirmat prin SMS. Un număr nou anulează pe server confirmarea veche. */
export function PhoneCard() {
  const [phone, setPhone] = useState('')
  const [verified, setVerified] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [sending, setSending] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [codeSent, setCodeSent] = useState(false)
  const [code, setCode] = useState('')
  const [cooldown, setCooldown] = useState(0)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    userService
      .getProfile()
      .then((p) => {
        setPhone(p.phoneNumber ?? '')
        setVerified(p.isPhoneVerified)
        setLoaded(true)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = window.setTimeout(() => setCooldown((s) => s - 1), 1000)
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

  const confirmCode = async () => {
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

  if (!loaded) return null

  return (
    <Card title="Telefon" aside={verified ? <Status tone="pos">Confirmat</Status> : <Status tone="warn">Neconfirmat</Status>}>
      <div className="p-stack">
        <div className="p-fields">
          <Field label="Număr">
            <Input
              type="tel"
              autoComplete="tel"
              placeholder="07XX XXX XXX"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value)
                setCodeSent(false)
              }}
            />
          </Field>
          {codeSent && (
            <Field label="Codul din SMS">
              <Input inputMode="numeric" maxLength={6} className="p-mono" value={code} onChange={(e) => setCode(e.target.value)} />
            </Field>
          )}
        </div>
        {error && <Note tone="neg">{error}</Note>}
        {codeSent && !error && <Note tone="accent">Am trimis codul pe {phone}.</Note>}
        <div className="p-row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <Button variant={codeSent ? 'secondary' : verified ? 'secondary' : 'primary'} loading={sending} disabled={!phone.trim() || cooldown > 0} onClick={() => void send()}>
            {cooldown > 0 ? `Retrimite în ${cooldown}s` : codeSent ? 'Retrimite codul' : verified ? 'Schimbă numărul' : 'Trimite codul'}
          </Button>
          {codeSent && (
            <Button variant="primary" loading={confirming} disabled={code.trim().length < 6} onClick={() => void confirmCode()}>
              Confirmă numărul
            </Button>
          )}
        </div>
      </div>
    </Card>
  )
}
