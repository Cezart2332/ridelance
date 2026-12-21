import { documentService } from '../../../../services/document.service'
import { expenseService, type DeductibleExpense } from '../../../../services/expense.service'
import type { PaymentToLink } from '../../../../components/dashboard/sections/accounting/useExpenseForm'
import { accountingApi, accountingApiMode } from '../../api/accountingApi'
import { formatDate, formatLei } from '../../format'
import { useApi } from '../useApi'
import { openDocumentsOf, type OpenDocument, type PaymentRow } from './expenseLinks'

/** Pe mock nu există serviciul cheltuielilor (e al clientului, nu al modulului): rămân bonurile și facturile. */
const clientExpenses = (pfaId: string): Promise<DeductibleExpense[]> =>
  accountingApiMode === 'mock' ? Promise.resolve([]) : expenseService.getByPfa(pfaId)

/** Documentele unui PFA: cele care așteaptă plata și fișele cheltuielilor încărcate. */
export function useExpenseDocuments(pfaId: string) {
  const state = useApi(async () => {
    const [expenses, others] = await Promise.all([clientExpenses(pfaId), accountingApi.ledger.openDocuments(pfaId)])
    return { expenses, open: openDocumentsOf(expenses, others) }
  }, [pfaId])
  return { ...state, open: state.data?.open ?? [], expenses: state.data?.expenses ?? [] }
}

export const paymentLabel = (payment: PaymentRow) =>
  [formatDate(payment.date), formatLei(Math.abs(payment.amount)), payment.counterparty ?? payment.description].join(' · ')

export const paymentToLink = (payment: PaymentRow): PaymentToLink => ({
  id: payment.id,
  date: payment.date,
  amount: Math.abs(payment.amount),
  bank: payment.source === 'BANK',
  label: paymentLabel(payment),
})

/** Leagă direct un bon din contabilitate sau o factură din SPV de o plată din bancă. */
export async function linkDocument(pfaId: string, document: OpenDocument, payment: PaymentRow): Promise<void> {
  if (document.kind === 'E_FACTURA') {
    await accountingApi.registers.linkInvoice(payment.id, document.id)
    return
  }
  await accountingApi.ledger.confirmExpenseDocument(pfaId, document.id, {
    payment: 'BANK',
    ledgerEntryId: payment.id,
    personalAmount: null,
    category: null,
    date: document.date ?? payment.date,
    total: document.amount ?? Math.abs(payment.amount),
  })
}

export const rejectDocument = (expense: DeductibleExpense, note: string) => documentService.updateStatus(expense.documentId, 'Rejected', note)
