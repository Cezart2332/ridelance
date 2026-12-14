import { useCallback, useEffect, useMemo, useState } from 'react'
import { LuArrowLeftRight, LuCamera, LuChevronDown, LuLink2 } from 'react-icons/lu'

import { clientLedgerService, type ClientTransaction, type ClientTransactions, type ClientTransactionState } from '../../../../services/clientLedger.service'
import type { ExpenseDocumentUploadResult, ExpensePaymentChoice } from '../../../../shared/accounting/api/types'
import { getErrorMessage } from '../../../../utils/errorHandler'
import { Button, Check, Dialog, Empty, FilePick, Loading, Money, MonthStepper, Note, Page, PageHeader, Segmented, Status, type Tone } from '../../pfa-ui'

const STATE: Record<ClientTransactionState, { label: string; tone: Tone }> = {
  DOCUMENT_MISSING: { label: 'Document lipsă', tone: 'warn' },
  INVOICE_FOUND: { label: 'Factură găsită', tone: 'pos' },
  DOCUMENT_ATTACHED: { label: 'Document atașat', tone: 'pos' },
  NEEDS_REVIEW: { label: 'De verificat', tone: 'warn' },
  PAYOUT_PENDING: { label: 'Payout în reconciliere', tone: 'neutral' },
  PAYOUT_RECONCILED: { label: 'Payout reconciliat', tone: 'pos' },
  TRANSFER: { label: 'Transfer', tone: 'neutral' },
  TAX: { label: 'Taxe ANAF', tone: 'neutral' },
  INCOME: { label: 'Încasare', tone: 'pos' },
  CORRECTION: { label: 'Corecție', tone: 'neutral' },
}
const ATTENTION: ClientTransactionState[] = ['DOCUMENT_MISSING', 'NEEDS_REVIEW']
const PAYMENT_LABEL: Record<ClientTransaction['paymentMethod'], string> = { BANK: 'Bancă', CASH: 'Numerar', MANUAL: 'Card / cont neconectat' }

const iso = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const dayHeading = (value: string) => new Date(`${value}T00:00:00`).toLocaleDateString('ro-RO', { weekday: 'long', day: 'numeric', month: 'long' })
const dayShort = (value: string) => new Date(`${value}T00:00:00`).toLocaleDateString('ro-RO', { day: '2-digit', month: 'short' })

/** Bancă și numerar, zi cu zi: ce a identificat contabilitatea și ce document mai lipsește. */
export function TransactionsPage() {
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  const [data, setData] = useState<ClientTransactions | null>(null)
  const [error, setError] = useState('')
  const [uploading, setUploading] = useState(false)
  const [receipt, setReceipt] = useState<{ upload: ExpenseDocumentUploadResult; ledgerEntryId: string | null } | null>(null)
  const [target, setTarget] = useState<string | null>(null)
  const [filter, setFilter] = useState<'all' | 'attention'>('all')

  const load = useCallback(() => {
    const from = iso(month)
    const to = iso(new Date(month.getFullYear(), month.getMonth() + 1, 0))
    return clientLedgerService
      .transactions(from, to)
      .then((result) => {
        setData(result)
        setError('')
      })
      .catch((err) => setError(getErrorMessage(err, 'Nu am putut încărca tranzacțiile.')))
  }, [month])

  useEffect(() => {
    void load()
  }, [load])

  const uploaded = async (file: File) => {
    setUploading(true)
    setError('')
    try {
      setReceipt({ upload: await clientLedgerService.uploadReceipt(file), ledgerEntryId: target })
    } catch (err) {
      setError(getErrorMessage(err, 'Bonul nu a putut fi încărcat.'))
    } finally {
      setUploading(false)
    }
  }

  const resolve = async (id: string, accept: boolean) => {
    try {
      await clientLedgerService.resolveProposal(id, accept)
      await load()
    } catch (err) {
      setError(getErrorMessage(err, 'Asocierea nu a putut fi salvată.'))
    }
  }

  const rows = useMemo(() => (data?.rows ?? []).filter((row) => filter === 'all' || ATTENTION.includes(row.state)), [data, filter])
  const days = useMemo(() => {
    const map = new Map<string, ClientTransaction[]>()
    for (const row of rows) map.set(row.date, [...(map.get(row.date) ?? []), row])
    return [...map.entries()]
  }, [rows])
  const totals = useMemo(() => {
    const all = data?.rows ?? []
    return { in: all.filter((r) => r.amount > 0).reduce((s, r) => s + r.amount, 0), out: all.filter((r) => r.amount < 0).reduce((s, r) => s + r.amount, 0) }
  }, [data])

  return (
    <FilePick accept="image/*,application/pdf" onFile={(file) => void uploaded(file)} disabled={uploading}>
      {(pick) => (
        <Page>
          <PageHeader
            title="Încasări și plăți"
            actions={
              <Button
                variant="primary"
                icon={LuCamera}
                loading={uploading}
                onClick={() => {
                  setTarget(null)
                  pick()
                }}
              >
                Adaugă bon
              </Button>
            }
          />

          <div className="p-row p-row--wrap" style={{ gap: 10 }}>
            <MonthStepper month={month} onChange={setMonth} />
            <Segmented
              label="Filtru"
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'all', label: 'Toate' },
                { value: 'attention', label: `De rezolvat${data?.attentionCount ? ` · ${data.attentionCount}` : ''}` },
              ]}
            />
            <span className="p-spacer" />
            {data && (
              <div className="p-row p-small" style={{ gap: 16 }}>
                <span className="p-muted">
                  Intrări <Money value={totals.in} className="p-pos" />
                </span>
                <span className="p-muted">
                  Ieșiri <Money value={totals.out} />
                </span>
              </div>
            )}
          </div>

          {error && <Note tone="neg">{error}</Note>}
          {(data?.incomeAttentionCount ?? 0) > 0 && <Note tone="warn">{data!.incomeAttentionCount === 1 ? "O încasare de identificat." : `${data!.incomeAttentionCount} încasări de identificat.`}</Note>}

          {data?.proposals?.map((proposal) => (
            <Note
              key={proposal.id}
              icon={LuLink2}
              title="Am găsit plata acestui bon în cont"
              actions={
                <>
                  <Button size="sm" variant="primary" onClick={() => void resolve(proposal.id, true)}>Asociază</Button>
                  <Button size="sm" variant="ghost" onClick={() => void resolve(proposal.id, false)}>Nu e același</Button>
                </>
              }
            >
              {proposal.entry.counterparty ?? proposal.entry.description} · <Money value={proposal.transaction.amount} signed /> · {proposal.transaction.date ? dayShort(proposal.transaction.date) : ''}
            </Note>
          ))}

          <section className="p-card p-card--flush">
            {!data ? (
              <Loading />
            ) : days.length === 0 ? (
              <Empty icon={LuArrowLeftRight} title={filter === 'attention' ? 'Nimic de rezolvat' : 'Nicio tranzacție în luna aceasta'} />
            ) : (
              days.map(([day, items]) => (
                <div key={day}>
                  <div className="p-row p-row--between p-xs" style={{ padding: '8px 16px', background: 'var(--surface-2)', borderTop: '1px solid var(--line)', borderBottom: '1px solid var(--line)', marginTop: -1 }}>
                    <span className="p-strong p-muted" style={{ textTransform: 'capitalize' }}>{dayHeading(day)}</span>
                    <Money value={items.reduce((s, r) => s + r.amount, 0)} signed className="p-muted" />
                  </div>
                  <ul className="p-list">
                    {items.map((row) => (
                      <TransactionRow
                        key={row.id}
                        row={row}
                        busy={uploading}
                        onAttach={(id) => {
                          setTarget(id)
                          pick()
                        }}
                      />
                    ))}
                  </ul>
                </div>
              ))
            )}
          </section>

          {receipt && (
            <ReceiptDialog
              upload={receipt.upload}
              ledgerEntryId={receipt.ledgerEntryId}
              onClose={() => setReceipt(null)}
              onSaved={() => {
                setReceipt(null)
                void load()
              }}
            />
          )}
        </Page>
      )}
    </FilePick>
  )
}

function TransactionRow({ row, onAttach, busy }: { row: ClientTransaction; onAttach: (ledgerEntryId: string) => void; busy: boolean }) {
  const state = STATE[row.state]
  const [open, setOpen] = useState(false)
  return (
    <li className="p-item--wrap" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 0, padding: 0 }}>
      <div
        className="p-row"
        role="button"
        tabIndex={0}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            setOpen((v) => !v)
          }
        }}
        style={{ padding: '11px 16px', gap: 12, cursor: 'pointer', flexWrap: 'wrap' }}
      >
        <div className="p-item__main" style={{ flex: '1 1 200px' }}>
          <div className="p-item__title">{row.title}</div>
          <div className="p-item__sub">{PAYMENT_LABEL[row.paymentMethod]}{row.detail ? ` · ${row.detail}` : ''}</div>
        </div>
        <Status tone={state.tone}>{state.label}</Status>
        {row.ledgerEntryId && (
          <Button
            size="sm"
            disabled={busy}
            onClick={(event) => {
              event.stopPropagation()
              onAttach(row.ledgerEntryId!)
            }}
          >
            Atașează bon
          </Button>
        )}
        <Money value={row.amount} signed className={row.amount > 0 ? 'p-pos' : undefined} style={{ minWidth: 96, textAlign: 'right' }} />
        <LuChevronDown aria-hidden style={{ width: 15, height: 15, color: 'var(--ink-3)', transform: open ? 'rotate(180deg)' : undefined, transition: 'transform 150ms' }} />
      </div>
      {open && (
        <div className="p-small p-muted" style={{ padding: '0 16px 12px', overflowWrap: 'anywhere' }}>
          {new Date(`${row.date}T00:00:00`).toLocaleDateString('ro-RO')} · {PAYMENT_LABEL[row.paymentMethod]}
          {row.detail && <div style={{ color: 'var(--ink)', marginTop: 4 }}>{row.detail}</div>}
        </div>
      )}
    </li>
  )
}

function ReceiptDialog({ upload, ledgerEntryId, onClose, onSaved }: { upload: ExpenseDocumentUploadResult; ledgerEntryId: string | null; onClose: () => void; onSaved: () => void }) {
  const { extracted, proposedMatch } = upload
  const [lines, setLines] = useState(extracted.lines ?? [])
  // Ce scrie pe bon („CARD” / „NUMERAR”) e răspunsul preselectat; utilizatorul îl poate schimba.
  const fromReceipt: ExpensePaymentChoice | '' =
    extracted.paymentOnReceipt === 'NUMERAR' ? 'CASH' : extracted.paymentOnReceipt === 'CARD' ? (proposedMatch ? 'BANK' : 'MANUAL') : ''
  const [payment, setPayment] = useState<ExpensePaymentChoice | ''>(ledgerEntryId ? 'BANK' : fromReceipt)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const bankEntryId = ledgerEntryId ?? proposedMatch?.id ?? null
  const personal = Math.min(lines.filter((line) => line.personal).reduce((sum, line) => sum + (line.amount ?? 0), 0), extracted.total ?? 0)

  const save = async () => {
    if (!payment) return
    setSaving(true)
    setError('')
    try {
      await clientLedgerService.confirmReceipt(upload.expenseDocumentId, payment, payment === 'BANK' ? bankEntryId : null, Math.round(personal * 100) / 100)
      onSaved()
    } catch (err) {
      setError(getErrorMessage(err, 'Bonul nu a putut fi salvat.'))
    } finally {
      setSaving(false)
    }
  }

  const options: Array<{ value: ExpensePaymentChoice; label: string }> = [
    ...(proposedMatch ? [{ value: 'BANK' as const, label: `Din cont · ${dayShort(proposedMatch.date)}` }] : []),
    { value: 'CASH', label: 'Numerar' },
    { value: 'MANUAL', label: 'Card sau cont neconectat' },
  ]

  return (
    <Dialog
      open
      onClose={saving ? () => {} : onClose}
      title={extracted.merchant ?? 'Bon'}
      width={440}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>Renunță</Button>
          <Button variant="primary" loading={saving} onClick={() => void save()} disabled={!payment || extracted.total === null}>Salvează</Button>
        </>
      }
    >
      <div className="p-row p-row--between">
        <span className="p-muted">{extracted.date ? dayShort(extracted.date) : 'Data necitită'}</span>
        {extracted.total !== null ? <Money value={-extracted.total} className="p-figure p-figure--sm" /> : <span className="p-warn">Total necitit</span>}
      </div>
      {!extracted.beneficiaryCui && <Note>Cere CUI-ul PFA pe bon.</Note>}
      {(extracted.issues?.length ?? 0) > 0 && <Note tone="warn">{extracted.issues!.join(' ')}</Note>}
      {lines.length > 1 && (
        <div className="p-field">
          <span className="p-field__label">Ce e personal</span>
          {lines.map((line, index) => (
            <Check key={`${line.name}-${index}`} checked={line.personal} onChange={(checked) => setLines(lines.map((item, i) => (i === index ? { ...item, personal: checked } : item)))}>
              {line.name}
              {line.amount !== null && <span className="p-muted"> · {line.amount.toLocaleString('ro-RO', { minimumFractionDigits: 2 })} lei</span>}
            </Check>
          ))}
        </div>
      )}
      {!ledgerEntryId && (
        <div className="p-field">
          <span className="p-field__label">Cum ai plătit?</span>
          <div className="p-stack p-stack--sm" role="radiogroup">
            {options.map((option) => (
              <label key={option.value} className="p-check">
                <input type="radio" name="payment" checked={payment === option.value} onChange={() => setPayment(option.value)} />
                <span>{option.label}</span>
              </label>
            ))}
          </div>
        </div>
      )}
      {error && <Note tone="neg">{error}</Note>}
    </Dialog>
  )
}
