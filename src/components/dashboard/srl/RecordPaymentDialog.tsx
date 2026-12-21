import { useState } from 'react'

import { rentalPaymentsService, type PaymentMethod } from '../../../services/payments.service'
import type { Rental } from '../../../services/rentals.service'
import { getErrorMessage } from '../../../utils/errorHandler'
import { DateField } from '../../common/DateField'
import { Button, Dialog, Field, Input, Note, Segmented, Select, useToast } from '../pfa-ui'
import { DEPOSIT_NOTE, METHOD_LABEL, dayOf, holdsCar, type IncomeKind } from './data/fleet'

/** Metodele serverului, în ordinea în care se folosesc la o flotă. */
const METHODS: PaymentMethod[] = ['BankTransfer', 'Cash', 'Card', 'Other']

interface RecordPaymentDialogProps {
  open: boolean
  rentals: Rental[]
  /** Contractul și suma propuse, când dialogul se deschide dintr-o scadență. */
  rentalId?: string
  amount?: number
  onClose: () => void
  onSaved: () => void
}

/** O plată primită pe un contract. Se înregistrează; banii trec direct între firmă și client. */
export function RecordPaymentDialog(props: RecordPaymentDialogProps) {
  // Se montează la deschidere, ca formularul să pornească mereu de la contractul propus.
  return props.open ? <RecordPaymentForm {...props} /> : null
}

function RecordPaymentForm({ rentals, rentalId, amount, onClose, onSaved }: RecordPaymentDialogProps) {
  const choices = rentals.filter((rental) => holdsCar(rental) || rental.id === rentalId)
  const [picked, setPicked] = useState(rentalId ?? choices[0]?.id ?? '')
  const rental = choices.find((entry) => entry.id === picked)
  const [kind, setKind] = useState<IncomeKind>('rent')
  const [typed, setTyped] = useState<string | null>(null)
  const [method, setMethod] = useState<PaymentMethod>('BankTransfer')
  const [day, setDay] = useState(() => dayOf(new Date()))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const toast = useToast()

  const proposed = !rental ? 0 : kind === 'deposit' ? rental.depositBani / 100 : rental.id === rentalId && amount ? amount : rental.weeklyRentBani / 100
  const value = typed ?? (proposed ? String(proposed) : '')

  const save = async () => {
    const lei = Number(value.replace(',', '.'))
    if (!rental) return setError('Alege contractul.')
    if (!(lei > 0)) return setError('Scrie suma încasată.')
    if (!day) return setError('Alege data.')
    setSaving(true)
    setError(null)
    try {
      await rentalPaymentsService.add(rental.id, {
        amountBani: Math.round(lei * 100),
        // La prânz: fusul nu poate muta plata în altă zi.
        paidOnUtc: new Date(`${day}T12:00:00Z`).toISOString(),
        method,
        notes: kind === 'deposit' ? DEPOSIT_NOTE : null,
      })
      toast('Încasarea a fost înregistrată.', 'success')
      onSaved()
    } catch (err) {
      setError(getErrorMessage(err, 'Nu am putut înregistra încasarea.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Înregistrează încasarea"
      width={480}
      onSubmit={() => void save()}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Renunță</Button>
          <Button variant="primary" type="submit" loading={saving} disabled={!rental}>Înregistrează</Button>
        </>
      }
    >
      {error && <Note tone="neg">{error}</Note>}
      {choices.length === 0 ? (
        <Note tone="neutral">Nu ai niciun contract în curs.</Note>
      ) : (
        <>
          <Field label="Contract">
            <Select
              aria-label="Contract"
              value={picked}
              onValueChange={(next) => {
                setPicked(next)
                setTyped(null)
              }}
              options={choices.map((entry) => ({ value: entry.id, label: `${entry.tenant.name} · ${entry.carLabel}` }))}
            />
          </Field>
          <Segmented<IncomeKind>
            label="Tipul încasării"
            value={kind}
            onChange={(next) => {
              setKind(next)
              setTyped(null)
            }}
            options={[
              { value: 'rent', label: 'Chirie' },
              { value: 'deposit', label: 'Garanție' },
            ]}
          />
          <div className="p-fields">
            <Field label="Sumă (lei)">
              <Input inputMode="decimal" value={value} onChange={(event) => setTyped(event.target.value)} />
            </Field>
            <DateField label="Data" value={day} onChange={setDay} maxDate={dayOf(new Date())} />
            <Field label="Metodă">
              <Select aria-label="Metodă" value={method} onValueChange={(next) => setMethod(next as PaymentMethod)} options={METHODS.map((entry) => ({ value: entry, label: METHOD_LABEL[entry] }))} />
            </Field>
          </div>
        </>
      )}
    </Dialog>
  )
}
