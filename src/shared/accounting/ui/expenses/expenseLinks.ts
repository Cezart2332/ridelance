import type { DeductibleExpense } from '../../../../services/expense.service'
import type { LedgerEntry, OpenExpenseDocument } from '../../api/types'

/**
 * Un document care așteaptă plata, oricum a ajuns la noi: `CLIENT` = încărcat de client sau din acest
 * tab (are fișa lui, cu categorie și aprobare), `DOCUMENT` = bon vechi încărcat din contabilitate,
 * `E_FACTURA` = factură primită în SPV.
 */
export interface OpenDocument extends Omit<OpenExpenseDocument, 'kind'> {
  kind: OpenExpenseDocument['kind'] | 'CLIENT'
  fileName: string | null
  /** Fișa cheltuielii, doar la `CLIENT`. */
  expense: DeductibleExpense | null
}

export type PaymentRow = Pick<LedgerEntry, 'id' | 'date' | 'amount' | 'counterparty' | 'description' | 'source'>

export const isRejected = (expense: DeductibleExpense) => expense.documentStatus.toLowerCase() === 'rejected'
export const isVerified = (expense: DeductibleExpense) => expense.documentStatus.toLowerCase() === 'verified'

export function openDocumentsOf(expenses: DeductibleExpense[], others: OpenExpenseDocument[]): OpenDocument[] {
  const client: OpenDocument[] = expenses
    .filter((expense) => !expense.ledgerEntryId && !expense.annexOfDocumentId && !isRejected(expense))
    .map((expense) => ({
      kind: 'CLIENT',
      id: expense.id,
      sourceId: expense.documentId,
      date: expense.expenseDate ?? expense.reading?.date ?? null,
      number: expense.reading?.number ?? null,
      supplier: expense.supplierName ?? expense.reading?.supplier ?? null,
      amount: expense.amountRon ?? expense.reading?.amount ?? null,
      fileName: expense.originalFileName,
      duplicate: expense.duplicate,
      expense,
    }))
  return [...client, ...others.map((document) => ({ ...document, fileName: null, expense: null }))].sort(
    (a, b) => Number(isWaiting(a)) - Number(isWaiting(b)) || (b.date ?? '9999').localeCompare(a.date ?? '9999'),
  )
}

/** Plătit cu cardul, tranzacția încă nu e în extras: se leagă singur, nu cere nimic de la om. */
export const isWaiting = (document: OpenDocument) => Boolean(document.expense?.awaitingPayment) && !document.duplicate

/** Câte zile după `from` e `to`. */
const daysAfter = (from: string, to: string) => (new Date(to).getTime() - new Date(from).getTime()) / 86_400_000

const cents = (value: number) => Math.round(Math.abs(value) * 100)

const nameKey = (value: string | null | undefined) =>
  (value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, ' ')
    .split(' ')
    .filter((word) => word.length > 1 && !['SRL', 'SA', 'PFA', 'ROMANIA'].includes(word))
    .join(' ')

const sameSupplier = (payment: PaymentRow, supplier: string | null) => {
  const wanted = nameKey(supplier)
  const paid = nameKey(`${payment.counterparty ?? ''} ${payment.description}`)
  return wanted.length >= 3 && (paid.includes(wanted) || (nameKey(payment.counterparty).length >= 3 && wanted.includes(nameKey(payment.counterparty))))
}

/**
 * Documentul poate justifica plata: aceeași sumă sau, la factura din SPV, o tranșă către același
 * furnizor. Documentul necitit încape la orice plată; suma lui vine de pe ea.
 */
export function canLink(document: OpenDocument, payment: PaymentRow): boolean {
  if (payment.amount >= 0 || document.expense?.isNote) return false
  if (document.kind !== 'CLIENT' && payment.source !== 'BANK') return false
  // Factura din SPV poate veni la câteva zile după plata cu cardul; bonul, nu.
  if (document.date && document.kind !== 'DOCUMENT' && daysAfter(document.date, payment.date) < (document.kind === 'E_FACTURA' ? -3 : 0)) return false
  if (document.amount === null) return document.kind !== 'E_FACTURA'
  if (cents(document.amount) === cents(payment.amount)) return true
  return document.kind === 'E_FACTURA' && cents(payment.amount) < cents(document.amount) && sameSupplier(payment, document.supplier)
}


/** Cât de sigură e perechea; mai mic = mai sigur. Întâi suma, apoi furnizorul, apoi data. */
function score(document: OpenDocument, payment: PaymentRow): number {
  const amount = document.amount !== null && cents(document.amount) === cents(payment.amount) ? 0 : 1_000_000
  const supplier = sameSupplier(payment, document.supplier) ? 0 : 10_000
  return amount + supplier + (document.date ? Math.min(Math.abs(daysAfter(document.date, payment.date)), 9_999) : 5_000)
}

export const documentsFor = (payment: PaymentRow, documents: OpenDocument[]) =>
  documents.filter((document) => canLink(document, payment)).sort((a, b) => score(a, payment) - score(b, payment))

/** Plățile de propus la un document citit; cel necitit s-ar potrivi oriunde, deci nu propune nimic. */
export const paymentsFor = (document: OpenDocument, payments: PaymentRow[]) =>
  document.amount === null ? [] : payments.filter((payment) => canLink(document, payment)).sort((a, b) => score(document, a) - score(document, b))
