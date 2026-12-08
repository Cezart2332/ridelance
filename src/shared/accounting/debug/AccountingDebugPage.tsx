import { useEffect, useState } from 'react'
import { Badge as Pill, Button, Field, Note, Select, Spinner } from '../../../components/dashboard/pfa-ui'
import { Section, StatusBadge } from '../../../components/admin'
import { accountingApi, accountingApiMode } from '../api/accountingApi'
import { resetMockAccountingDb } from '../api/mock/mockAccountingApi'
import type {
  AccountingPeriod,
  DeclarationSummary,
  Job,
  LedgerEntry,
  PeriodOverview,
  PfaAccountingSettings,
  PfaAccountingSummary,
  PfaListItem,
  PlatformDocumentListItem,
  SupplierTaxProfile,
  VatRate,
  D100Rule,
  ExpenseCategoryRule,
} from '../api/types'
import { DECLARATION_TYPES } from '../api/types'
import { EMPTY, formatDate, formatLei, formatMoney, formatPeriod, formatRate, formatValidity } from '../format'
import '../ui/accounting.css'
import {
  ACCOUNTING_PERIOD_STATUS,
  CASH_REGISTER_STATUS,
  DECLARATION_STATUS,
  DEDUCTIBILITY_TYPE_LABEL,
  ENGAGEMENT_STATUS,
  JOB_STATUS,
  JOB_TYPE_LABEL,
  LEDGER_ENTRY_STATUS,
  LEDGER_SOURCE_LABEL,
  LEDGER_TRANSACTION_TYPE_LABEL,
  PAYMENT_METHOD_LABEL,
  PFA_MONTH_STATUS,
  PLATFORM_DOCUMENT_STATUS,
  PLATFORM_DOCUMENT_TYPE_LABEL,
  PLATFORM_LABEL,
  type StatusDescriptor,
} from '../statusLabels'

/**
 * Pagina de debug a fundației (spec F0): afișează fixtures prin `accountingApi`, fără să știe ce
 * implementare rulează. Montată doar în dev (`/dev/contabilitate`), nu intră în bundle-ul de producție.
 */

const PERIOD = '2026-08'

function Badge({ descriptor }: { descriptor: StatusDescriptor | null }) {
  return descriptor ? <StatusBadge label={descriptor.label} tone={descriptor.tone} /> : <span>{EMPTY}</span>
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Eroare neașteptată.'
}

// ---------------------------------------------------------------------------------------------
// Luna fiscală
// ---------------------------------------------------------------------------------------------

function MonthSection({ version, onChanged }: { version: number; onChanged: () => void }) {
  const [overview, setOverview] = useState<PeriodOverview | null>(null)
  const [job, setJob] = useState<Job | null>(null)
  const [error, setError] = useState<string | null>(null)

  // `version` crește după fiecare job și la reset: atunci se reîncarcă tabelul.
  useEffect(() => {
    let cancelled = false
    accountingApi.months.getOverview(PERIOD).then(
      (result) => !cancelled && setOverview(result),
      (loadError) => !cancelled && setError(errorText(loadError)),
    )
    return () => {
      cancelled = true
    }
  }, [version])

  const run = async (start: () => Promise<{ jobId: string }>) => {
    setError(null)
    try {
      const { jobId } = await start()
      for (;;) {
        const current = await accountingApi.jobs.get(jobId)
        setJob(current)
        if (current.status === 'COMPLETED' || current.status === 'FAILED') break
      }
      onChanged()
    } catch (runError) {
      setError(errorText(runError))
    }
  }

  const running = job !== null && (job.status === 'QUEUED' || job.status === 'RUNNING')
  const rows = overview?.rows ?? []
  const canGenerate = rows.some((row) => row.status === 'READY' && row.declarations.D100.declarationId === null)
  const canValidate = rows.some((row) => DECLARATION_TYPES.some((type) => row.declarations[type].status === 'GENERATED'))

  return (
    <Section
      title={`Luna fiscală: ${formatPeriod(PERIOD)}`}
      action={
        <div className="ac-row">
          <Button variant="primary" disabled={running} onClick={() => run(() => accountingApi.months.process(PERIOD))}>
            Procesează luna
          </Button>
          <Button
            disabled={running}
            onClick={async () => {
              setError(null)
              try {
                await accountingApi.months.confirmCleanDocuments(PERIOD)
                onChanged()
              } catch (confirmError) {
                setError(errorText(confirmError))
              }
            }}
          >
            Confirmă documentele fără probleme
          </Button>
          <Button disabled={running || !canGenerate} onClick={() => run(() => accountingApi.months.generate(PERIOD))}>
            Generează declarațiile
          </Button>
          <Button disabled={running || !canValidate} onClick={() => run(() => accountingApi.months.validate(PERIOD))}>
            Validează toate
          </Button>
        </div>
      }
    >
      <div className="ac-stack">
        {error && <Note tone="neg">{error}</Note>}
        {overview && (
          <div className="ac-row">
            <Pill>{`Total ${overview.stats.total}`}</Pill>
            <Pill>{`Gata ${overview.stats.ready}`}</Pill>
            <Pill>{`Necesită verificare ${overview.stats.needsReview}`}</Pill>
            <Pill>{`Document lipsă ${overview.stats.missingDocuments}`}</Pill>
            <Pill>{`Neprocesate ${overview.stats.notProcessed}`}</Pill>
          </div>
        )}
        {job && (
          <div className="ac-stack ac-stack--sm">
            <div className="ac-row">
              <span className="ac-subtitle">{JOB_TYPE_LABEL[job.type]}</span>
              <Badge descriptor={JOB_STATUS[job.status]} />
              <span className="ac-muted">
                {job.progress.done} / {job.progress.total}
              </span>
            </div>
            <div className="p-meter">
              <span
                style={{
                  width: `${job.progress.total ? (job.progress.done / job.progress.total) * 100 : 100}%`,
                }}
              />
            </div>
            {job.status === 'COMPLETED' && job.errors.length > 0 && (
              <Note tone="warn">{job.errors.map((item) => `${item.pfaName}: ${item.message}`).join(' · ')}</Note>
            )}
          </div>
        )}
        {!overview && !error && (
          <div className="ac-loading">
            <Spinner />
          </div>
        )}
        {overview && (
          <div className="ac-tablewrap">
            <table className="p-table ac-table--dense">
              <thead>
                <tr>
                  <th>PFA</th>
                  <th>Bolt</th>
                  <th>Uber</th>
                  {DECLARATION_TYPES.map((type) => (
                    <th key={type}>{type}</th>
                  ))}
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.pfaId}>
                    <td>
                      <span className="ac-subtitle">{row.pfaName}</span>
                      {row.blockingReasons[0] && <span className="ac-caption">{row.blockingReasons[0]}</span>}
                    </td>
                    {[row.bolt, row.uber].map((figures, index) => (
                      <td key={index}>
                        {figures ? (
                          <>
                            <span>{formatLei(figures.income)}</span>
                            <span className="ac-caption">comision {formatLei(figures.commission)}</span>
                          </>
                        ) : (
                          EMPTY
                        )}
                      </td>
                    ))}
                    {DECLARATION_TYPES.map((type) => {
                      const cell = row.declarations[type]
                      return (
                        <td key={type}>
                          <div className="ac-stack ac-stack--sm" style={{ alignItems: 'flex-start' }}>
                            <span>{formatLei(cell.amount)}</span>
                            <Badge descriptor={cell.status ? DECLARATION_STATUS[cell.status] : null} />
                          </div>
                        </td>
                      )
                    })}
                    <td>
                      <Badge descriptor={PFA_MONTH_STATUS[row.status]} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Section>
  )
}

// ---------------------------------------------------------------------------------------------
// Dosar PFA
// ---------------------------------------------------------------------------------------------

interface PfaDetails {
  summary: PfaAccountingSummary
  settings: PfaAccountingSettings
  documents: PlatformDocumentListItem[]
  declarations: DeclarationSummary[]
  ledger: LedgerEntry[]
  ledgerTotal: number
  periods: AccountingPeriod[]
}

function PfaSection({ pfas, version }: { pfas: PfaListItem[]; version: number }) {
  const [pfaId, setPfaId] = useState<string>('')
  const [details, setDetails] = useState<PfaDetails | null>(null)
  const [error, setError] = useState<string | null>(null)
  const selectedId = pfaId || pfas.find((pfa) => pfa.name === 'Andrei Dumitrescu')?.id || pfas[0]?.id || ''

  useEffect(() => {
    if (!selectedId) return
    let cancelled = false
    const load = async () => {
      try {
        const [summary, settings, documents, declarations, ledger, periods] = await Promise.all([
          accountingApi.pfas.getSummary(selectedId),
          accountingApi.pfas.getSettings(selectedId),
          accountingApi.documents.list(selectedId, PERIOD),
          accountingApi.declarations.list(selectedId, PERIOD),
          accountingApi.ledger.list(selectedId, { pageSize: 50 }),
          accountingApi.periods.list(selectedId),
        ])
        if (!cancelled) {
          setDetails({
            summary,
            settings,
            documents,
            declarations,
            ledger: ledger.items,
            ledgerTotal: ledger.total,
            periods,
          })
          setError(null)
        }
      } catch (loadError) {
        if (!cancelled) setError(errorText(loadError))
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [selectedId, version])

  const summary = details?.summary

  return (
    <Section
      title="Dosar PFA"
      action={
        <Field label="PFA">
          <Select
            aria-label="PFA"
            value={selectedId}
            onValueChange={setPfaId}
            style={{ width: 'auto', minWidth: 260 }}
            options={pfas.map((pfa) => ({
              value: pfa.id,
              label: `${pfa.name} · ${ENGAGEMENT_STATUS[pfa.engagementStatus].label}`,
            }))}
          />
        </Field>
      }
    >
      <div className="ac-stack ac-stack--lg">
        {error && <Note tone="neg">{error}</Note>}
        {!details && !error && (
          <div className="ac-loading">
            <Spinner />
          </div>
        )}
        {summary && details && (
          <>
            {summary.readOnly && <Note tone="accent">Dosar inactiv, doar consultare. Păstrare obligatorie până la {formatDate(summary.retentionUntil)}.</Note>}
            <div className="ac-row ac-row--lg">
              <span>CUI {summary.cui}</span>
              <span>Art. 317: {summary.art317 ? `Da, din ${formatDate(summary.art317ActivationDate)}` : 'Nu'}</span>
              <span>Platforme: {summary.platforms.map((platform) => PLATFORM_LABEL[platform]).join(', ') || EMPTY}</span>
              <span>Colaborare: {formatValidity(summary.engagement.startDate, summary.engagement.endDate)}</span>
              <div className="ac-row">
                <span>Cash:</span>
                <Badge descriptor={CASH_REGISTER_STATUS[summary.cash.status]} />
              </div>
              <div className="ac-row">
                <span>{formatPeriod(summary.currentPeriod)}:</span>
                <Badge descriptor={PFA_MONTH_STATUS[summary.currentMonthStatus]} />
              </div>
            </div>

            <div>
              <span className="ac-subtitle ac-cardtitle--mb" style={{ display: 'block' }}>
                Documente platformă ({formatPeriod(PERIOD)})
              </span>
              {details.documents.length === 0 ? (
                <span className="ac-muted">Niciun document.</span>
              ) : (
                <div className="ac-tablewrap">
                  <table className="p-table ac-table--dense">
                    <thead>
                      <tr>
                        <th>Fișier</th>
                        <th>Tip</th>
                        <th>Sumă</th>
                        <th>Verificări picate</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {details.documents.map((document) => (
                        <tr key={document.id}>
                          <td>{document.fileName}</td>
                          <td>
                            {PLATFORM_DOCUMENT_TYPE_LABEL[document.documentType]}
                            {document.platform ? ` ${PLATFORM_LABEL[document.platform]}` : ''}
                          </td>
                          <td>{formatMoney(document.mainAmount, document.currency)}</td>
                          <td>{document.failedChecks}</td>
                          <td>
                            <Badge descriptor={PLATFORM_DOCUMENT_STATUS[document.status]} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="ac-row ac-row--lg">
              {details.declarations.map((declaration) => (
                <div key={declaration.type} className="ac-stack ac-stack--sm">
                  <span className="ac-subtitle">{declaration.type}</span>
                  <span>{declaration.type === 'D390' && declaration.amount !== null ? '0 lei, doar raportare' : formatLei(declaration.amount)}</span>
                  <Badge descriptor={declaration.status ? DECLARATION_STATUS[declaration.status] : null} />
                </div>
              ))}
            </div>

            <div>
              <span className="ac-subtitle ac-cardtitle--mb" style={{ display: 'block' }}>
                Setări contabilitate (istoric)
              </span>
              <div className="ac-stack ac-stack--sm">
                {details.settings.history.map((entry) => (
                  <span key={entry.id}>
                    {entry.key}: {JSON.stringify(entry.value)} · {formatValidity(entry.validFrom, entry.validTo)} · {entry.note}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <span className="ac-subtitle ac-cardtitle--mb" style={{ display: 'block' }}>
                Tranzacții ({details.ledgerTotal})
              </span>
              {details.ledger.length === 0 ? (
                <span className="ac-muted">Fără tranzacții în fixtures.</span>
              ) : (
                <div className="ac-tablewrap">
                  <table className="p-table ac-table--dense">
                    <thead>
                      <tr>
                        <th>Data</th>
                        <th>Document</th>
                        <th>Sursă</th>
                        <th>Contrapartidă</th>
                        <th>Tip</th>
                        <th>Metodă</th>
                        <th className="p-r">Sumă</th>
                        <th>Deductibil</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {details.ledger.map((entry) => (
                        <tr key={entry.id}>
                          <td>{formatDate(entry.date)}</td>
                          <td>{entry.documentLabel}</td>
                          <td>{LEDGER_SOURCE_LABEL[entry.source]}</td>
                          <td>{entry.counterparty ?? EMPTY}</td>
                          <td>{LEDGER_TRANSACTION_TYPE_LABEL[entry.transactionType]}</td>
                          <td>{PAYMENT_METHOD_LABEL[entry.paymentMethod]}</td>
                          <td className="p-r ac-num">{formatLei(entry.amount)}</td>
                          <td>
                            {entry.deductibilityType ? (
                              <span>
                                {formatLei(entry.deductibleAmount)}
                                <span className="ac-muted"> {DEDUCTIBILITY_TYPE_LABEL[entry.deductibilityType]}</span>
                              </span>
                            ) : (
                              EMPTY
                            )}
                          </td>
                          <td>
                            <Badge descriptor={LEDGER_ENTRY_STATUS[entry.status]} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div>
              <span className="ac-subtitle ac-cardtitle--mb" style={{ display: 'block' }}>
                Perioade contabile
              </span>
              <div className="ac-row">
                {details.periods.map((period) => (
                  <StatusBadge
                    key={period.period}
                    label={`${period.period} · ${ACCOUNTING_PERIOD_STATUS[period.status].label}`}
                    tone={ACCOUNTING_PERIOD_STATUS[period.status].tone}
                  />
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </Section>
  )
}

// ---------------------------------------------------------------------------------------------
// Reguli fiscale
// ---------------------------------------------------------------------------------------------

interface Rules {
  suppliers: SupplierTaxProfile[]
  vatRates: VatRate[]
  d100: D100Rule[]
  categories: ExpenseCategoryRule[]
}

function RulesSection({ version }: { version: number }) {
  const [rules, setRules] = useState<Rules | null>(null)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      const [suppliers, vatRates, d100, categories] = await Promise.all([
        accountingApi.rules.suppliers.list(),
        accountingApi.rules.vatRates.list(),
        accountingApi.rules.d100.list(),
        accountingApi.rules.expenseCategories.list(),
      ])
      if (!cancelled) setRules({ suppliers, vatRates, d100, categories })
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [version])

  return (
    <Section title="Reguli fiscale">
      {!rules ? (
        <div className="ac-loading">
          <Spinner />
        </div>
      ) : (
        <div className="ac-stack">
          {rules.suppliers.map((supplier) => (
            <span key={supplier.id}>
              {supplier.supplierName} · {supplier.country} · {supplier.vatId} · D100 {formatRate(supplier.d100Rate)}
              {supplier.d100RateConfirmed ? '' : ' (neconfirmată)'} · {formatValidity(supplier.validFrom, supplier.validTo)} · certificat{' '}
              {supplier.residenceCertValidTo ? formatValidity(supplier.residenceCertValidFrom ?? '', supplier.residenceCertValidTo) : EMPTY}
            </span>
          ))}
          <span>TVA: {rules.vatRates.map((rate) => `${formatRate(rate.rate)} ${formatValidity(rate.validFrom, rate.validTo)}`).join(' · ')}</span>
          {rules.d100.map((rule) => (
            <span key={rule.id}>
              {rule.code} · {rule.enabled ? 'activă' : 'dezactivată'}
              {rule.pendingConfirmation ? ' · DE CONFIRMAT' : ''}
            </span>
          ))}
          <span>
            Categorii:{' '}
            {rules.categories
              .map((category) => `${category.label} (${DEDUCTIBILITY_TYPE_LABEL[category.defaultDeductibility]}${category.vehicleRelated ? ', auto' : ''})`)
              .join(' · ')}
          </span>
        </div>
      )}
    </Section>
  )
}

// ---------------------------------------------------------------------------------------------

export default function AccountingDebugPage() {
  const [pfas, setPfas] = useState<PfaListItem[]>([])
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let cancelled = false
    void accountingApi.pfas.list().then((items) => {
      if (!cancelled) setPfas(items)
    })
    return () => {
      cancelled = true
    }
  }, [version])

  const reset = () => {
    resetMockAccountingDb()
    setVersion((current) => current + 1)
  }

  return (
    <div>
      <div className="ac-stack ac-stack--lg" style={{ maxWidth: 1400, margin: '0 auto' }}>
        <div className="ac-row ac-row--between">
          <div>
            <h1 className="ac-cardtitle" style={{ fontSize: 24 }}>
              Contabilitate PFA: fixtures
            </h1>
            <span className="ac-muted">Pagină de debug, doar în dev. Datele vin prin accountingApi, implementarea „{accountingApiMode}”.</span>
          </div>
          {accountingApiMode === 'mock' && <Button onClick={reset}>Resetează fixtures</Button>}
        </div>
        <MonthSection version={version} onChanged={() => setVersion((current) => current + 1)} />
        <PfaSection pfas={pfas} version={version} />
        <RulesSection version={version} />
      </div>
    </div>
  )
}
