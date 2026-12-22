import { LuExternalLink, LuRefreshCw, LuUpload } from 'react-icons/lu'

import type { DeductibleExpense } from '../../../../services/expense.service'
import { duplicateText } from '../../../../shared/accounting/ui/expenses/duplicateText'
import { openDocument } from '../../../common/documentViewerBus'
import { Button, DateInput, Dialog, Field, FilePick, Input, Note, Segmented, Select, Spinner } from '../../pfa-ui'
import { NotePanel } from './NotePanel'
import { useExpenseForm, type ExpensePayment } from './useExpenseForm'

const PAYMENTS: ReadonlyArray<{ value: Exclude<ExpensePayment, ''>; label: string }> = [
  { value: 'Cash', label: 'Numerar' },
  { value: 'Bank', label: 'Card / bancă' },
  { value: 'Unpaid', label: 'Neplătită' },
]

const deductibleHint = (choice: { percent: number | null; annualLimit?: boolean }) => {
  if (choice.annualLimit) return 'Deductibil max. 2% pe an'
  return choice.percent == null ? 'Deductibilitate de verificat' : `Deductibil ${choice.percent}%`
}

/** Bon sau factură: încărcare, datele citite, clasificare și plata. */
export function ExpenseDialog({ pfaRegistrationId, expense, onClose, onSaved }: {
  pfaRegistrationId: string | null
  expense?: DeductibleExpense
  onClose: () => void
  onSaved: (expense: DeductibleExpense) => void
}) {
  const form = useExpenseForm({ pfaRegistrationId, expense, onSaved, onClose })
  const { draft, suggestion, chosen, loading, reading, saving, error, notice, canSave, fields, payment, bankId } = form
  const [supplier, setSupplier] = fields.supplier
  let title = expense ? 'Cheltuială' : 'Adaugă cheltuială'
  if (form.isNote) title = 'Notă justificativă'
  const [date, setDate] = fields.date
  const [number, setNumber] = fields.number
  const [documentType, setDocumentType] = fields.documentType
  const [category, setCategory] = fields.category
  const [amount, setAmount] = fields.amount
  const [vat, setVat] = fields.vat
  const [personal, setPersonal] = fields.personal
  const [paidOn, setPaidOn] = fields.paidOn
  const [reason, setReason] = fields.reason

  return (
    <Dialog
      open
      width={560}
      onClose={saving ? () => {} : onClose}
      title={title}
      onSubmit={draft && !form.isNote ? () => void form.save() : undefined}
      footer={
        draft ? (
          <>
            <Button variant="ghost" onClick={onClose} disabled={saving}>
              Închide
            </Button>
            {!form.isNote && (
              <Button variant="primary" type="submit" disabled={!canSave} loading={saving}>
                Confirmă
              </Button>
            )}
          </>
        ) : undefined
      }
    >
      <div className="p-stack">
        {error && <Note tone="neg">{error}</Note>}
        {notice && <Note tone="neutral">{notice}</Note>}

        {!draft && (
          <FilePick accept="image/*,application/pdf" onFile={(file) => void form.upload(file)} disabled={loading || !pfaRegistrationId}>
            {(open) => (
              <button type="button" className="p-drop" onClick={open} disabled={loading || !pfaRegistrationId}>
                {loading ? <Spinner /> : <LuUpload aria-hidden />}
                <strong>{loading ? 'Citim documentul…' : 'Alege bonul sau factura'}</strong>
                <span className="p-xs p-subtle">PDF sau imagine</span>
              </button>
            )}
          </FilePick>
        )}

        {draft && loading && (
          <div className="p-row" style={{ gap: 10, padding: '18px 0' }}>
            <Spinner /> <span className="p-small p-muted">Citim documentul…</span>
          </div>
        )}

        {draft && !loading && form.isNote && <NotePanel form={form} />}
        {draft && !loading && !form.isNote && (
          <>
            <div className="p-row p-row--between">
              <span className="p-small p-muted p-ellipsis">{draft.originalFileName}</span>
              <Button size="sm" variant="link" iconRight={LuExternalLink} onClick={() => openDocument(draft.documentId, draft.originalFileName)}>
                Deschide
              </Button>
            </div>
            {chosen?.annualLimit && suggestion && !suggestion.noteDocumentId && <Note tone="warn">Lipsește nota justificativă.</Note>}
            {suggestion?.duplicate && (
              <Note tone="warn" title="Posibil duplicat">
                {duplicateText(suggestion.duplicate)}
              </Note>
            )}
            {reading && (
              <Note tone="neutral" icon={LuRefreshCw}>
                Se citește în fundal. Ce scrii tu rămâne.
              </Note>
            )}

            <Field label="Furnizor">
              <Input value={supplier} onChange={(e) => setSupplier(e.target.value)} />
            </Field>
            <div className="p-fields">
              <Field label="Data documentului">
                <DateInput aria-label="Data documentului" value={date} onChange={setDate} />
              </Field>
              <Field label="Număr">
                <Input value={number} onChange={(e) => setNumber(e.target.value)} />
              </Field>
              <Field label="Tip document">
                <Input value={documentType} onChange={(e) => setDocumentType(e.target.value)} />
              </Field>
              <Field
                label="Categorie"
                hint={chosen && deductibleHint(chosen)}
              >
                <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="">Alege</option>
                  {suggestion?.categories.map((item) => (
                    <option key={item.category} value={item.category}>
                      {item.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Total (lei)">
                <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
              </Field>
              <Field label="TVA (lei)">
                <Input inputMode="decimal" value={vat} onChange={(e) => setVat(e.target.value)} />
              </Field>
            </div>
            <Field label="Articole personale (lei)" hint="Cafea, mâncare și alte cumpărături care nu țin de activitate.">
              <Input inputMode="decimal" value={personal} onChange={(e) => setPersonal(e.target.value)} />
            </Field>
            {suggestion?.currency && suggestion.currency !== 'RON' && <Note tone="warn">Document în valută: plata se verifică de contabil.</Note>}

            <Field label="Plată">
              <Segmented label="Cum a fost plătită" value={(payment || 'none') as ExpensePayment | 'none'} options={PAYMENTS} onChange={(value) => form.setPayment(value as ExpensePayment)} />
            </Field>

            {payment === 'Bank' && (
              <Field
                label={
                  <span className="p-row p-row--between" style={{ width: '100%' }}>
                    Tranzacția din bancă
                    <Button size="sm" variant="link" icon={LuRefreshCw} disabled={saving} onClick={() => void form.refreshPayments()}>
                      Actualizează
                    </Button>
                  </span>
                }
                hint={!suggestion?.payments.length ? 'Nicio plată cu suma documentului. Documentul rămâne salvat.' : undefined}
              >
                <Select value={bankId} onChange={(e) => form.pickBankPayment(e.target.value)}>
                  <option value="">Alege tranzacția</option>
                  {suggestion?.payments.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.date} · {item.amount} lei · {item.description}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            {payment && payment !== 'Unpaid' && (
              <Field label="Data plății">
                <DateInput aria-label="Data plății" value={paidOn} disabled={payment === 'Bank'} onChange={setPaidOn} />
              </Field>
            )}
            {payment === 'Unpaid' && <Note tone="neutral">Intră în registre după ce o plătești.</Note>}
            {suggestion?.ledgerEntryId && (
              <Field label="Motivul corecției">
                <Input required value={reason} onChange={(e) => setReason(e.target.value)} />
              </Field>
            )}
          </>
        )}
      </div>
    </Dialog>
  )
}
