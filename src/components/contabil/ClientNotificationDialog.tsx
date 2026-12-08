import { useState } from 'react'
import { isAxiosError } from 'axios'

import { Button, Dialog, Field, Note, Select, Textarea } from '../dashboard/pfa-ui'
import { pfaService, type ClientNotificationDestination } from '../../services/pfa.service'
import {
  formatAccountingDeadline,
  formatAccountingMonth,
  requestedAccountingMonth,
} from '../../utils/accountingPeriod'

const MAX_LENGTH = 1000

const DESTINATIONS: { value: ClientNotificationDestination | ''; label: string }[] = [
  { value: '', label: 'Doar notificarea' },
  { value: 'RecurringDocuments', label: 'Documente lunare' },
  { value: 'Documents', label: 'Documente' },
  { value: 'Taxes', label: 'Taxe' },
  { value: 'FiscalProfile', label: 'Profil fiscal' },
  { value: 'AccountantChat', label: 'Chat cu contabilul' },
]

/** Mesaje gata scrise, pe luna contabilă deschisă acum. */
function templates(): { label: string; text: string; destination: ClientNotificationDestination }[] {
  const target = requestedAccountingMonth()
  const month = formatAccountingMonth(target)
  const deadline = formatAccountingDeadline(target)
  return [
    {
      label: 'Documente lunare',
      text: `Te rog să încarci documentele pentru ${month} până pe ${deadline}, ca să pot închide luna.`,
      destination: 'RecurringDocuments',
    },
    {
      label: 'Document respins',
      text: 'Unul dintre documentele încărcate nu e bun. Te rog să verifici motivul și să încarci din nou documentul.',
      destination: 'Documents',
    },
    {
      label: 'Profil fiscal',
      text: 'Te rog să completezi profilul fiscal, ca să pot calcula corect taxele.',
      destination: 'FiscalProfile',
    },
  ]
}

interface ClientNotificationDialogProps {
  open: boolean
  pfaId: string
  clientName: string
  onClose: () => void
  onSent: (pushSent: number) => void
}

export function ClientNotificationDialog({ open, pfaId, clientName, onClose, onSent }: ClientNotificationDialogProps) {
  const [text, setText] = useState('')
  const [destination, setDestination] = useState<ClientNotificationDestination | ''>('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const reset = () => {
    setText('')
    setDestination('')
    setError(null)
  }

  const handleClose = () => {
    if (sending) return
    reset()
    onClose()
  }

  const handleSend = async () => {
    setSending(true)
    setError(null)
    try {
      const result = await pfaService.sendClientNotification(pfaId, text.trim(), destination || null)
      reset()
      onSent(result.pushSent)
    } catch (err) {
      const detail = isAxiosError(err) ? (err.response?.data as { detail?: string } | undefined)?.detail : undefined
      setError(detail ?? 'Notificarea nu a putut fi trimisă. Încearcă din nou.')
    } finally {
      setSending(false)
    }
  }

  const trimmed = text.trim()

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      width={600}
      title="Trimite notificare"
      footer={
        <>
          <Button onClick={handleClose} disabled={sending}>
            Anulează
          </Button>
          <Button variant="primary" onClick={() => void handleSend()} disabled={sending || trimmed.length === 0} loading={sending}>
            Trimite
          </Button>
        </>
      }
    >
      <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-2)' }}>
        {clientName} o primește în aplicație și pe telefon, dacă are notificările activate.
      </p>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {templates().map((template) => (
          <button
            key={template.label}
            type="button"
            className="p-chip-btn"
            onClick={() => {
              setText(template.text)
              setDestination(template.destination)
            }}
          >
            {template.label}
          </button>
        ))}
      </div>

      <Field label="Mesaj" htmlFor="client-notification-text" hint={`${text.length}/${MAX_LENGTH}`}>
        <Textarea id="client-notification-text" rows={4} value={text} onChange={(e) => setText(e.target.value.slice(0, MAX_LENGTH))} />
      </Field>

      <Field label="Duce clientul la">
        <Select
          value={destination}
          onValueChange={(value) => setDestination(value as ClientNotificationDestination | '')}
          options={DESTINATIONS.map((option) => ({ value: option.value, label: option.label }))}
          aria-label="Duce clientul la"
        />
      </Field>

      {error && <Note tone="neg">{error}</Note>}
    </Dialog>
  )
}
