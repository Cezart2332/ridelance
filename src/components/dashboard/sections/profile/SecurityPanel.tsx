import { useState } from 'react'
import { LuLock } from 'react-icons/lu'

import { api } from '../../../../lib/axios'
import { getErrorMessage } from '../../../../utils/errorHandler'
import { Button, Card, Field, Input, Note } from '../../pfa-ui'

const MIN_LENGTH = 8

/**
 * Securitatea contului. Schimbarea parolei cere parola curentă chiar dacă ești autentificat —
 * o sesiune lăsată deschisă pe un dispozitiv străin nu trebuie să fie de ajuns ca să preiei contul.
 */
export function SecurityPanel() {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const submit = async () => {
    setError(null)
    setDone(false)
    if (next.length < MIN_LENGTH) {
      setError(`Parola nouă trebuie să aibă cel puțin ${MIN_LENGTH} caractere.`)
      return
    }
    if (next !== confirm) {
      setError('Confirmarea nu coincide cu parola nouă.')
      return
    }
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
    <Card title="Securitate" icon={LuLock}>
      <form
        className="p-stack"
        style={{ gap: 14, maxWidth: 640 }}
        onSubmit={(event) => {
          event.preventDefault()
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
          <Button type="submit" variant="primary" loading={saving} disabled={saving || !current || !next || !confirm}>
            Schimbă parola
          </Button>
        </div>
      </form>
    </Card>
  )
}
