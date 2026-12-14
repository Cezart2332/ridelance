import { Fragment, useRef, useState } from 'react'
import { LuChevronDown, LuLock, LuTriangleAlert } from 'react-icons/lu'

import { Button, Dialog, IconButton, Note, Pagination, Switch } from '../../../../components/dashboard/pfa-ui'
import { accountingApi } from '../../api/accountingApi'
import {
  LEDGER_SOURCES,
  LEDGER_TRANSACTION_TYPES,
  type ExpenseDocumentUploadResult,
  type LedgerEntry,
  type LedgerQuery,
  type LedgerSource,
  type LedgerTransactionType,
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
import { LedgerEntryForm } from './LedgerEntryForm'
import { emptyLedgerForm, ledgerFormFrom, ledgerFormValues, type LedgerFormValues } from './ledgerForm'
import { PeriodsPanel } from './PeriodsPanel'
import { D301PaymentDialog } from './D301PaymentDialog'
import { DateField } from '../../../../components/common/DateField'

const PAGE_SIZE = 25

type EntryDialog = { mode: 'edit' | 'correction'; entry: LedgerEntry } | { mode: 'manual' } | null

/** QA 8: „Verifică” confirmă o clasificare; încasarea neidentificată și propunerea se clasifică întâi (RJIP → de rezolvat). */
const needsClassification = (entry: LedgerEntry) =>
  entry.exception === 'UNIDENTIFIED_INCOME' || entry.exception === 'UNCLASSIFIED_PAYMENT' || entry.exception === 'TRANSFER_TO_CONFIRM'

/** Detaliile unui rând: documentul justificativ, calculul deductibilității și auditul. */
function EntryDetails({ entry, categoryLabel }: { entry: LedgerEntry; categoryLabel: string | null }) {
  const audit = useApi(() => accountingApi.pfas.getAudit(entry.pfaId, { entity: 'LedgerEntry' }), [entry.pfaId, entry.id, entry.rowVersion])
  const entries = (audit.data ?? []).filter((item) => item.entityId === entry.id)
  const rule = entry.deductibilityRule

  return (
    <div className="ac-entrydetails">
      <div className="ac-stack ac-stack--sm">
        <h4 className="ac-subtitle">Document justificativ</h4>
        <span>{entry.documentLabel}</span>
        <span className="ac-caption">
          {entry.sourceDocumentId ? `Document atașat (${entry.sourceDocumentId})` : 'Fără document atașat'}
          {entry.externalId ? ` · import ${entry.externalId}` : ''}
        </span>
      </div>
      <div className="ac-stack ac-stack--sm">
        <h4 className="ac-subtitle">Deductibilitate</h4>
        {entry.transactionType !== 'EXPENSE' ? (
          <span className="ac-muted">Nu e cheltuială.</span>
        ) : entry.refDeductibleAmount === 0 && (entry.deductibleAmount ?? 0) !== 0 ? (
          <span className="ac-muted">0 lei în REF: lipsește documentul justificativ.</span>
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
              {changedFields(item.before, item.after)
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

/** F6: tranzacțiile (ledger) PFA-ului, cu filtre, verificare, modificare cu motiv, încărcări. */
export function TransactionsTab({ summary, onSummaryChanged, period }: DossierTabProps & { period?: string }) {
  const notify = useNotify()
  const { busy, run } = useAction()
  const readOnly = summary.readOnly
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
  const [expense, setExpense] = useState<ExpenseDocumentUploadResult | null>(null)
  const [zReport, setZReport] = useState<ZReportUploadResult | null>(null)
  const expenseInput = useRef<HTMLInputElement>(null)
  const zInput = useRef<HTMLInputElement>(null)

  const query: LedgerQuery = {
    from: filters.from || undefined,
    to: filters.to || undefined,
    source: filters.source || undefined,
    type: filters.type || undefined,
    status: filters.onlyReview ? 'NEEDS_REVIEW' : undefined,
    page: page + 1,
    pageSize: PAGE_SIZE,
  }
  const ledger = useApi(() => accountingApi.ledger.list(summary.id, query), [summary.id, JSON.stringify(query)])
  const categories = useApi(() => accountingApi.rules.expenseCategories.list(), [])
  const categoryLabel = (code: string | null) => categories.data?.find((item) => item.category === code)?.label ?? code
  const cashActive = summary.cash.status === 'ACTIVE'

  const setFilter = (next: Partial<typeof filters>) => {
    setFilters((current) => ({ ...current, ...next }))
    setPage(0)
  }

  const changed = () => {
    ledger.reload()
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

  const uploadExpense = (file: File) =>
    run('expense', async () => {
      setExpense(await accountingApi.ledger.uploadExpenseDocument(summary.id, file))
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
      <Note tone="accent">
        Încasări și plăți și RJIP folosesc aceleași tranzacții. „Modifică” editează datele; „Clarifică RJIP” stabilește încadrarea contabilă. În REF intră veniturile
        impozabile și cheltuielile deductibile justificate. Viramentele Uber/Bolt se reconciliază cu rapoartele și facturile de comision.
      </Note>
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
            <div style={{ minWidth: 160 }}>
              <SelectField
                label="Tip"
                value={filters.type}
                onChange={(value: LedgerTransactionType | '') => setFilter({ type: value })}
                options={[{ value: '' as const, label: 'Toate' }, ...LEDGER_TRANSACTION_TYPES.map((type) => ({ value: type, label: LEDGER_TRANSACTION_TYPE_LABEL[type] }))]}
              />
            </div>
            <span className="ac-switchrow" style={{ paddingBottom: 8 }}>
              <Switch checked={filters.onlyReview} onChange={(checked) => setFilter({ onlyReview: checked })} label="Doar de verificat" />
              Doar de verificat
            </span>
          </div>
          {!readOnly && (
            <div className="ac-row">
              <Button variant="primary" onClick={() => openDialog({ mode: 'manual' })}>
                Adaugă manual
              </Button>
              <Button
                disabled={busy !== null}
                loading={busy === 'import'}
                onClick={() =>
                  run(
                    'import',
                    async () => {
                      const results = await accountingApi.ledger.import(summary.id)
                      setImportNotes(results.flatMap((item) => item.notes))
                      changed()
                    },
                    'Sursele au fost sincronizate; verifică rezultatul reconcilierii.',
                  )
                }
              >
                Sincronizează și reconciliază
              </Button>
              <Button disabled={busy !== null} loading={busy === 'expense'} onClick={() => expenseInput.current?.click()}>
                Încarcă document cheltuială
              </Button>
              {cashActive && (
                <Button disabled={busy !== null} loading={busy === 'z'} onClick={() => zInput.current?.click()}>
                  Încarcă raport Z
                </Button>
              )}
              <input
                ref={expenseInput}
                hidden
                type="file"
                accept="application/pdf,.pdf,image/*"
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  event.target.value = ''
                  if (file) void uploadExpense(file)
                }}
              />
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
        {ledger.error && <ErrorBlock message={ledger.error} onRetry={ledger.reload} />}
        {!data && !ledger.error && <LoadingBlock />}
        {data && data.items.length === 0 && <EmptyText>Nicio tranzacție pentru filtrele alese.</EmptyText>}
        {data && data.items.length > 0 && (
          <>
            <div className="ac-tablewrap ac-tablewrap--flat" style={{ opacity: ledger.loading ? 0.6 : 1 }}>
              <table className="p-table ac-table--dense" style={{ minWidth: 1100 }}>
                <thead>
                  <tr>
                    <th style={{ width: 40 }} />
                    <th>Dată</th>
                    <th>Document</th>
                    <th>Sursă</th>
                    <th>Contrapartidă</th>
                    <th>Descriere</th>
                    <th>Tip</th>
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
                          <td className="ac-nowrap">{entry.documentRef ?? entry.documentLabel}</td>
                          <td>{LEDGER_SOURCE_LABEL[entry.source]}</td>
                          <td>{entry.counterparty ?? EMPTY}</td>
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
                          </td>
                          <td>{LEDGER_TRANSACTION_TYPE_LABEL[entry.transactionType]}</td>
                          <td>{PAYMENT_METHOD_LABEL[entry.paymentMethod]}</td>
                          <td className="p-r ac-num ac-nowrap">{formatLei(entry.amount)}</td>
                          <td className="p-r ac-num ac-nowrap">
                            {/* În REF intră doar cheltuiala justificată cu document (R01): aceeași cifră ca registrul. */}
                            {entry.refDeductibleAmount != null ? formatLei(entry.refDeductibleAmount) : entry.deductibleAmount !== null ? formatLei(entry.deductibleAmount) : EMPTY}
                            {entry.deductibilityType && <span className="ac-caption">{DEDUCTIBILITY_TYPE_LABEL[entry.deductibilityType]}</span>}
                          </td>
                          <td>
                            <AccountingBadge descriptor={LEDGER_ENTRY_STATUS[entry.status]} />
                          </td>
                          <td className="ac-cellactions">
                            {!readOnly && !locked && entry.status !== 'VERIFIED' && !needsClassification(entry) && (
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
                          </td>
                        </tr>
                        {expanded && (
                          <tr className="ac-detailrow">
                            <td colSpan={12}>
                              <EntryDetails entry={entry} categoryLabel={categoryLabel(entry.category)} />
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

      <PeriodsPanel summary={summary} onChanged={changed} />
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

      <Dialog
        open={expense !== null}
        onClose={() => setExpense(null)}
        title="Document de cheltuială"
        width={600}
        footer={
          <>
            <Button onClick={() => setExpense(null)}>Închide</Button>
            {expense?.proposedMatch && (
              <Button
                variant="primary"
                disabled={busy !== null}
                loading={busy === 'match'}
                onClick={() =>
                  run(
                    'match',
                    async () => {
                      if (!expense.expenseDocumentId) throw new Error('Documentul nu are identificatorul necesar pentru confirmarea plății.')
                      await accountingApi.ledger.confirmExpenseDocument(summary.id, expense.expenseDocumentId, {
                        payment: 'BANK',
                        ledgerEntryId: expense.proposedMatch!.id,
                        personalAmount: expense.suggestedPersonalAmount ?? null,
                        category: expense.proposedMatch!.category ?? null,
                      })
                      setExpense(null)
                      changed()
                    },
                    'Documentul a fost atașat tranzacției.',
                  )
                }
              >
                Confirmă potrivirea
              </Button>
            )}
          </>
        }
      >
        {expense && (
          <div className="ac-stack">
            <p className="ac-text">
              RIDElance a citit: {expense.extracted.merchant ?? 'comerciant necunoscut'}
              {expense.extracted.merchantCui ? ` (CUI ${expense.extracted.merchantCui})` : ''}, {formatDate(expense.extracted.date)}, {formatLei(expense.extracted.total)}
              {expense.extracted.items.length > 0 ? ` · ${expense.extracted.items.join(', ')}` : ''}
              {expense.extracted.paymentOnReceipt ? ` · pe bon: ${expense.extracted.paymentOnReceipt === 'CARD' ? 'card' : 'numerar'}` : ''}.
            </p>
            {(expense.extracted.issues?.length ?? 0) > 0 && <Note tone="warn">{expense.extracted.issues!.join(' ')}</Note>}
            {expense.proposedMatch ? (
              <Note tone="accent">
                Potrivire propusă: {formatDate(expense.proposedMatch.date)} · {expense.proposedMatch.counterparty ?? expense.proposedMatch.description} ·{' '}
                {formatLei(expense.proposedMatch.amount)}. Confirmă dacă documentul justifică această plată.
              </Note>
            ) : (
              <Note tone="warn">Nicio tranzacție potrivită. Poți adăuga plata manual.</Note>
            )}
            {(expense.suggestedPersonalAmount ?? 0) > 0 && (
              <Note tone="warn">Articole personale identificate: {formatLei(expense.suggestedPersonalAmount)}. Această parte rămâne nedeductibilă.</Note>
            )}
          </div>
        )}
      </Dialog>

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
