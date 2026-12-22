import { useState } from 'react'

import { documentService } from '../../../../services/document.service'
import { accountingApi } from '../../api/accountingApi'
import type { BankClassification, DocumentOption, InvoiceOption, RegisterExceptionItem, RegisterExceptionKind, RegisterExceptions } from '../../api/types'
import { useAction } from '../notify'
import { useApi } from '../useApi'
import type { PaymentAnswer } from './ExceptionActions'

export interface PendingItem {
  kind: RegisterExceptionKind
  item: RegisterExceptionItem
}

const flat = (data: RegisterExceptions): PendingItem[] =>
  data.groups.flatMap((group) => group.items.map((item) => ({ kind: group.kind, item }))).sort((a, b) => a.item.date.localeCompare(b.item.date))

/**
 * Ce e de rezolvat în registrele anului, cu răspunsurile. Rândul rezolvat dispare imediat, iar lista se
 * reîncarcă: un răspuns poate rezolva și altele sau poate naște o întrebare nouă (plata clasificată
 * drept cheltuială cere apoi documentul).
 */
export function useRegisterExceptions(pfaId: string, year: number, version: number, onChanged: () => void) {
  const { busy, run } = useAction()
  const exceptions = useApi(() => accountingApi.registers.exceptions(pfaId, year), [pfaId, year, version])
  const [answered, setAnswered] = useState<string | null>(null)
  const all = exceptions.data?.year === year ? flat(exceptions.data) : null
  const pending = all && exceptions.loading ? all.filter(({ item }) => item.ledgerEntryId !== answered) : all

  const answer = (item: RegisterExceptionItem, action: () => Promise<unknown>, success: string) =>
    void run(
      item.ledgerEntryId,
      async () => {
        await action()
        setAnswered(item.ledgerEntryId)
        onChanged()
      },
      success,
    )

  return {
    pending,
    error: exceptions.error,
    reload: exceptions.reload,
    busy: busy !== null,
    classify: (item: RegisterExceptionItem, classification: BankClassification, applyToSimilar: boolean) =>
      answer(
        item,
        () => accountingApi.registers.classify(item.ledgerEntryId, { classification, applyToSimilar }),
        applyToSimilar ? 'Clasificarea s-a aplicat tranzacțiilor similare.' : 'Tranzacția a fost clasificată.',
      ),
    linkInvoice: (item: RegisterExceptionItem, invoice: InvoiceOption) =>
      answer(
        item,
        () => accountingApi.registers.linkInvoice(item.ledgerEntryId, invoice.eFacturaMessageId),
        invoice.number ? `Plata a fost legată de factura ${invoice.number}.` : 'Plata a fost legată de factură.',
      ),
    linkReceipt: (item: RegisterExceptionItem, document: DocumentOption) =>
      answer(item, () => accountingApi.registers.linkDocument(item.ledgerEntryId, document.ledgerEntryId), 'Plata a fost legată de bon.'),
    approveDocument: (item: RegisterExceptionItem) =>
      answer(item, () => documentService.updateStatus(item.documentId!, 'Verified'), 'Documentul a fost aprobat, cheltuiala intră în REF.'),
    answerPayment: (item: RegisterExceptionItem, value: PaymentAnswer) =>
      answer(
        item,
        () => accountingApi.ledger.confirmExpenseDocument(pfaId, item.expenseDocumentId ?? item.ledgerEntryId, { ...value, personalAmount: null, category: null }),
        value.payment === 'BANK' ? 'Documentul a fost legat de plata din bancă.' : 'Plata documentului a fost trecută în registru.',
      ),
  }
}

export type RegisterPending = ReturnType<typeof useRegisterExceptions>
