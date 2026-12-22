import { useState, type MouseEvent } from 'react'
import { LuFileText } from 'react-icons/lu'

import { Button, Check, IconButton, Input, MenuItem, Popover } from '../../../../components/dashboard/pfa-ui'
import { DateField } from '../../../../components/common/DateField'

import type { BankClassification, ExpensePaymentChoice, PaymentOption, RegisterExceptionItem, RegisterExceptionKind } from '../../api/types'
import { formatAmount, formatDate, parseAmount } from '../../format'
import { EmptyText } from '../components'
import type { PendingItem, RegisterPending } from './useRegisterExceptions'

/** Răspunsul la „Cum a fost plătit?”: una dintre plățile din bancă, numerar sau card / cont neconectat. */
export interface PaymentAnswer {
  payment: ExpensePaymentChoice
  ledgerEntryId: string | null
  date: string | null
  total: number | null
}

/** Răspunsurile la „Cum a fost plătit?”: plățile propuse, numerar sau card. */
export function PaymentUnknownActions({
  item,
  busy,
  onAnswer,
}: {
  item: RegisterExceptionItem
  busy: boolean
  onAnswer: (item: RegisterExceptionItem, answer: PaymentAnswer) => void
}) {
  // Documentul necitit (total 0) cere data și totalul înainte de răspuns.
  const unread = item.amount === 0
  const [date, setDate] = useState('')
  const [total, setTotal] = useState('')
  const parsed = parseAmount(total)
  const ready = !unread || (date !== '' && parsed !== null && parsed > 0)
  const answer = (payment: ExpensePaymentChoice, option?: PaymentOption) =>
    onAnswer(item, {
      payment,
      ledgerEntryId: option?.ledgerEntryId ?? null,
      date: unread ? date : null,
      total: unread && parsed !== null ? Math.abs(parsed) : null,
    })

  return (
    <>
      {unread && (
        <>
          <DateField label="Data" value={date} onChange={setDate} ariaLabel="Data documentului" />
          <Input aria-label="Totalul documentului" placeholder="Total (lei)" value={total} onChange={(event) => setTotal(event.target.value)} style={{ width: 120 }} />
        </>
      )}
      {item.payments?.map((option) => (
        <Button key={option.ledgerEntryId} size="sm" variant="secondary" disabled={busy || !ready} onClick={() => answer('BANK', option)}>
          {['Din bancă', formatDate(option.date), option.counterparty].filter(Boolean).join(' · ')}
        </Button>
      ))}
      <Button size="sm" variant="secondary" disabled={busy || !ready} onClick={() => answer('CASH')}>
        Numerar
      </Button>
      <Button size="sm" variant="secondary" disabled={busy || !ready} onClick={() => answer('MANUAL')}>
        Card / cont neconectat
      </Button>
    </>
  )
}

/** Butoanele care rezolvă un rând, direct în registru: clasificarea, factura, bonul sau plata. */
export function ExceptionActions({
  item,
  kind,
  pending,
  onDocument,
}: {
  item: RegisterExceptionItem
  kind: RegisterExceptionKind
  pending: RegisterPending
  onDocument: (item: RegisterExceptionItem) => void
}) {
  const choosing = kind === 'INVOICE_TO_CHOOSE' || kind === 'DOCUMENT_TO_CHOOSE' || kind === 'PAYMENT_UNKNOWN'
  const busy = pending.busy
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const [similar, setSimilar] = useState(false)
  const open = (event: MouseEvent<HTMLElement>) => setAnchor(event.currentTarget)
  const choose = (classification: BankClassification) => {
    setAnchor(null)
    pending.classify(item, classification, similar)
  }

  return (
    <>
      <div className="ac-exc__actions">
        {kind === 'INVOICE_TO_CHOOSE' &&
          item.invoices?.map((invoice) => (
            <Button key={invoice.eFacturaMessageId} size="sm" variant="secondary" disabled={busy} onClick={() => pending.linkInvoice(item, invoice)}>
              {[invoice.number, invoice.issueDate ? formatDate(invoice.issueDate) : null, formatAmount(invoice.due)].filter(Boolean).join(' · ')}
            </Button>
          ))}
        {kind === 'DOCUMENT_TO_CHOOSE' &&
          item.documents?.map((document) => (
            <Button key={document.ledgerEntryId} size="sm" variant="secondary" title={document.why} disabled={busy} onClick={() => pending.linkReceipt(item, document)}>
              {[document.merchant ?? document.label, formatDate(document.date)].join(' · ')}
            </Button>
          ))}
        {kind === 'PAYMENT_UNKNOWN' && <PaymentUnknownActions item={item} busy={busy} onAnswer={pending.answerPayment} />}
        {kind !== 'UNRECONCILED_PAYOUT' && kind !== 'MISSING_DOCUMENT' && kind !== 'DOCUMENT_TO_REVIEW' && !choosing && (
          <span className={item.proposal ? 'ac-text' : 'ac-text ac-muted'} style={{ marginRight: 8 }}>
            {item.proposal ? `Propunere: ${item.proposal.label}` : 'Fără propunere'}
          </span>
        )}
        {item.proposal && (
          <Button size="sm" variant="primary" disabled={busy} onClick={() => pending.classify(item, item.proposal!.classification, false)}>
            Confirmă
          </Button>
        )}
        {item.proposal && item.canApplyToSimilar && (
          <Button size="sm" disabled={busy} onClick={() => pending.classify(item, item.proposal!.classification, true)}>
            Aplică la toate similare
          </Button>
        )}
        {item.options.length > 0 && !choosing && (
          <Button size="sm" variant={item.proposal ? 'ghost' : 'secondary'} disabled={busy} onClick={open}>
            {item.proposal ? 'Schimbă' : 'Clasifică'}
          </Button>
        )}
        {kind === 'DOCUMENT_TO_REVIEW' && item.documentId && (
          <Button size="sm" variant="primary" disabled={busy} onClick={() => pending.approveDocument(item)}>
            Aprobă documentul
          </Button>
        )}
        {kind === 'MISSING_DOCUMENT' && (
          <Button size="sm" variant="primary" disabled={busy} onClick={() => onDocument(item)}>
            Asociază document
          </Button>
        )}
      </div>
      <Popover anchor={anchor} onClose={() => setAnchor(null)} align="start" width={280} label="Clasificare">
        {item.canApplyToSimilar && (
          <>
            <div className="ac-menucheck">
              <Check checked={similar} onChange={setSimilar}>
                Aplică la toate similare
              </Check>
            </div>
            <hr className="p-menu-sep" />
          </>
        )}
        <div className="ac-menulabel">Clasificare</div>
        {item.options.map((option) => (
          <MenuItem key={option.classification} onClick={() => choose(option.classification)}>
            {option.label}
          </MenuItem>
        ))}
      </Popover>
    </>
  )
}

/** Lista tabului „De rezolvat”, aceeași în RJIP și REF: ce s-a întâmplat, de ce cere un răspuns și butoanele. */
export function PendingList({
  items,
  pending,
  readOnly,
  onDocument,
  onOpen,
}: {
  items: PendingItem[]
  pending: RegisterPending
  readOnly: boolean
  onDocument: (item: RegisterExceptionItem) => void
  /** Deschide fișierul rândului; lipsă = rândul n-are unul. */
  onOpen?: (item: RegisterExceptionItem) => (() => void) | undefined
}) {
  if (items.length === 0) return <EmptyText>Nimic de rezolvat.</EmptyText>
  return (
    <ul className="ac-exclist" aria-label="De rezolvat">
      {items.map(({ item, kind }) => {
        const open = onOpen?.(item)
        return (
          <li key={item.ledgerEntryId} className="ac-exc">
            <div className="ac-exc__main">
              <span className="ac-exc__date">{formatDate(item.date)}</span>
              <span className={`ac-exc__amt${item.amount > 0 ? ' ac-exc__amt--in' : ''}`}>
                {/* 0 = document necitit: suma se completează la răspuns. */}
                {item.amount !== 0 && `${item.amount > 0 ? '+' : '−'}${formatAmount(Math.abs(item.amount))}`}
              </span>
              <span className="ac-exc__details">
                {item.bankDetails}
                {item.reason && item.bankDetails && <br />}
                {item.reason && <span className={item.bankDetails ? 'ac-muted' : undefined}>{item.reason}</span>}
              </span>
              {open && <IconButton size="sm" icon={LuFileText} label="Deschide documentul" onClick={open} />}
            </div>
            {!readOnly && <ExceptionActions item={item} kind={kind} pending={pending} onDocument={onDocument} />}
          </li>
        )
      })}
    </ul>
  )
}
