import { useState, type MouseEvent } from 'react'

import { Button, Check, Dialog, Input, MenuItem, Note, Popover } from '../../../../components/dashboard/pfa-ui'
import { DateField } from '../../../../components/common/DateField'

import { accountingApi } from '../../api/accountingApi'
import type {
  BankClassification,
  DocumentOption,
  ExpensePaymentChoice,
  InvoiceOption,
  PaymentOption,
  RegisterExceptionItem,
  RegisterExceptionKind,
  RegisterExceptions,
} from '../../api/types'
import { formatAmount, formatDate, parseAmount } from '../../format'
import { EmptyText, ErrorBlock, LoadingBlock } from '../components'
import { useAccountingNav } from '../navigation'
import { useAction } from '../notify'
import { useApi } from '../useApi'

/** Rândurile se scot din listă imediat; contorul scade fără reîncărcare. */
function without(data: RegisterExceptions, ids: Set<string>): RegisterExceptions {
  const groups = data.groups
    .map((group) => ({ ...group, items: group.items.filter((item) => !ids.has(item.ledgerEntryId)) }))
    .filter((group) => group.items.length > 0)
  return { ...data, groups, total: groups.reduce((sum, group) => sum + group.items.length, 0) }
}

/** Răspunsul la „Cum a fost plătit?”: una dintre plățile din bancă, numerar sau card / cont neconectat. */
export interface PaymentAnswer {
  payment: ExpensePaymentChoice
  ledgerEntryId: string | null
  date: string | null
  total: number | null
}

function PaymentUnknownActions({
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

function ExceptionRow({
  item,
  kind,
  busy,
  onClassify,
  onDocument,
  onInvoice,
  onReceipt,
  onPayment,
}: {
  item: RegisterExceptionItem
  kind: RegisterExceptionKind
  busy: boolean
  onClassify: (item: RegisterExceptionItem, classification: BankClassification, applyToSimilar: boolean) => void
  onDocument: (item: RegisterExceptionItem) => void
  onInvoice: (item: RegisterExceptionItem, invoice: InvoiceOption) => void
  onReceipt: (item: RegisterExceptionItem, document: DocumentOption) => void
  onPayment: (item: RegisterExceptionItem, answer: PaymentAnswer) => void
}) {
  const choosing = kind === 'INVOICE_TO_CHOOSE' || kind === 'DOCUMENT_TO_CHOOSE' || kind === 'PAYMENT_UNKNOWN'
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const [similar, setSimilar] = useState(false)
  const open = (event: MouseEvent<HTMLElement>) => setAnchor(event.currentTarget)
  const choose = (classification: BankClassification) => {
    setAnchor(null)
    onClassify(item, classification, similar)
  }

  return (
    <div className="ac-exc">
      <div className="ac-exc__main">
        <span className="ac-exc__date">{formatDate(item.date)}</span>
        <span className={`ac-exc__amt${item.amount > 0 ? ' ac-exc__amt--in' : ''}`}>
          {item.amount > 0 ? '+' : '−'}
          {formatAmount(Math.abs(item.amount))}
        </span>
        <span className="ac-exc__details" title={item.bankDetails}>
          {item.reason || item.bankDetails}
        </span>
      </div>
      <div className="ac-exc__actions">
        {kind === 'INVOICE_TO_CHOOSE' &&
          item.invoices?.map((invoice) => (
            <Button key={invoice.eFacturaMessageId} size="sm" variant="secondary" disabled={busy} onClick={() => onInvoice(item, invoice)}>
              {[invoice.number, invoice.issueDate ? formatDate(invoice.issueDate) : null, formatAmount(invoice.due)].filter(Boolean).join(' · ')}
            </Button>
          ))}
        {kind === 'DOCUMENT_TO_CHOOSE' &&
          item.documents?.map((document) => (
            <Button key={document.ledgerEntryId} size="sm" variant="secondary" title={document.why} disabled={busy} onClick={() => onReceipt(item, document)}>
              {[document.merchant ?? document.label, formatDate(document.date)].join(' · ')}
            </Button>
          ))}
        {kind === 'PAYMENT_UNKNOWN' && <PaymentUnknownActions item={item} busy={busy} onAnswer={onPayment} />}
        {kind !== 'UNRECONCILED_PAYOUT' && kind !== 'MISSING_DOCUMENT' && !choosing && (
          <span className={item.proposal ? 'ac-text' : 'ac-text ac-muted'} style={{ marginRight: 8 }}>
            {item.proposal ? `Propunere: ${item.proposal.label}` : 'Fără propunere'}
          </span>
        )}
        {item.proposal && (
          <Button size="sm" variant="primary" disabled={busy} onClick={() => onClassify(item, item.proposal!.classification, false)}>
            Confirmă
          </Button>
        )}
        {item.proposal && item.canApplyToSimilar && (
          <Button size="sm" disabled={busy} onClick={() => onClassify(item, item.proposal!.classification, true)}>
            Aplică la toate similare
          </Button>
        )}
        {item.options.length > 0 && !choosing && (
          <Button size="sm" variant={item.proposal ? 'ghost' : 'secondary'} disabled={busy} onClick={open}>
            {item.proposal ? 'Schimbă' : 'Clasifică'}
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
    </div>
  )
}

/**
 * „RJIP: N de rezolvat” (spec registre §8): excepțiile anului grupate pe tip, fiecare cu propunerea de
 * clasificare și acțiunile ei. După fiecare rezolvare rândul dispare și contorul scade imediat.
 */
export function RegisterExceptionsDialog({
  pfaId,
  year,
  open,
  readOnly,
  onClose,
  onChanged,
}: {
  pfaId: string
  year: number
  open: boolean
  readOnly: boolean
  onClose: () => void
  onChanged: () => void
}) {
  const nav = useAccountingNav()
  const { busy, run } = useAction()
  const exceptions = useApi(() => (open ? accountingApi.registers.exceptions(pfaId, year) : Promise.resolve(null)), [pfaId, year, open])
  const [resolved, setResolved] = useState<Set<string>>(new Set())
  const data = exceptions.data ? without(exceptions.data, resolved) : null

  const classify = (item: RegisterExceptionItem, classification: BankClassification, applyToSimilar: boolean) =>
    run(
      item.ledgerEntryId,
      async () => {
        const result = await accountingApi.registers.classify(item.ledgerEntryId, { classification, applyToSimilar })
        setResolved((current) => new Set([...current, item.ledgerEntryId]))
        onChanged()
        // Regula a reclasificat și alte luni: lista se reîncarcă pentru rândurile similare.
        if (result.classified > 1) exceptions.reload()
      },
      applyToSimilar ? 'Clasificarea s-a aplicat tranzacțiilor similare.' : 'Tranzacția a fost clasificată.',
    )

  const linkInvoice = (item: RegisterExceptionItem, invoice: InvoiceOption) =>
    run(
      item.ledgerEntryId,
      async () => {
        await accountingApi.registers.linkInvoice(item.ledgerEntryId, invoice.eFacturaMessageId)
        setResolved((current) => new Set([...current, item.ledgerEntryId]))
        onChanged()
        // Factura aleasă nu mai e posibilă pentru celelalte plăți: lista se reîncarcă.
        exceptions.reload()
      },
      invoice.number ? `Plata a fost legată de factura ${invoice.number}.` : 'Plata a fost legată de factură.',
    )

  const linkReceipt = (item: RegisterExceptionItem, document: DocumentOption) =>
    run(
      item.ledgerEntryId,
      async () => {
        await accountingApi.registers.linkDocument(item.ledgerEntryId, document.ledgerEntryId)
        setResolved((current) => new Set([...current, item.ledgerEntryId]))
        onChanged()
        // Bonul ales nu mai e posibil pentru celelalte plăți: lista se reîncarcă.
        exceptions.reload()
      },
      'Plata a fost legată de bon.',
    )

  const answerPayment = (item: RegisterExceptionItem, answer: PaymentAnswer) =>
    run(
      item.ledgerEntryId,
      async () => {
        await accountingApi.ledger.confirmExpenseDocument(pfaId, item.expenseDocumentId ?? item.ledgerEntryId, {
          payment: answer.payment,
          ledgerEntryId: answer.ledgerEntryId,
          personalAmount: null,
          category: null,
          date: answer.date,
          total: answer.total,
        })
        setResolved((current) => new Set([...current, item.ledgerEntryId]))
        onChanged()
        // Plata aleasă nu mai e posibilă pentru celelalte documente: lista se reîncarcă.
        if (answer.payment === 'BANK') exceptions.reload()
      },
      answer.payment === 'BANK' ? 'Documentul a fost legat de plata din bancă.' : 'Plata documentului a fost trecută în registru.',
    )

  return (
    <Dialog open={open} onClose={onClose} title={data ? `RJIP ${year}: ${data.total} de rezolvat` : `RJIP ${year}`} width={900} footer={<Button onClick={onClose}>Închide</Button>}>
      <div className="ac-stack">
        <Note tone="accent">
          Clasifici aceleași tranzacții din „Încasări și plăți”. Încadrarea stabilește ce reprezintă banii și efectul în REF; pentru dată, sumă, categorie sau document folosește „Modifică”. Pentru TVA nerecuperabil achitat, folosește „Asociază D301” la plata bancară.
        </Note>
        {exceptions.error && <ErrorBlock message={exceptions.error} onRetry={exceptions.reload} />}
        {!data && !exceptions.error && <LoadingBlock />}
        {data && data.total === 0 && <EmptyText>Nimic de rezolvat.</EmptyText>}
        {data && readOnly && data.total > 0 && <Note tone="accent">Dosar inactiv: doar consultare.</Note>}
        {data?.groups.map((group) => (
          <section key={group.kind} aria-label={group.label} className="ac-group">
            <h3>
              {group.label} ({group.items.length})
            </h3>
            {group.items.map((item) => (
              <ExceptionRow
                key={item.ledgerEntryId}
                item={readOnly ? { ...item, proposal: item.proposal, options: [], canApplyToSimilar: false } : item}
                kind={group.kind}
                busy={busy !== null || readOnly}
                onClassify={classify}
                onInvoice={linkInvoice}
                onReceipt={linkReceipt}
                onPayment={answerPayment}
                onDocument={() => {
                  onClose()
                  nav.openPfa(pfaId, 'banca')
                }}
              />
            ))}
          </section>
        ))}
      </div>
    </Dialog>
  )
}
