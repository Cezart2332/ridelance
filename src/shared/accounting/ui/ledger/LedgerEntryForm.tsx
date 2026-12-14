import { Field, Input, Select } from '../../../../components/dashboard/pfa-ui'
import {
  LEDGER_TRANSACTION_TYPES,
  PAYMENT_METHODS,
  type ExpenseCategoryRule,
  type LedgerTransactionType,
  type PaymentMethod,
} from '../../api/types'
import { parseAmount } from '../../format'
import { LEDGER_TRANSACTION_TYPE_LABEL, PAYMENT_METHOD_LABEL } from '../../statusLabels'
import type { LedgerFormValues } from './ledgerForm'
import { DateField } from '../../../../components/common/DateField'

/** Câmpurile unei tranzacții, pentru modificare, adăugare manuală și corecție controlată. */
export function LedgerEntryForm({
  values,
  categories,
  onChange,
  allowBank = false,
}: {
  values: LedgerFormValues
  categories: ExpenseCategoryRule[]
  onChange: (values: LedgerFormValues) => void
  /** „Bancă” doar pentru o tranzacție din extras (sau corecția ei). */
  allowBank?: boolean
}) {
  const set = <K extends keyof LedgerFormValues>(key: K, value: LedgerFormValues[K]) => onChange({ ...values, [key]: value })
  const invalidAmount = values.amount.trim() !== '' && parseAmount(values.amount) === null

  return (
    <div className="ac-stack ac-full">
      <div className="ac-fields ac-fields--2">
        <DateField label="Data" value={values.date} onChange={(value) => set('date', value)} fullWidth />
        <Field label="Document justificativ" htmlFor="le-doc">
          <Input id="le-doc" value={values.documentLabel} onChange={(event) => set('documentLabel', event.target.value)} />
        </Field>
      </div>
      <Field label="Contrapartidă" htmlFor="le-cp">
        <Input id="le-cp" value={values.counterparty} onChange={(event) => set('counterparty', event.target.value)} />
      </Field>
      <Field label="Descriere" htmlFor="le-desc">
        <Input id="le-desc" value={values.description} onChange={(event) => set('description', event.target.value)} />
      </Field>
      <div className="ac-fields ac-fields--3">
        <Field label="Tip" htmlFor="le-type">
          <Select
            id="le-type"
            value={values.transactionType}
            onValueChange={(value) => set('transactionType', value as LedgerTransactionType)}
            options={LEDGER_TRANSACTION_TYPES.map((type) => ({ value: type, label: LEDGER_TRANSACTION_TYPE_LABEL[type] }))}
          />
        </Field>
        <Field label="Metodă" htmlFor="le-method">
          <Select
            id="le-method"
            value={values.paymentMethod}
            onValueChange={(value) => set('paymentMethod', value as PaymentMethod)}
            options={PAYMENT_METHODS.filter((method) => allowBank || method !== 'BANK' || values.paymentMethod === 'BANK').map((method) => ({
              value: method,
              label: PAYMENT_METHOD_LABEL[method],
            }))}
          />
        </Field>
        <Field label="Sumă (lei)" htmlFor="le-amount" error={invalidAmount ? 'Sumă invalidă' : undefined}>
          <Input id="le-amount" value={values.amount} onChange={(event) => set('amount', event.target.value)} aria-invalid={invalidAmount || undefined} />
        </Field>
      </div>
      {values.transactionType === 'EXPENSE' && (
        <Field label="Categorie" htmlFor="le-cat">
          <Select
            id="le-cat"
            value={values.category}
            onValueChange={(value) => set('category', value)}
            options={[
              { value: '', label: 'Neclasificată' },
              ...categories
                .filter((category) => category.category !== 'NON_RECOVERABLE_VAT' || values.category === category.category)
                .map((category) => ({ value: category.category, label: category.label })),
            ]}
          />
        </Field>
      )}
    </div>
  )
}
