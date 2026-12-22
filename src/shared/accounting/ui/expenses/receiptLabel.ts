import type { NoteReceipt } from '../../../../services/expense.service'
import { formatDate, formatLei } from '../../format'

export const receiptLabel = (receipt: NoteReceipt) =>
  [receipt.date && formatDate(receipt.date), receipt.amount !== null && formatLei(receipt.amount), receipt.supplier ?? receipt.fileName].filter(Boolean).join(' · ')
