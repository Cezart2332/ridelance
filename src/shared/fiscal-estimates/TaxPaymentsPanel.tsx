import { useEffect, useState } from 'react'

import { Button, Field, Input, Note, Select } from '../../components/dashboard/pfa-ui'
import '../accounting/ui/accounting.css'

import { ANNUAL_TAX_TYPES, estimatedTaxesService, type TaxPayment } from '../../services/estimatedTaxes.service'
import { getErrorMessage } from '../../utils/errorHandler'
import { formatLei } from './texts'
import { DateField } from '../../components/common/DateField'

const TYPE_LABEL: Record<(typeof ANNUAL_TAX_TYPES)[number], string> = {
  Cas: 'CAS (pensie)',
  Cass: 'CASS (sănătate)',
  ImpozitVenit: 'Impozit pe venit',
}

/**
 * Plățile CAS/CASS/impozit deja făcute pentru anul fiscal, înregistrate de contabilă sau admin ca
 * declarații „Plătită”. Se scad din „Cât să pui deoparte”.
 */
export function TaxPaymentsPanel({ pfaId, taxYear, onChanged }: { pfaId: string; taxYear: number; onChanged: () => void }) {
  const [items, setItems] = useState<TaxPayment[] | null>(null)
  const [reloadToken, setReloadToken] = useState(0)
  const [type, setType] = useState<(typeof ANNUAL_TAX_TYPES)[number]>('Cass')
  const [amount, setAmount] = useState('')
  const [paidOn, setPaidOn] = useState(() => new Date().toISOString().slice(0, 10))
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    estimatedTaxesService
      .payments(pfaId, taxYear)
      .then((loaded) => !cancelled && setItems(loaded))
      .catch(() => !cancelled && setItems([]))
    return () => {
      cancelled = true
    }
  }, [pfaId, taxYear, reloadToken])

  const add = async () => {
    const value = Number(amount)
    if (!Number.isFinite(value) || value <= 0 || !paidOn) {
      setError('Completează suma și data plății.')
      return
    }
    setBusy(true)
    try {
      await estimatedTaxesService.addPayment(pfaId, taxYear, type, value, paidOn)
      setAmount('')
      setError(null)
      setReloadToken((t) => t + 1)
      onChanged()
    } catch (err) {
      setError(getErrorMessage(err, 'Nu am putut înregistra plata.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="ac-stack ac-stack--sm" style={{ marginTop: 16 }}>
      <h4 className="ac-subtitle">Plăți înregistrate pentru {taxYear}</h4>
      {items?.length === 0 && <p className="ac-text ac-muted">Nicio plată CAS/CASS/impozit înregistrată.</p>}
      {items && items.length > 0 && (
        <ul className="ac-plainlist">
          {items.map((item) => (
            <li key={item.id}>
              {item.typeLabel} · {formatLei(item.amountDue)} · {new Date(item.dueDate).toLocaleDateString('ro-RO')} · {item.statusLabel}
            </li>
          ))}
        </ul>
      )}

      <div className="ac-inlineform">
        <Field label="Tip">
          <Select
            aria-label="Tip"
            value={type}
            onValueChange={(value) => setType(value as typeof type)}
            options={ANNUAL_TAX_TYPES.map((t) => ({ value: t, label: TYPE_LABEL[t] }))}
            style={{ width: 'auto', minWidth: 170 }}
          />
        </Field>
        <Field label="Sumă plătită (lei)" htmlFor="tax-pay-amount">
          <Input id="tax-pay-amount" type="number" min={0} step={1} value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <DateField label="Data plății" value={paidOn} onChange={(value) => setPaidOn(value)} />
        <Button onClick={() => void add()} disabled={busy}>
          Adaugă plata
        </Button>
      </div>
      {error && <Note tone="neg">{error}</Note>}
    </div>
  )
}
