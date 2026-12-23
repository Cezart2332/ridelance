import { LuFileText, LuTrash2 } from 'react-icons/lu'

import { Badge, Button, IconButton } from '../../../../components/dashboard/pfa-ui'
import { accountingApi } from '../../api/accountingApi'
import { formatDate, formatLei } from '../../format'
import { EmptyText } from '../components'
import { useAction } from '../notify'
import { PaymentUnknownActions, type PaymentAnswer } from '../registers/ExceptionActions'
import type { RegisterExceptionItem } from '../../api/types'
import { isRejected, isWaiting, paymentsFor, type OpenDocument, type PaymentRow } from './expenseLinks'
import { expenseService, type DeductibleExpense } from '../../../../services/expense.service'
import { DocumentText } from './LinkDocumentDialog'
import { openExpenseFile } from './openExpenseFile'
import { receiptLabel } from './receiptLabel'
import { linkDocument, paymentLabel } from './useExpenseDocuments'

const PROPOSALS = 3

/** Bonul vechi din contabilitate, în forma întrebării „Cum a fost plătit?” din registre. */
const asQuestion = (document: OpenDocument, payments: PaymentRow[]): RegisterExceptionItem => ({
  ledgerEntryId: document.id,
  expenseDocumentId: document.id,
  date: document.date ?? '',
  amount: document.amount !== null && document.date ? -document.amount : 0,
  bankDetails: document.supplier ?? '',
  reason: '',
  proposal: null,
  options: [],
  canApplyToSimilar: false,
  payments: payments.map((payment) => ({ ledgerEntryId: payment.id, date: payment.date, counterparty: payment.counterparty, amount: payment.amount })),
})

/** Tabul „De rezolvat” din Cheltuieli: documentele care n-au încă o plată, cu plățile propuse la un clic. */
export function DocumentsToLink({
  pfaId,
  documents,
  rejected,
  payments,
  readOnly,
  onChanged,
  onReview,
  onReject,
  onRemove,
}: {
  pfaId: string
  documents: OpenDocument[]
  /** Documentele respinse ale lunii: rămân la vedere, cu motivul. */
  rejected: DeductibleExpense[]
  payments: PaymentRow[]
  readOnly: boolean
  onChanged: () => void
  /** Fișa cheltuielii, eventual cu plata deja aleasă. */
  onReview: (expense: DeductibleExpense, payment?: PaymentRow) => void
  onReject: (expense: DeductibleExpense) => void
  /** „Șterge” pe un posibil duplicat. */
  onRemove: (document: OpenDocument) => void
}) {
  const { busy, run } = useAction()
  if (documents.length === 0 && rejected.length === 0) return <EmptyText>Nimic de rezolvat.</EmptyText>

  const link = (document: OpenDocument, payment: PaymentRow) =>
    run(document.id, async () => {
      await linkDocument(pfaId, document, payment)
      onChanged()
    }, 'Documentul a fost asociat plății.')

  const linkNote = (note: DeductibleExpense, receiptDocumentId: string) =>
    run(note.id, async () => {
      await expenseService.linkNote(pfaId, note.id, receiptDocumentId)
      onChanged()
    }, 'Nota a fost legată de bon.')

  const answer = (document: OpenDocument, value: PaymentAnswer) =>
    run(document.id, async () => {
      await accountingApi.ledger.confirmExpenseDocument(pfaId, document.id, { ...value, personalAmount: null, category: null })
      onChanged()
    }, value.payment === 'BANK' ? 'Documentul a fost asociat plății.' : 'Plata documentului a fost trecută în registru.')

  return (
    <ul className="ac-doclist" aria-label="De rezolvat">
      {documents.map((document) => {
        const matches = paymentsFor(document, payments).slice(0, PROPOSALS)
        return (
          <li key={`${document.kind}-${document.id}`} className="ac-docrow">
            <IconButton size="sm" icon={LuFileText} label="Deschide documentul" onClick={() => void run(`open-${document.id}`, () => openExpenseFile(document))} />
            <DocumentText document={document} />
            {!readOnly && (
              <span className="ac-docrow__actions">
                {document.kind === 'DOCUMENT' ? (
                  <PaymentUnknownActions item={asQuestion(document, matches)} busy={busy !== null} onAnswer={(_, value) => void answer(document, value)} />
                ) : (
                  matches.map((payment) => (
                    <Button
                      key={payment.id}
                      size="sm"
                      variant="secondary"
                      disabled={busy !== null}
                      title={payment.description}
                      onClick={() => (document.expense ? onReview(document.expense, payment) : void link(document, payment))}
                    >
                      {paymentLabel(payment)}
                    </Button>
                  ))
                )}
                {document.expense?.isNote &&
                  (document.expense.receipts ?? []).map((receipt) => (
                    <Button key={receipt.documentId} size="sm" variant="primary" style={{ height: 'auto', maxWidth: '100%', padding: '6px 10px', lineHeight: 1.3, whiteSpace: 'normal', textAlign: 'left' }} disabled={busy !== null} onClick={() => void linkNote(document.expense!, receipt.documentId)}>
                      Leagă de bon: {receiptLabel(receipt)}
                    </Button>
                  ))}
                {document.expense && (
                  <>
                    <Button size="sm" variant={document.expense.isNote || isWaiting(document) ? 'secondary' : 'primary'} disabled={busy !== null} onClick={() => onReview(document.expense!)}>
                      {document.expense.isNote || isWaiting(document) ? 'Verifică' : 'Asociază'}
                    </Button>
                    {!document.duplicate && (
                      <Button size="sm" variant="ghost" className="p-neg" disabled={busy !== null} onClick={() => onReject(document.expense!)}>
                        Respinge
                      </Button>
                    )}
                  </>
                )}
                {document.duplicate && (
                  <Button size="sm" variant="ghost" className="p-neg" icon={LuTrash2} disabled={busy !== null} onClick={() => onRemove(document)}>
                    Șterge
                  </Button>
                )}
                {document.kind === 'E_FACTURA' && matches.length === 0 && <Badge>Fără plată</Badge>}
              </span>
            )}
          </li>
        )
      })}
      {rejected.map((expense) => (
        <li key={expense.id} className="ac-docrow ac-docrow--off">
          <span className="ac-docrow__text">
            <strong>{expense.supplierName ?? expense.itemName}</strong>
            <span className="ac-muted">
              {[expense.expenseDate && formatDate(expense.expenseDate), expense.amountRon === null ? null : formatLei(expense.amountRon)].filter(Boolean).join(' · ')}
            </span>
            <span className="p-neg">{expense.documentReviewNote ? `Motiv: ${expense.documentReviewNote}` : 'Documentul a fost respins.'}</span>
          </span>
          {isRejected(expense) && <Badge tone="neg">Respinsă</Badge>}
        </li>
      ))}
    </ul>
  )
}
