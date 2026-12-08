import { useCallback, useEffect, useState } from 'react'
import { LuPlus, LuTrash2 } from 'react-icons/lu'

import {
  PAYMENT_METHOD_LABELS,
  rentalPaymentsService,
  type PaymentMethod,
  type RentalPayments,
} from '../../../services/payments.service'
import { type Rental } from '../../../services/rentals.service'
import { Button, Dialog, Field, IconButton, Input, Note, Select, Skeleton } from '../pfa-ui'
import { Amount, Panel } from '../ui'
import { DateField } from '../../common/DateField'

/**
 * Plățile unei închirieri: contract, încasat, rămas.
 *
 * Nicăieri „profit" sau „câștig" (spec §10). N-avem sursa completă a cheltuielilor unei flote,
 * deci orice cifră numită așa ar fi o minciună convenabilă. Se afișează doar ce s-a înregistrat.
 */

const formatDate = (iso: string): string => new Date(iso).toLocaleDateString('ro-RO')

const isoDate = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

export function RentalPaymentsPanel({ rental }: { rental: Rental }) {
  const [data, setData] = useState<RentalPayments | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)

  const load = useCallback(() => {
    rentalPaymentsService
      .get(rental.id)
      .then(setData)
      .catch(() => setError('Nu am putut încărca plățile.'))
  }, [rental.id])

  useEffect(load, [load])

  const remove = async (paymentId: string) => {
    if (!window.confirm('Ștergi plata înregistrată?')) return
    try {
      await rentalPaymentsService.remove(paymentId)
      load()
    } catch {
      setError('Nu am putut șterge plata.')
    }
  }

  return (
    <Panel
      title="Plăți"
      action={
        <Button size="sm" variant="ghost" icon={LuPlus} onClick={() => setAdding(true)}>
          Înregistrează plată
        </Button>
      }
    >
      {error && (
        <div style={{ marginBottom: 16 }}>
          <Note tone="neg">{error}</Note>
        </div>
      )}

      {!data && !error && <Skeleton h={120} />}

      {data && (
        <>
          <div className="p-stack" style={{ gap: 6, marginBottom: 16 }}>
            <SummaryLine label="Contract" bani={data.contractValueBani} />
            <SummaryLine label="Plăți înregistrate" bani={data.recordedBani} />
            <div style={{ borderTop: '1px solid var(--line)', paddingTop: 6 }}>
              <SummaryLine label={data.remainingBani < 0 ? 'Încasat în plus' : 'Rămas'} bani={Math.abs(data.remainingBani)} strong />
            </div>
          </div>

          {data.payments.length === 0 ? (
            <p className="p-small p-muted" style={{ margin: 0 }}>
              Nicio plată înregistrată.
            </p>
          ) : (
            <div className="p-paylist">
              {data.payments.map((payment) => (
                <div key={payment.id} className="p-paylist__row">
                  <div style={{ minWidth: 0 }}>
                    <div className="p-small" style={{ fontWeight: 700 }}>
                      {formatDate(payment.paidOnUtc)} · {PAYMENT_METHOD_LABELS[payment.method]}
                    </div>
                    {payment.notes && <div className="p-xs p-muted">{payment.notes}</div>}
                  </div>
                  <div className="p-row" style={{ gap: 8, flexShrink: 0 }}>
                    <Amount value={payment.amountBani / 100} size="row" />
                    <IconButton size="sm" icon={LuTrash2} label="Șterge" onClick={() => void remove(payment.id)} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {adding && (
        <AddPaymentDialog
          rentalId={rental.id}
          suggested={data ? Math.max(data.remainingBani, 0) : 0}
          onClose={() => setAdding(false)}
          onSaved={() => {
            setAdding(false)
            load()
          }}
        />
      )}
    </Panel>
  )
}

function SummaryLine({ label, bani, strong }: { label: string; bani: number; strong?: boolean }) {
  return (
    <div className="p-row p-row--between" style={{ alignItems: 'baseline', gap: 16 }}>
      <span className={strong ? 'p-small' : 'p-small p-muted'} style={{ fontWeight: strong ? 800 : 400 }}>
        {label}
      </span>
      <Amount value={bani / 100} size={strong ? 'card' : 'row'} />
    </div>
  )
}

function AddPaymentDialog({
  rentalId,
  suggested,
  onClose,
  onSaved,
}: {
  rentalId: string
  /** Restul de plată, ca punct de plecare. Cel mai des se încasează exact atât. */
  suggested: number
  onClose: () => void
  onSaved: () => void
}) {
  const [amount, setAmount] = useState(suggested > 0 ? String(suggested / 100) : '')
  const [date, setDate] = useState(() => isoDate(new Date()))
  const [method, setMethod] = useState<PaymentMethod>('BankTransfer')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const save = async () => {
    setSaving(true)
    setError(null)
    try {
      await rentalPaymentsService.add(rentalId, {
        amountBani: Math.round(Number(amount) * 100),
        paidOnUtc: new Date(`${date}T12:00:00Z`).toISOString(),
        method,
        notes: notes.trim() || null,
      })
      onSaved()
    } catch (cause) {
      const detail = (cause as { response?: { data?: { detail?: string } } })?.response?.data?.detail
      setError(detail ?? 'Nu am putut înregistra plata.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      width={440}
      title="Înregistrează plată"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Anulează
          </Button>
          <Button variant="primary" onClick={() => void save()} loading={saving} disabled={saving || Number(amount) <= 0}>
            Înregistrează
          </Button>
        </>
      }
    >
      <div className="p-stack" style={{ gap: 16 }}>
        {error && <Note tone="neg">{error}</Note>}
        <Field label="Sumă (lei)">
          <Input type="number" value={amount} onChange={(event) => setAmount(event.target.value)} autoFocus />
        </Field>
        <DateField label="Data încasării" value={date} onChange={setDate} />
        <Field label="Metodă">
          <Select
            value={method}
            onValueChange={(value) => setMethod(value as PaymentMethod)}
            options={(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((key) => ({ value: key, label: PAYMENT_METHOD_LABELS[key] }))}
            aria-label="Metodă"
          />
        </Field>
        <Field label="Observații">
          <Input value={notes} onChange={(event) => setNotes(event.target.value)} />
        </Field>
      </div>
    </Dialog>
  )
}
