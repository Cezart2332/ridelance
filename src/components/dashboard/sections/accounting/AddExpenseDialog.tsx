import { useRef } from 'react'

import type { DeductibleExpense } from '../../../../services/expense.service'
import type { DuplicateOf } from '../../../../shared/accounting/api/types'
import { duplicateText } from '../../../../shared/accounting/ui/expenses/duplicateText'
import { openDocument } from '../../../common/documentViewerBus'
import { NotePanel } from './NotePanel'
import { useExpenseForm, type ExpensePayment, type PaymentToLink } from './useExpenseForm'
import { DateField } from '../../../common/DateField'
import { Button, Dialog, Field, Input, Note, Select, Spinner } from '../../pfa-ui'

const deductibleText = (choice: { percent: number | null; annualLimit?: boolean }) => {
  if (choice.annualLimit) return 'max. 2% pe an'
  return choice.percent == null ? 'după verificare / amortizare' : `${choice.percent}% din partea pentru activitate`
}

/** Formularul de verificare pentru contabil. PFA-ul folosește `ExpenseDialog`. */
export function AddExpenseDialog({ pfaRegistrationId, expense, approveDocument = false, linkTo, onClose, onSaved, onRemoveDuplicate }: {
  pfaRegistrationId: string | null
  expense?: DeductibleExpense
  approveDocument?: boolean
  /** Pornit de pe o plată: documentul se asociază direct ei. */
  linkTo?: PaymentToLink
  onClose: () => void
  onSaved: (expense: DeductibleExpense) => void
  /** „Șterge” pe un document încărcat de mai multe ori. */
  onRemoveDuplicate?: (document: DeductibleExpense, original: DuplicateOf) => void
}) {
  const form = useExpenseForm({ pfaRegistrationId, expense, approveDocument, linkTo, onSaved, onClose })
  const { draft, suggestion, chosen, loading, reading, saving, error, notice, canSave, fields, payment, bankId } = form
  const input = useRef<HTMLInputElement>(null)
  let title = expense ? 'Verifică și modifică cheltuiala' : 'Adaugă cheltuială'
  if (linkTo) title = 'Asociază documentul cu plata'
  if (form.isNote) title = 'Notă justificativă'
  const otherAmount = linkTo && fields.amount[0].trim() !== '' && Number(fields.amount[0].trim().replace(',', '.')) !== linkTo.amount

  return (
    <Dialog
      open
      width={600}
      onClose={saving ? () => {} : onClose}
      title={title}
      footer={
        <>
          <Button disabled={saving} onClick={onClose}>
            Închide
          </Button>
          {!form.isNote && (
            <Button variant="primary" disabled={!canSave || Boolean(otherAmount)} loading={saving} onClick={() => void form.save()}>
              {saving ? 'Se salvează…' : approveDocument ? 'Aprobă cheltuiala și plata' : 'Confirmă cheltuiala și plata'}
            </Button>
          )}
        </>
      }
    >
      <div className="p-stack" style={{ gap: 14 }}>
        {error && <Note tone="neg">{error}</Note>}
        {notice && <Note>{notice}</Note>}
        {linkTo && <Note>Plata: {linkTo.label}</Note>}
        {loading && (
          <div className="p-row" style={{ gap: 12 }}>
            <Spinner />
            <span>Citim documentul și propunem categoria…</span>
          </div>
        )}
        {reading && <Note>Documentul se citește în fundal. Poți completa formularul; datele scrise de tine vor fi păstrate.</Note>}
        {!draft && (
          <>
            <p>Încarcă bonul sau factura. Citim datele și propunem categoria; regulile PFA-ului stabilesc deductibilitatea.</p>
            <input
              ref={input}
              type="file"
              hidden
              accept="image/*,application/pdf"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) void form.upload(file)
                e.target.value = ''
              }}
            />
            <Button variant="primary" disabled={loading || !pfaRegistrationId} onClick={() => input.current?.click()}>
              Alege document
            </Button>
          </>
        )}
        {draft && !loading && suggestion?.duplicate && (
          <Note
            tone="warn"
            title="Posibil duplicat"
            actions={
              onRemoveDuplicate && (
                <Button size="sm" variant="ghost" className="p-neg" disabled={saving} onClick={() => onRemoveDuplicate(draft, suggestion.duplicate!)}>
                  Șterge
                </Button>
              )
            }
          >
            {duplicateText(suggestion.duplicate)}
          </Note>
        )}
        {draft && !loading && form.isNote && <NotePanel form={form} />}
        {draft && !loading && !form.isNote && (
          <>
            <Button variant="ghost" onClick={() => openDocument(draft.documentId, draft.originalFileName)}>
              Deschide documentul
            </Button>
            {suggestion?.noteDocumentId && (
              <Button variant="ghost" onClick={() => openDocument(suggestion.noteDocumentId!, 'Notă justificativă')}>
                Deschide nota justificativă
              </Button>
            )}
            <Field label="Furnizor">
              <Input value={fields.supplier[0]} onChange={(e) => fields.supplier[1](e.target.value)} />
            </Field>
            <div className="p-fields">
              <DateField label="Data documentului" value={fields.date[0]} onChange={(value) => fields.date[1](value)} />
              <Field label="Număr document">
                <Input value={fields.number[0]} onChange={(e) => fields.number[1](e.target.value)} />
              </Field>
            </div>
            <Field label="Tip document">
              <Input value={fields.documentType[0]} onChange={(e) => fields.documentType[1](e.target.value)} />
            </Field>
            <Field label="Categorie contabilă">
              <Select
                aria-label="Categorie contabilă"
                value={fields.category[0]}
                onValueChange={(value) => fields.category[1](value)}
                placeholder="Alege categoria"
                options={(suggestion?.categories ?? []).map((item) => ({ value: item.category, label: item.label }))}
              />
            </Field>
            {chosen && (
              <Note>Deductibil {deductibleText(chosen)}</Note>
            )}
            {chosen?.annualLimit && suggestion && !suggestion.noteDocumentId && <Note tone="warn">Lipsește nota justificativă.</Note>}
            <div className="p-fields">
              <Field label="Total plătit / de plată (lei)">
                <Input inputMode="decimal" value={fields.amount[0]} onChange={(e) => fields.amount[1](e.target.value)} />
              </Field>
              <Field label="TVA înscris pe document (lei)">
                <Input inputMode="decimal" value={fields.vat[0]} onChange={(e) => fields.vat[1](e.target.value)} />
              </Field>
            </div>
            <Field label="Articole personale, nedeductibile (lei)" hint="Cafeaua, alimentele și alte cumpărături personale nu se includ în combustibil.">
              <Input inputMode="decimal" value={fields.personal[0]} onChange={(e) => fields.personal[1](e.target.value)} />
            </Field>
            {suggestion?.currency && suggestion.currency !== 'RON' && <Note tone="warn">Document în valută: plata necesită conversie și verificare contabilă.</Note>}
            {otherAmount && <Note tone="warn">Totalul documentului diferă de plată ({linkTo.amount.toLocaleString('ro-RO')} lei). Se pot asocia doar cu aceeași sumă.</Note>}
            {!linkTo && (
              <Field label="Cum a fost plătită?">
                <Select
                  aria-label="Cum a fost plătită?"
                  value={payment}
                  onValueChange={(value) => form.setPayment(value as ExpensePayment)}
                  placeholder="Alege situația plății"
                  options={[
                    { value: 'Cash', label: 'Numerar' },
                    { value: 'Bank', label: 'Card / transfer bancar din OpenBanking' },
                    { value: 'Unpaid', label: 'Factură încă neplătită' },
                  ]}
                />
              </Field>
            )}
            {payment === 'Bank' && !linkTo && (
              <>
                <Button disabled={saving || loading} onClick={() => void form.refreshPayments()}>
                  Actualizează plățile și facturile ANAF
                </Button>
                <Field label="Plata din bancă">
                  <Select
                    aria-label="Plata din bancă"
                    value={bankId}
                    onValueChange={(value) => form.pickBankPayment(value)}
                    placeholder="Selectează tranzacția existentă"
                    options={(suggestion?.payments ?? []).map((item) => ({ value: item.id, label: `${item.date} · ${item.amount} lei · ${item.description}` }))}
                  />
                </Field>
                {!suggestion?.payments.length && !suggestion?.duplicate?.ledgerEntryId && (
                  <Note>Nu există o plată disponibilă cu suma documentului. Sincronizează banca sau verifică suma; documentul rămâne salvat pentru verificare.</Note>
                )}
              </>
            )}
            {payment && payment !== 'Unpaid' && !linkTo && (
              <DateField label="Data plății" value={fields.paidOn[0]} disabled={payment === 'Bank'} onChange={(value) => fields.paidOn[1](value)} />
            )}
            {payment === 'Unpaid' && <Note>Factura rămâne în lista de documente. În RJIP și REF intră după înregistrarea plății.</Note>}
            {suggestion?.ledgerEntryId && (
              <Field label="Motivul corecției">
                <Input required value={fields.reason[0]} onChange={(e) => fields.reason[1](e.target.value)} />
              </Field>
            )}
          </>
        )}
      </div>
    </Dialog>
  )
}
