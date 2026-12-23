import { Fragment, useRef, useState } from 'react'
import { LuChevronDown, LuFileText, LuLock, LuPaperclip, LuTrash2, LuTriangleAlert } from 'react-icons/lu'

import { Badge, Button, Dialog, IconButton, Note, Pagination, Segmented, Switch } from '../../../../components/dashboard/pfa-ui'
import { AddExpenseDialog } from '../../../../components/dashboard/sections/accounting/AddExpenseDialog'
import { DocumentRejectDialog } from '../../../../components/dashboard/sections/admin/DocumentRejectDialog'
import type { DocumentSummary } from '../../../../services/document.service'
import { expenseService, type DeductibleExpense } from '../../../../services/expense.service'
import { accountingApi, accountingApiMode } from '../../api/accountingApi'
import {
  LEDGER_SOURCES,
  LEDGER_TRANSACTION_TYPES,
  type LedgerEntry,
  type LedgerQuery,
  type LedgerSource,
  type LedgerTransactionType,
  type LedgerView,
  type ZReportUploadResult,
} from '../../api/types'
import { EMPTY, formatAmount, formatDate, formatDateTime, formatLei, formatRate } from '../../format'
import {
  DEDUCTIBILITY_TYPE_LABEL,
  LEDGER_ENTRY_STATUS,
  LEDGER_SOURCE_LABEL,
  LEDGER_TRANSACTION_TYPE_LABEL,
  PAYMENT_METHOD_LABEL,
  REGISTER_EXCEPTION_LABEL,
} from '../../statusLabels'
import { AccountingBadge, EmptyText, ErrorBlock, LoadingBlock, ReasonDialog, SelectField } from '../components'
import { useAction, useNotify } from '../notify'
import { actionLabel, auditValue, changedFields } from '../pfa/auditLabels'
import type { DossierTabProps } from '../pfa/PfaDossierView'
import { useApi } from '../useApi'
import { LedgerEntryForm } from '../ledger/LedgerEntryForm'
import { emptyLedgerForm, ledgerFormFrom, ledgerFormValues, type LedgerFormValues } from '../ledger/ledgerForm'
import { D301PaymentDialog } from '../ledger/D301PaymentDialog'
import { DocumentsToLink } from './DocumentsToLink'
import { RemoveDuplicateDialog, type Removal } from './Duplicates'
import { duplicateText } from './duplicateText'
import { isRejected, isVerified, isWaiting, paymentsFor, type PaymentRow } from './expenseLinks'
import { LinkDocumentDialog } from './LinkDocumentDialog'
import { openExpenseFile } from './openExpenseFile'
import { paymentToLink, rejectDocument, useExpenseDocuments } from './useExpenseDocuments'
import { DateField } from '../../../../components/common/DateField'

const PAGE_SIZE = 25

const EMPTY_VIEW: Record<LedgerView, string> = {
  UNLINKED: 'Nicio cheltuială fără document.',
  LINKED: 'Nicio cheltuială cu document.',
  OTHER: 'Nicio altă mișcare.',
}

/** Ce se modifică din fișa documentului: cu sau fără plata deja aleasă. */
interface Review {
  expense?: DeductibleExpense
  payment?: PaymentRow
}

type EntryDialog = { mode: 'edit' | 'correction'; entry: LedgerEntry } | { mode: 'manual' } | null

/** QA 8: „Verifică” confirmă o clasificare; încasarea neidentificată și propunerea se clasifică întâi (RJIP → de rezolvat). */
const needsClassification = (entry: LedgerEntry) =>
  entry.exception === 'UNIDENTIFIED_INCOME' || entry.exception === 'UNCLASSIFIED_PAYMENT' || entry.exception === 'TRANSFER_TO_CONFIRM' || entry.exception === 'DOCUMENT_TO_REVIEW'

/** Documentul asociat cere aprobarea doar cât timp plata nu e luată în calcul. */
const awaitsApproval = (entry: LedgerEntry, expense: DeductibleExpense | undefined) =>
  expense !== undefined && !isVerified(expense) && !isRejected(expense) && entry.reconciliationStatus === 'NEEDS_REVIEW'

const short = (text: string) => (text.length > 80 ? `${text.slice(0, 80).trimEnd()}…` : text)

const inRange = (entry: LedgerEntry, range: { from: string; to: string }) => (!range.from || entry.date >= range.from) && (!range.to || entry.date <= range.to)

/** Fișierul din spatele unei plăți: documentul încărcat sau factura din SPV. */
function fileOf(entry: LedgerEntry, expense: DeductibleExpense | undefined) {
  if (entry.sourceDocumentId) return { kind: 'DOCUMENT' as const, sourceId: entry.sourceDocumentId, fileName: expense?.originalFileName ?? entry.documentLabel }
  if (entry.eFacturaMessageId) return { kind: 'E_FACTURA' as const, sourceId: entry.eFacturaMessageId, fileName: null }
  return null
}

/** Detaliile unui rând: documentul justificativ, calculul deductibilității și auditul. */
function EntryDetails({
  entry,
  categoryLabel,
  expense,
  onReview,
  onReject,
}: {
  entry: LedgerEntry
  categoryLabel: string | null
  /** Fișa documentului atașat, când a fost încărcat ca cheltuială. */
  expense?: DeductibleExpense
  onReview?: () => void
  onReject?: () => void
}) {
  const audit = useApi(() => accountingApi.pfas.getAudit(entry.pfaId, { entity: 'LedgerEntry' }), [entry.pfaId, entry.id, entry.rowVersion])
  const entries = (audit.data ?? []).filter((item) => item.entityId === entry.id)
  const rule = entry.deductibilityRule

  return (
    <div className="ac-entrydetails">
      <div className="ac-stack ac-stack--sm">
        <h4 className="ac-subtitle">Document justificativ</h4>
        <span>{entry.documentLabel}</span>
        <span className="ac-caption">
          {entry.sourceDocumentId || entry.eFacturaMessageId ? 'Document atașat' : 'Fără document atașat'}
        </span>
        {entry.invoiceSummary && <span>{entry.invoiceSummary}</span>}
        {entry.supplierActivity && <span className="ac-caption">Firma: {entry.supplierActivity}</span>}
        <span className="ac-caption">{entry.description}</span>
        {expense && onReview && onReject && (
          <span className="ac-row">
            <Button size="sm" onClick={onReview}>
              Verifică documentul
            </Button>
            <Button size="sm" variant="ghost" className="p-neg" onClick={onReject}>
              Respinge documentul
            </Button>
          </span>
        )}
      </div>
      <div className="ac-stack ac-stack--sm">
        <h4 className="ac-subtitle">Deductibilitate</h4>
        {entry.transactionType !== 'EXPENSE' ? (
          <span className="ac-muted">Nu e cheltuială.</span>
        ) : entry.refDeductibleAmount === 0 && (entry.deductibleAmount ?? 0) !== 0 ? (
          <span className="ac-muted">0 lei în REF: {entry.reviewReason ?? 'lipsește documentul justificativ.'}</span>
        ) : entry.deductibilityType === 'ANNUAL_LIMIT' ? (
          <span className="ac-num">
            {formatAmount(entry.refDeductibleAmount ?? 0)} din {formatAmount(entry.deductibleAmount ?? 0)} · max. 2% pe an
          </span>
        ) : entry.deductiblePercent !== null && entry.deductibleAmount !== null ? (
          <>
            <span className="ac-num">
              {formatAmount(Math.abs(entry.amount))} × {formatRate(entry.deductiblePercent)} = {formatAmount(entry.deductibleAmount)}
            </span>
            <span className="ac-caption">
              {categoryLabel ?? entry.category}
              {rule?.settingKey === 'vehicle_deductibility'
                ? ` · setarea „deductibilitate cheltuieli auto” valabilă de la ${formatDate(rule.validFrom)}`
                : rule
                  ? ` · regula categoriei, valabilă de la ${formatDate(rule.validFrom)}`
                  : ''}
            </span>
          </>
        ) : (
          <span className="ac-muted">
            {entry.deductibilityType === 'SPECIAL_RULE'
              ? 'Regim special (DE CONFIRMAT): nu se aplică procentul auto.'
              : entry.category
                ? 'Lipsește setarea de deductibilitate valabilă la data cheltuielii.'
                : 'Neclasificată: alege categoria.'}
          </span>
        )}
      </div>
      <div className="ac-stack ac-stack--sm">
        <h4 className="ac-subtitle">Audit</h4>
        {entries.length === 0 ? (
          <span className="ac-muted">{audit.data ? 'Nicio modificare manuală.' : 'Se încarcă…'}</span>
        ) : (
          entries.map((item) => (
            <div key={item.id} className="ac-entrydetails__audit">
              <strong>
                {formatDateTime(item.at)} · {actionLabel(item.action)} · {item.user.name}
              </strong>
              {item.reason && <span className="ac-muted">Motiv: {item.reason}</span>}
              {/* La creare tot rândul e „nou”: valorile se văd deja în tabel. */}
              {(item.before ? changedFields(item.before, item.after) : [])
                .filter((field) => !['rowVersion', 'deductibleAmount', 'deductibilityRule', 'accountingPeriod'].includes(field))
                .map((field) => (
                  <span key={field} className="ac-muted" style={{ overflowWrap: 'anywhere' }}>
                    {field}: {auditValue(item.before?.[field])} → {auditValue(item.after?.[field])}
                  </span>
                ))}
            </div>
          ))
        )}
      </div>
    </div>
  )
}

/**
 * Tabul „Cheltuieli”: plățile fără document, documentele care așteaptă plata, plățile asociate și restul
 * mișcărilor (încasări, transferuri, impozite), din bancă și din numerar, câte una pe ecran.
 */
export function ExpensesTab({ summary, onSummaryChanged, period, initialView = 'UNLINKED' }: DossierTabProps & { period?: string; initialView?: LedgerView }) {
  const notify = useNotify()
  const { busy, run } = useAction()
  const readOnly = summary.readOnly
  const [view, setView] = useState<LedgerView>(initialView)
  /** Tabul „De rezolvat”: documentele fără plată, în locul listei de mișcări. */
  const [resolving, setResolving] = useState(false)
  const [filters, setFilters] = useState<{ from: string; to: string; source: LedgerSource | ''; type: LedgerTransactionType | ''; onlyReview: boolean }>({
    from: period ? `${period}-01` : '',
    to: period ? `${period}-${String(new Date(Number(period.slice(0, 4)), Number(period.slice(5)), 0).getDate()).padStart(2, '0')}` : '',
    source: '',
    type: '',
    onlyReview: false,
  })
  const [page, setPage] = useState(0)
  const [open, setOpen] = useState<string | null>(null)
  const [dialog, setDialog] = useState<EntryDialog>(null)
  const [vatPayment, setVatPayment] = useState<LedgerEntry | null>(null)
  const [importNotes, setImportNotes] = useState<string[] | null>(null)
  const [form, setForm] = useState<LedgerFormValues>(emptyLedgerForm(''))
  const [linking, setLinking] = useState<LedgerEntry | null>(null)
  const [review, setReview] = useState<Review | null>(null)
  const [rejecting, setRejecting] = useState<DeductibleExpense | null>(null)
  const [removing, setRemoving] = useState<Removal | null>(null)
  const [zReport, setZReport] = useState<ZReportUploadResult | null>(null)
  const zInput = useRef<HTMLInputElement>(null)

  const query: LedgerQuery = {
    from: filters.from || undefined,
    to: filters.to || undefined,
    source: filters.source || undefined,
    type: (view === 'OTHER' && filters.type) || undefined,
    status: filters.onlyReview ? 'NEEDS_REVIEW' : undefined,
    view,
    page: page + 1,
    pageSize: PAGE_SIZE,
  }
  const ledger = useApi(() => accountingApi.ledger.list(summary.id, query), [summary.id, JSON.stringify(query)])
  // Plățile fără document, din toate lunile: bonul din august poate fi plătit în septembrie.
  const unlinked = useApi(() => accountingApi.ledger.list(summary.id, { view: 'UNLINKED', pageSize: 200 }), [summary.id])
  const documents = useExpenseDocuments(summary.id)
  const expenseOf = new Map(documents.expenses.filter((item) => item.ledgerEntryId).map((item) => [item.ledgerEntryId!, item]))
  const rejected = documents.expenses.filter(
    (item) => isRejected(item) && !item.ledgerEntryId && (!period || `${item.year}-${String(item.month).padStart(2, '0')}` === period),
  )
  const waiting = (unlinked.data?.items ?? []).filter((entry) => inRange(entry, filters)).length
  // Bonul care își așteaptă plata nu cere nimic până nu apare una de ales.
  const unsolved = documents.open.filter((document) => !isWaiting(document) || paymentsFor(document, unlinked.data?.items ?? []).length > 0).length
  const categories = useApi(() => accountingApi.rules.expenseCategories.list(), [])
  const categoryLabel = (code: string | null) => categories.data?.find((item) => item.category === code)?.label ?? code
  const cashActive = summary.cash.status === 'ACTIVE'

  const setFilter = (next: Partial<typeof filters>) => {
    setFilters((current) => ({ ...current, ...next }))
    setPage(0)
  }

  const changed = () => {
    ledger.reload()
    unlinked.reload()
    documents.reload()
    onSummaryChanged()
  }

  const openDialog = (next: EntryDialog) => {
    setForm(next && 'entry' in next ? ledgerFormFrom(next.entry) : emptyLedgerForm(new Date().toISOString().slice(0, 10)))
    setDialog(next)
  }

  const submitDialog = async (reason: string) => {
    const values = ledgerFormValues(form)
    if (!values) throw new Error('Suma nu e validă.')
    if (dialog?.mode === 'manual') {
      await accountingApi.ledger.createManual(summary.id, { ...values, reason })
      notify('Tranzacția a fost adăugată.', 'success')
    } else if (dialog?.mode === 'edit') {
      await accountingApi.ledger.update(dialog.entry.id, { fields: values, reason })
      notify('Tranzacția a fost modificată.', 'success')
    } else if (dialog?.mode === 'correction') {
      const correction = await accountingApi.periods.createCorrection(summary.id, dialog.entry.accountingPeriod, {
        ledgerEntryId: dialog.entry.id,
        change: values,
        reason,
      })
      notify(
        correction.stornoEntryId ? 'Tranzacția a fost stornată și corectată în luna curentă.' : 'Corecția controlată a fost înregistrată.',
        'success',
      )
    }
    changed()
  }

  /** Banca, platformele și facturile din SPV, apoi potrivirea automată a documentelor. */
  const sync = async () => {
    if (accountingApiMode === 'mock') return (await accountingApi.ledger.import(summary.id)).flatMap((item) => item.notes)
    return expenseService.syncSources(summary.id)
  }

  const reject = async (item: DeductibleExpense, note: string) => {
    const done = await run('reject', () => rejectDocument(item, note), 'Documentul a fost respins. Clientul vede motivul.')
    if (done) changed()
    return done
  }

  const removeEntry = (entry: LedgerEntry) =>
    setRemoving({
      documentId: entry.sourceDocumentId,
      label: [formatDate(entry.date), formatLei(Math.abs(entry.amount)), entry.counterparty ?? entry.documentLabel].join(' · '),
      original: entry.duplicate!,
      remove: () => accountingApi.ledger.removeDuplicateEntry(entry.id),
    })

  const uploadZ = (file: File) =>
    run('z', async () => {
      const result = await accountingApi.ledger.uploadZReport(summary.id, file)
      setZReport(result)
      changed()
    })

  const data = ledger.data
  const formValid = ledgerFormValues(form) !== null && form.description.trim() !== '' && form.date !== ''

  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1
  const canPayD301 = (entry: LedgerEntry) =>
    !entry.closedPeriodFlag &&
    entry.source === 'BANK' &&
    entry.amount < 0 &&
    !entry.settlementGroupId &&
    ['TAX', 'OTHER', 'EXPENSE'].includes(entry.transactionType) &&
    (entry.transactionType === 'TAX' ||
      entry.proposedClassification === 'TAX_PAYMENT' ||
      entry.category === 'NON_RECOVERABLE_VAT' ||
      /anaf|trezorer|d301/i.test(`${entry.counterparty ?? ''} ${entry.description}`))

  return (
    <div className="ac-stack ac-stack--lg">
      <section className="ac-card">
        <div className="ac-stack">
          <div className="ac-row ac-row--lg" style={{ alignItems: 'flex-end' }}>
            <DateField label="De la" value={filters.from} onChange={(value) => setFilter({ from: value })} />
            <DateField label="Până la" value={filters.to} onChange={(value) => setFilter({ to: value })} />
            <div style={{ minWidth: 160 }}>
              <SelectField
                label="Sursă"
                value={filters.source}
                onChange={(value: LedgerSource | '') => setFilter({ source: value })}
                options={[{ value: '' as const, label: 'Toate' }, ...LEDGER_SOURCES.map((source) => ({ value: source, label: LEDGER_SOURCE_LABEL[source] }))]}
              />
            </div>
            {view === 'OTHER' && (
              <div style={{ minWidth: 160 }}>
                <SelectField
                  label="Tip"
                  value={filters.type}
                  onChange={(value: LedgerTransactionType | '') => setFilter({ type: value })}
                  options={[{ value: '' as const, label: 'Toate' }, ...LEDGER_TRANSACTION_TYPES.filter((type) => type !== 'EXPENSE').map((type) => ({ value: type, label: LEDGER_TRANSACTION_TYPE_LABEL[type] }))]}
                />
              </div>
            )}
            <span className="ac-switchrow" style={{ paddingBottom: 8 }}>
              <Switch checked={filters.onlyReview} onChange={(checked) => setFilter({ onlyReview: checked })} label="Doar de verificat" />
              Doar de verificat
            </span>
          </div>
          {!readOnly && (
            <div className="ac-row">
              <Button variant="primary" onClick={() => setReview({})}>
                Adaugă document
              </Button>
              <Button onClick={() => openDialog({ mode: 'manual' })}>Adaugă fără document</Button>
              <Button
                disabled={busy !== null}
                loading={busy === 'import'}
                onClick={() =>
                  run(
                    'import',
                    async () => {
                      setImportNotes(await sync())
                      changed()
                    },
                    'Sursele au fost sincronizate; verifică rezultatul reconcilierii.',
                  )
                }
              >
                Sincronizează banca și ANAF
              </Button>
              {cashActive && (
                <Button disabled={busy !== null} loading={busy === 'z'} onClick={() => zInput.current?.click()}>
                  Încarcă raport Z
                </Button>
              )}
              <input
                ref={zInput}
                hidden
                type="file"
                accept="application/pdf,.pdf,image/*"
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  event.target.value = ''
                  if (file) void uploadZ(file)
                }}
              />
            </div>
          )}
        </div>
      </section>

      {importNotes !== null &&
        (importNotes.length === 0 ? (
          <Note tone="pos">Sincronizarea s-a încheiat fără observații. Verifică tranzacțiile și registrele.</Note>
        ) : (
          <Note tone="warn" title="Observații la reconciliere">
            <div className="ac-stack ac-stack--sm">
              {importNotes.map((note, index) => (
                <span key={index}>{note}</span>
              ))}
            </div>
          </Note>
        ))}

      <section className="ac-surface">
        <div className="ac-toolbar ac-toolbar--split">
          <Segmented
            label="Cheltuieli"
            value={resolving ? 'TODO' : view}
            onChange={(next: LedgerView | 'TODO') => {
              setResolving(next === 'TODO')
              if (next === 'TODO') return
              setView(next)
              setPage(0)
              setOpen(null)
            }}
            options={[
              { value: 'UNLINKED', label: waiting > 0 ? `Neasociate (${waiting})` : 'Neasociate' },
              { value: 'TODO', label: unsolved > 0 ? `De rezolvat (${unsolved})` : 'De rezolvat' },
              { value: 'LINKED', label: 'Asociate' },
              { value: 'OTHER', label: 'Alte mișcări' },
            ]}
          />
        </div>
        {documents.error && <ErrorBlock message={documents.error} onRetry={documents.reload} />}
        {resolving && !documents.data && !documents.error && <LoadingBlock />}
        {resolving && documents.data && (
          <DocumentsToLink
            pfaId={summary.id}
            documents={documents.open}
            rejected={rejected}
            payments={unlinked.data?.items ?? []}
            readOnly={readOnly}
            onChanged={changed}
            onReview={(expense, payment) => setReview({ expense, payment })}
            onReject={setRejecting}
            onRemove={(document) =>
              setRemoving({
                documentId: document.sourceId,
                label: [document.date && formatDate(document.date), document.amount !== null && formatLei(document.amount), document.supplier ?? document.fileName].filter(Boolean).join(' · '),
                original: document.duplicate!,
                remove: () => accountingApi.ledger.removeDuplicateDocument(summary.id, document.sourceId),
              })
            }
          />
        )}
        {!resolving && ledger.error && <ErrorBlock message={ledger.error} onRetry={ledger.reload} />}
        {!resolving && !data && !ledger.error && <LoadingBlock />}
        {!resolving && data && data.items.length === 0 && <EmptyText>{EMPTY_VIEW[view]}</EmptyText>}
        {!resolving && data && data.items.length > 0 && (
          <>
            <div className="ac-tablewrap ac-tablewrap--flat" style={{ opacity: ledger.loading ? 0.6 : 1 }}>
              <table className="p-table ac-table--dense" style={{ minWidth: 860 }}>
                <thead>
                  <tr>
                    <th style={{ width: 40 }} />
                    <th>Dată</th>
                    <th>{view === 'OTHER' ? 'Mișcare' : 'Cheltuială'}</th>
                    {view !== 'UNLINKED' && <th>Document</th>}
                    <th>Metodă</th>
                    <th className="p-r">Sumă</th>
                    <th className="p-r">Deductibil</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((entry) => {
                    const expanded = open === entry.id
                    const locked = entry.status === 'LOCKED'
                    const expense = expenseOf.get(entry.id)
                    const file = fileOf(entry, expense)
                    return (
                      <Fragment key={entry.id}>
                        <tr>
                          <td>
                            <IconButton
                              icon={LuChevronDown}
                              size="sm"
                              className="ac-expand"
                              aria-expanded={expanded}
                              label={expanded ? 'Ascunde detaliile' : 'Arată detaliile'}
                              onClick={() => setOpen(expanded ? null : entry.id)}
                            />
                          </td>
                          <td className="ac-nowrap">
                            <span className="ac-row" style={{ gap: 4, flexWrap: 'nowrap' }}>
                              {locked && (
                                <span title="Lună închisă" className="ac-muted" style={{ display: 'inline-flex' }}>
                                  <LuLock aria-label="Lună închisă" />
                                </span>
                              )}
                              {formatDate(entry.date)}
                            </span>
                          </td>
                          <td>
                            {/* QA 1: aceeași explicație ca RJIP; textul băncii doar ca detaliu. */}
                            <span
                              className="ac-row"
                              style={{ gap: 4, flexWrap: 'nowrap' }}
                              title={entry.explanation && entry.explanation !== entry.description ? entry.description : undefined}
                            >
                              {entry.exception && <LuTriangleAlert style={{ color: 'var(--warn)', flexShrink: 0 }} aria-label={REGISTER_EXCEPTION_LABEL[entry.exception]} />}
                              <span>{entry.explanation ?? entry.description}</span>
                            </span>
                            {/* Furnizorul, dacă explicația nu-l numește deja; la celelalte mișcări și felul lor. */}
                            <span className="ac-caption">
                              {[
                                view === 'OTHER' && LEDGER_TRANSACTION_TYPE_LABEL[entry.transactionType],
                                view === 'LINKED' && entry.category && categoryLabel(entry.category),
                                view === 'LINKED' && entry.invoiceSummary && short(entry.invoiceSummary),
                                !(entry.explanation ?? entry.description).includes(entry.counterparty ?? '') && entry.counterparty,
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </span>
                            {entry.reviewReason && <span className="ac-caption" style={{ color: 'var(--warn)' }}>{entry.reviewReason}</span>}
                            {entry.category === 'PROTOCOL' && !entry.noteDocumentId && <span className="ac-caption" style={{ color: 'var(--warn)' }}>Lipsește nota justificativă</span>}
                            {entry.duplicate && <span className="ac-caption" style={{ color: 'var(--warn)' }}>Posibil duplicat: {duplicateText(entry.duplicate)}</span>}
                          </td>
                          {view !== 'UNLINKED' && (
                            <td>
                              <span className="ac-row" style={{ gap: 4, flexWrap: 'nowrap' }}>
                                {file && <IconButton size="sm" icon={LuFileText} label="Deschide documentul" onClick={() => void run(`open-${entry.id}`, () => openExpenseFile(file))} />}
                                {entry.noteDocumentId && (
                                  <IconButton
                                    size="sm"
                                    icon={LuPaperclip}
                                    label="Deschide nota justificativă"
                                    onClick={() => void run(`note-${entry.id}`, () => openExpenseFile({ kind: 'DOCUMENT', sourceId: entry.noteDocumentId!, fileName: 'Notă justificativă' }))}
                                  />
                                )}
                                {(view === 'LINKED' && entry.documentLabel) || (entry.documentRef ?? entry.documentLabel)}
                              </span>
                            </td>
                          )}
                          <td className="ac-nowrap">
                            {PAYMENT_METHOD_LABEL[entry.paymentMethod]}
                            {entry.source !== 'BANK' && entry.source !== 'MANUAL' && <span className="ac-caption">{LEDGER_SOURCE_LABEL[entry.source]}</span>}
                          </td>
                          <td className="p-r ac-num ac-nowrap">{formatLei(entry.amount)}</td>
                          <td className="p-r ac-num ac-nowrap">
                            {/* În REF intră doar cheltuiala justificată cu document (R01): aceeași cifră ca registrul. */}
                            {entry.refDeductibleAmount != null ? formatLei(entry.refDeductibleAmount) : entry.deductibleAmount !== null ? formatLei(entry.deductibleAmount) : EMPTY}
                            {entry.deductibilityType && <span className="ac-caption">{DEDUCTIBILITY_TYPE_LABEL[entry.deductibilityType]}</span>}
                          </td>
                          <td>
                            {expense && (isRejected(expense) || awaitsApproval(entry, expense)) ? (
                              <Badge tone={isRejected(expense) ? 'neg' : 'warn'}>{isRejected(expense) ? 'Document respins' : 'Document de aprobat'}</Badge>
                            ) : (
                              <AccountingBadge descriptor={LEDGER_ENTRY_STATUS[entry.status]} />
                            )}
                          </td>
                          <td className="ac-cellactions">
                            {!readOnly && !locked && view === 'UNLINKED' && (
                              <Button size="sm" variant="primary" onClick={() => setLinking(entry)}>
                                Asociază document
                              </Button>
                            )}
                            {!readOnly && !locked && awaitsApproval(entry, expense) && (
                              <Button size="sm" variant="primary" onClick={() => setReview({ expense })}>
                                Aprobă documentul
                              </Button>
                            )}
                            {!readOnly && !locked && view !== 'UNLINKED' && entry.status !== 'VERIFIED' && !needsClassification(entry) && (
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={busy !== null}
                                onClick={() =>
                                  run(
                                    `verify-${entry.id}`,
                                    async () => {
                                      await accountingApi.ledger.verify(entry.id)
                                      changed()
                                    },
                                    'Tranzacție verificată.',
                                  )
                                }
                              >
                                Verifică
                              </Button>
                            )}
                            {!readOnly && !locked && (
                              <Button size="sm" variant="ghost" onClick={() => openDialog({ mode: 'edit', entry })}>
                                Modifică
                              </Button>
                            )}
                            {!readOnly && !locked && canPayD301(entry) && (
                              <Button size="sm" variant="ghost" disabled={busy !== null} onClick={() => setVatPayment(entry)}>
                                Asociază D301
                              </Button>
                            )}
                            {!readOnly && locked && (
                              <Button size="sm" variant="ghost" onClick={() => openDialog({ mode: 'correction', entry })}>
                                Corecție controlată
                              </Button>
                            )}
                            {!readOnly && !locked && entry.duplicate && (
                              <Button size="sm" variant="ghost" className="p-neg" icon={LuTrash2} onClick={() => removeEntry(entry)}>
                                Șterge
                              </Button>
                            )}
                          </td>
                        </tr>
                        {expanded && (
                          <tr className="ac-detailrow">
                            <td colSpan={view === 'UNLINKED' ? 8 : 9}>
                              <EntryDetails
                                entry={entry}
                                categoryLabel={categoryLabel(entry.category)}
                                expense={expense && !isRejected(expense) && !readOnly ? expense : undefined}
                                onReview={() => setReview({ expense })}
                                onReject={() => setRejecting(expense ?? null)}
                              />
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <div className="ac-pagerbar">
              <span className="ac-muted">
                {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, data.total)} din {data.total}
              </span>
              <Pagination count={pages} page={page + 1} onChange={(next) => setPage(next - 1)} />
            </div>
          </>
        )}
      </section>

      {vatPayment && <D301PaymentDialog key={vatPayment.id} entry={vatPayment} onClose={() => setVatPayment(null)} onChanged={changed} />}

      <ReasonDialog
        open={dialog !== null}
        title={dialog?.mode === 'manual' ? 'Adaugă tranzacție manuală' : dialog?.mode === 'correction' ? 'Corecție controlată' : 'Modifică tranzacția'}
        description={dialog?.mode === 'correction' ? <Note tone="warn">Luna e închisă. Corecția rămâne în istoric, cu motivul ei, iar tranzacția rămâne blocată.</Note> : undefined}
        reasonLabel={dialog?.mode === 'correction' ? 'Motivul corecției' : 'Motiv'}
        canSubmit={formValid}
        onClose={() => setDialog(null)}
        onSubmit={submitDialog}
      >
        <LedgerEntryForm
          values={form}
          categories={categories.data ?? []}
          onChange={setForm}
          allowBank={dialog !== null && 'entry' in dialog && dialog.entry.source === 'BANK'}
        />
      </ReasonDialog>

      {linking && <LinkDocumentDialog key={linking.id} pfaId={summary.id} payment={linking} onClose={() => setLinking(null)} onLinked={changed} />}
      {review && (
        <AddExpenseDialog
          pfaRegistrationId={summary.id}
          expense={review.expense}
          approveDocument
          linkTo={review.payment && paymentToLink(review.payment)}
          // Și la închidere fără salvare: documentul abia încărcat trebuie să apară la „De rezolvat”.
          onClose={() => {
            setReview(null)
            if (!review.expense) documents.reload()
          }}
          onSaved={changed}
          onRemoveDuplicate={(document, original) => {
            setReview(null)
            documents.reload()
            setRemoving({
              documentId: document.documentId,
              label: document.supplierName ?? document.originalFileName,
              original,
              remove: () => accountingApi.ledger.removeDuplicateDocument(summary.id, document.documentId),
            })
          }}
        />
      )}
      <RemoveDuplicateDialog removal={removing} onClose={() => setRemoving(null)} onRemoved={changed} />
      <DocumentRejectDialog
        key={rejecting?.id ?? 'none'}
        document={rejecting ? ({ id: rejecting.documentId, category: rejecting.itemName, originalFileName: rejecting.originalFileName } as unknown as DocumentSummary) : null}
        onClose={() => setRejecting(null)}
        onConfirm={(_, note) => (rejecting ? reject(rejecting, note) : Promise.resolve(false))}
      />

      <Dialog
        open={zReport !== null}
        onClose={() => setZReport(null)}
        title="Raport Z"
        width={420}
        footer={
          <>
            <Button onClick={() => setZReport(null)}>Mai târziu</Button>
            <Button
              variant="primary"
              disabled={busy !== null}
              loading={busy === 'confirm-z'}
              onClick={() =>
                run(
                  'confirm-z',
                  async () => {
                    await accountingApi.ledger.verify(zReport!.ledgerEntry.id)
                    setZReport(null)
                    changed()
                  },
                  'Raportul Z a fost confirmat.',
                )
              }
            >
              Confirmă
            </Button>
          </>
        }
      >
        {zReport && (
          <div>
            <div className="ac-kv">
              <span>Data</span>
              <strong>{formatDate(zReport.extracted.date)}</strong>
            </div>
            <div className="ac-kv">
              <span>Nr. Z</span>
              <strong>{zReport.extracted.zNumber ?? EMPTY}</strong>
            </div>
            <div className="ac-kv">
              <span>Total</span>
              <strong>{formatLei(zReport.extracted.total)}</strong>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  )
}
