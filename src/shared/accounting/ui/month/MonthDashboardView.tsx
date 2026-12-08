import { useState } from 'react'

import { Button, Note, Switch } from '../../../../components/dashboard/pfa-ui'
import { accountingApi } from '../../api/accountingApi'
import { DECLARATION_TYPES, type OverviewRow, type Period, type PlatformMonthFigures } from '../../api/types'
import { EMPTY, formatLei, formatPeriod } from '../../format'
import { DECLARATION_STATUS, PFA_MONTH_STATUS } from '../../statusLabels'
import { AccountingBadge, EmptyText, ErrorBlock, LoadingBlock, SelectField } from '../components'
import { useAccountingNav } from '../navigation'
import { useAction } from '../notify'
import { useApi } from '../useApi'
import { JobProgress } from './JobProgress'
import { useJobRunner } from './useJobRunner'

/** Ultimele 12 luni, până la `last` inclusiv, cea mai recentă prima. */
function recentPeriods(last: Period): Period[] {
  const [year, month] = last.split('-').map(Number)
  return Array.from({ length: 12 }, (_, index) => {
    const date = new Date(year, month - 1 - index, 1)
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
  })
}

/** Un rând e excepție dacă nu e gata sau dacă o declarație a picat ori a fost respinsă. */
function isException(row: OverviewRow): boolean {
  return (
    row.status !== 'READY' ||
    DECLARATION_TYPES.some((type) => {
      const status = row.declarations[type].status
      return status === 'VALIDATION_FAILED' || status === 'REJECTED'
    })
  )
}

/** Motivul afișat sub nume: blocarea din pre-check sau declarația care a picat / a fost respinsă. */
function firstReason(row: OverviewRow): string | null {
  if (row.blockingReasons[0]) return row.blockingReasons[0]
  const failed = DECLARATION_TYPES.find((type) => row.declarations[type].status === 'VALIDATION_FAILED')
  if (failed) return `${failed}: validarea a picat.`
  const rejected = DECLARATION_TYPES.find((type) => row.declarations[type].status === 'REJECTED')
  return rejected ? `${rejected}: respinsă.` : null
}

function Figures({ figures }: { figures: PlatformMonthFigures | null }) {
  if (!figures) return <>{EMPTY}</>
  return (
    <>
      <span className="ac-nowrap" style={{ display: 'block' }}>
        {formatLei(figures.income)}
      </span>
      <span className="ac-caption ac-nowrap">comision {formatLei(figures.commission)}</span>
    </>
  )
}

function Stat({ label, value, active, onClick }: { label: string; value: number | undefined; active?: boolean; onClick?: () => void }) {
  const content = (
    <>
      <span className="ac-stat__label">{label}</span>
      <span className="ac-stat__value">{value ?? EMPTY}</span>
    </>
  )
  return onClick ? (
    <button type="button" className={`ac-stat${active ? ' is-active' : ''}`} onClick={onClick} aria-pressed={active}>
      {content}
    </button>
  ) : (
    <div className="ac-stat">{content}</div>
  )
}

/** F3: luna fiscală pe toate PFA-urile — procesare, confirmare, generare, validare. */
export function MonthDashboardView() {
  const nav = useAccountingNav()
  const { busy, run } = useAction()
  const reference = useApi(() => accountingApi.pfas.list({ status: 'active' }), [])
  const currentPeriod = reference.data?.[0]?.currentPeriod ?? null
  const period = nav.period ?? currentPeriod
  const overview = useApi(() => (period ? accountingApi.months.getOverview(period) : Promise.resolve(null)), [period])
  const jobs = useJobRunner(overview.reload)
  const [statusFilter, setStatusFilter] = useState<OverviewRow['status'] | null>(null)

  if (!period) return reference.error ? <ErrorBlock message={reference.error} onRetry={reference.reload} /> : <LoadingBlock />

  const data = overview.data
  const rows = (data?.rows ?? [])
    .filter((row) => !nav.onlyExceptions || isException(row))
    .filter((row) => !statusFilter || row.status === statusFilter)
  const canGenerate = data?.rows.some((row) => row.status === 'READY' && DECLARATION_TYPES.every((type) => row.declarations[type].declarationId === null)) ?? false
  const canValidate = data?.rows.some((row) => DECLARATION_TYPES.some((type) => row.declarations[type].status === 'GENERATED')) ?? false
  const disabled = jobs.running || busy !== null

  const toggleStatus = (status: OverviewRow['status']) => setStatusFilter((current) => (current === status ? null : status))

  const openRow = (row: OverviewRow) =>
    nav.openPfa(row.pfaId, row.status === 'READY' ? 'declaratii' : 'documente', { luna: period })

  return (
    <div className="ac-stack ac-stack--lg">
      <div className="ac-row ac-row--between ac-row--lg" style={{ alignItems: 'flex-end' }}>
        <h1 className="ac-pagetitle">Declarații · {formatPeriod(period)}</h1>
        <div style={{ minWidth: 200 }}>
          <SelectField
            label="Luna"
            value={period}
            onChange={(value) => nav.openMonth(value, nav.onlyExceptions)}
            options={recentPeriods(currentPeriod ?? period).map((option) => ({ value: option, label: formatPeriod(option) }))}
          />
        </div>
      </div>

      <div className="ac-stats">
        <Stat label="Total" value={data?.stats.total} active={statusFilter === null} onClick={() => setStatusFilter(null)} />
        <Stat label="Gata" value={data?.stats.ready} active={statusFilter === 'READY'} onClick={() => toggleStatus('READY')} />
        <Stat label="Necesită verificare" value={data?.stats.needsReview} active={statusFilter === 'NEEDS_REVIEW'} onClick={() => toggleStatus('NEEDS_REVIEW')} />
        <Stat label="Document lipsă" value={data?.stats.missingDocuments} active={statusFilter === 'MISSING_DOCUMENTS'} onClick={() => toggleStatus('MISSING_DOCUMENTS')} />
        <Stat label="Neprocesate" value={data?.stats.notProcessed} active={statusFilter === 'NOT_PROCESSED'} onClick={() => toggleStatus('NOT_PROCESSED')} />
      </div>

      {(data?.profileAlerts ?? []).map((alert) => (
        <Note key={alert.pfaId} tone="warn">
          {alert.pfaName || 'PFA fără nume'}: {alert.reason}
        </Note>
      ))}

      <section className="ac-card">
        <div className="ac-stack">
          <div className="ac-row">
            <Button variant="primary" disabled={disabled} onClick={() => jobs.start(() => accountingApi.months.process(period))}>
              Procesează luna
            </Button>
            <Button
              disabled={disabled || !data || data.stats.needsReview === 0}
              onClick={() =>
                run(
                  'confirm',
                  async () => {
                    const result = await accountingApi.months.confirmCleanDocuments(period)
                    overview.reload()
                    return result
                  },
                  'Documentele fără probleme au fost confirmate.',
                )
              }
            >
              {busy === 'confirm' ? 'Se confirmă…' : 'Confirmă documentele fără probleme'}
            </Button>
            <Button disabled={disabled || !canGenerate} onClick={() => jobs.start(() => accountingApi.months.generate(period))}>
              Generează declarațiile
            </Button>
            <Button disabled={disabled || !canValidate} onClick={() => jobs.start(() => accountingApi.months.validate(period))}>
              Validează toate
            </Button>
          </div>
          {jobs.job && <JobProgress job={jobs.job} onClose={jobs.clear} />}
        </div>
      </section>

      <section className="ac-surface">
        <div className="ac-row ac-row--between ac-row--lg" style={{ padding: '12px 20px' }}>
          <h2 className="ac-title">PFA-uri</h2>
          <span className="ac-switchrow">
            <Switch label="Doar excepții" checked={nav.onlyExceptions} onChange={(checked) => nav.openMonth(period, checked)} />
            Doar excepții
          </span>
        </div>
        {overview.error && <ErrorBlock message={overview.error} onRetry={overview.reload} />}
        {!data && !overview.error && <LoadingBlock />}
        {data && rows.length === 0 && (
          <div style={{ padding: '0 20px' }}>
            <EmptyText>{nav.onlyExceptions || statusFilter ? 'Nicio excepție în filtrul curent.' : 'Niciun PFA activ în această lună.'}</EmptyText>
          </div>
        )}
        {rows.length > 0 && (
          <div className={`ac-tablewrap ac-tablewrap--flat${overview.loading ? ' ac-dim' : ''}`}>
            <table className="p-table" style={{ minWidth: 960 }}>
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
                  <tr
                    key={row.pfaId}
                    className="ac-tr-link"
                    tabIndex={0}
                    role="link"
                    aria-label={`Deschide dosarul ${row.pfaName}`}
                    onClick={() => openRow(row)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') openRow(row)
                    }}
                  >
                    <td style={{ maxWidth: 320 }}>
                      <span className="ac-name">{row.pfaName}</span>
                      {firstReason(row) && <span className="ac-caption">{firstReason(row)}</span>}
                    </td>
                    <td>
                      <Figures figures={row.bolt} />
                    </td>
                    <td>
                      <Figures figures={row.uber} />
                    </td>
                    {DECLARATION_TYPES.map((type) => {
                      const cell = row.declarations[type]
                      return (
                        <td key={type}>
                          <div className="ac-stack" style={{ gap: 4, alignItems: 'flex-start' }}>
                            <span className="ac-nowrap">{cell.amount === null ? EMPTY : formatLei(cell.amount)}</span>
                            <AccountingBadge descriptor={cell.status ? DECLARATION_STATUS[cell.status] : null} />
                          </div>
                        </td>
                      )
                    })}
                    <td>
                      <AccountingBadge descriptor={PFA_MONTH_STATUS[row.status]} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
