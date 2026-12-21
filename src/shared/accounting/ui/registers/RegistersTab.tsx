import { Fragment, useState } from 'react'
import { LuChevronDown, LuChevronUp, LuFileText, LuTriangleAlert } from 'react-icons/lu'

import { IconButton } from '../../../../components/dashboard/pfa-ui'
import { accountingApi } from '../../api/accountingApi'
import type { RefRow, RegisterExceptionItem, RjipRow } from '../../api/types'
import { formatAmount, formatDate, formatPeriod } from '../../format'
import { REF_STATUS, REGISTER_EXCEPTION_LABEL } from '../../statusLabels'
import { AccountingBadge, EmptyText, ErrorBlock, LoadingBlock, SelectField } from '../components'
import { LinkDocumentDialog } from '../expenses/LinkDocumentDialog'
import { PeriodsPanel } from '../ledger/PeriodsPanel'
import { useAction } from '../notify'
import type { DossierTabProps } from '../pfa/PfaDossierView'
import { downloadBlob, openBlob, useApi } from '../useApi'
import { currentCalendarPeriod } from '../workspace/status'
import { AssetsCard } from './AssetsCard'
import { ExceptionActions, PendingList } from './ExceptionActions'
import { InventoryCard } from './InventoryCard'
import { RegisterStatusBar } from './RegisterStatusBar'
import { YearCard } from './YearCard'
import { useRegisterExceptions, type PendingItem, type RegisterPending } from './useRegisterExceptions'
import { exportName } from './exportName'
import { ExportButtons, YearSelect } from './registerParts'
import { RegisterGuide, type RegisterSection } from './RegisterGuide'
import { DateField } from '../../../../components/common/DateField'
import { MonthField } from '../../../../components/common/MonthField'

const cell = (value: number) => (value ? formatAmount(value) : '')

/** Anii pentru selectoare: de la începutul colaborării până la anul curent al dosarului. */
function yearsOf(startDate: string, lastYear: number): number[] {
  const first = Number(startDate.slice(0, 4))
  return Array.from({ length: lastYear - first + 1 }, (_, index) => lastYear - index)
}

interface PendingProps {
  pending: RegisterPending
  onDocument: (item: RegisterExceptionItem) => void
}

/** Rândurile din registru care așteaptă un răspuns; documentul fără plată n-are încă rând, deci apare ca întrebare. */
function pendingRows(items: PendingItem[], rows: RjipRow[], range: { from: string; to: string }) {
  return items
    .filter(({ item }) => item.date >= range.from && item.date <= range.to)
    .map((entry) => ({ ...entry, rows: rows.filter((row) => row.ledgerEntryId === entry.item.ledgerEntryId) }))
}

function RjipCard({ summary, year, version, pending, onDocument }: DossierTabProps & PendingProps & { year: number; version: number }) {
  const { busy, run } = useAction()
  const [mode, setMode] = useState<'year' | 'month' | 'custom'>('year')
  const [month, setMonth] = useState(currentCalendarPeriod())
  const [from, setFrom] = useState(`${year}-01-01`)
  const [to, setTo] = useState(`${year}-12-31`)
  const monthEnd = (period: string) => {
    const [y, m] = period.split('-').map(Number)
    return `${period}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`
  }
  const range =
    mode === 'year' ? { from: `${year}-01-01`, to: `${year}-12-31` } : mode === 'month' ? { from: `${month}-01`, to: monthEnd(month) } : { from, to }
  const rjip = useApi(() => accountingApi.registers.getRjip(summary.id, range), [summary.id, range.from, range.to, version])
  const data = rjip.data
  const totals = new Map((data?.monthTotals ?? []).map((total) => [total.period, total]))
  const toResolve = data ? pendingRows(pending.pending ?? [], data.rows, range) : []
  const waiting = new Set(toResolve.map(({ item }) => item.ledgerEntryId))
  const periods = [...new Set((data?.rows ?? []).map((row) => row.date.slice(0, 7)))]
  const ready = data !== null && (pending.pending !== null || pending.error !== null)

  const renderRow = (row: RjipRow, key: string) => (
    <tr key={key} className={row.exception ? 'ac-row-exc' : undefined}>
      <td className="ac-muted">{row.no ?? ''}</td>
      <td className="ac-nowrap">{formatDate(row.date)}</td>
      <td title={row.document}>
        <div className="ac-rjip__doc">
          {row.source && (
            <IconButton
              size="sm"
              icon={LuFileText}
              label="Deschide documentul"
              disabled={busy !== null}
              onClick={() => run(`doc-${row.ledgerEntryId}`, async () => openBlob(await accountingApi.registers.sourceFile(row.source!)))}
            />
          )}
          <span className="ac-ellipsis">{row.document}</span>
        </div>
      </td>
      <td>
        <div className="ac-rjip__op" title={[row.operation, row.bankDetails].filter(Boolean).join(' · ')}>
          {row.exception && <LuTriangleAlert aria-label={REGISTER_EXCEPTION_LABEL[row.exception]} />}
          <span className="ac-ellipsis">{row.operation}</span>
        </div>
      </td>
      <td className="p-r ac-num">{cell(row.cashIn)}</td>
      <td className="p-r ac-num">{cell(row.bankIn)}</td>
      <td className="p-r ac-num">{cell(row.cashOut)}</td>
      <td className="p-r ac-num">{cell(row.bankOut)}</td>
    </tr>
  )

  return (
    <section className="ac-surface">
      <div className="ac-stack" style={{ padding: 20 }}>
        <div className="ac-row ac-row--between ac-row--lg">
          <h2 className="ac-title">Registrul-jurnal de încasări și plăți</h2>
          <ExportButtons
            csv
            busy={busy !== null}
            onExport={(format) =>
              run('rjip', async () => {
                const blob = await accountingApi.registers.exportRjip(summary.id, range, format)
                downloadBlob(blob, exportName(`RJIP_${summary.cui}_${range.from}_${range.to}`, blob, format))
              })
            }
          />
        </div>
        <div className="ac-toolbar" style={{ padding: 0 }}>
          <div style={{ minWidth: 160 }}>
            <SelectField
              label="Interval"
              value={mode}
              onChange={(value: typeof mode) => setMode(value)}
              options={[
                { value: 'year', label: `Anul ${year}` },
                { value: 'month', label: 'O lună' },
                { value: 'custom', label: 'Interval' },
              ]}
            />
          </div>
          {mode === 'month' && <MonthField label="Luna" value={month} onChange={(value) => setMonth(value)} />}
          {mode === 'custom' && (
            <>
              <DateField label="De la" value={from} onChange={(value) => setFrom(value)} />
              <DateField label="Până la" value={to} onChange={(value) => setTo(value)} />
            </>
          )}
        </div>
      </div>
      {rjip.error && <ErrorBlock message={rjip.error} onRetry={rjip.reload} />}
      {pending.error && <ErrorBlock message={pending.error} onRetry={pending.reload} />}
      {!ready && !rjip.error && <LoadingBlock />}
      {ready && data.rows.length === 0 && toResolve.length === 0 && (
        <div style={{ padding: '0 20px 20px' }}>
          <EmptyText>Nicio operațiune în interval.</EmptyText>
        </div>
      )}
      {ready && (data.rows.length > 0 || toResolve.length > 0) && (
        <div className="ac-tablewrap ac-tablewrap--flat ac-rjipwrap">
          {/* QA 24: lățimi fixe; Explicații ia restul și se trunchiază (textul întreg în tooltip), fără coloane ascunse la 1366 px. */}
          <table className="p-table ac-table--dense ac-sticky ac-rjip">
            <thead>
              <tr>
                <th style={{ width: 68 }}>Nr. crt.</th>
                <th style={{ width: 96 }}>Data</th>
                <th style={{ width: 220 }}>Document</th>
                <th>Explicații</th>
                <th className="p-r" style={{ width: 100 }}>Încasări numerar</th>
                <th className="p-r" style={{ width: 100 }}>Încasări bancă</th>
                <th className="p-r" style={{ width: 100 }}>Plăți numerar</th>
                <th className="p-r" style={{ width: 100 }}>Plăți bancă</th>
              </tr>
            </thead>
            <tbody>
              {toResolve.length > 0 && (
                <tr className="ac-rjip__group">
                  <td colSpan={8}>De rezolvat ({toResolve.length})</td>
                </tr>
              )}
              {toResolve.map(({ item, kind, rows }) => (
                <Fragment key={item.ledgerEntryId}>
                  {rows.map((row, index) => renderRow(row, `${row.ledgerEntryId}-${index}`))}
                  {rows.length === 0 && (
                    <tr className="ac-row-exc">
                      <td />
                      <td className="ac-nowrap">{formatDate(item.date)}</td>
                      <td>{item.bankDetails}</td>
                      <td>
                        <div className="ac-rjip__op">
                          <LuTriangleAlert aria-label={REGISTER_EXCEPTION_LABEL[kind]} />
                          <span className="ac-ellipsis">Document fără plată</span>
                        </div>
                      </td>
                      <td colSpan={4} className="p-r ac-num ac-muted">
                        {item.amount !== 0 && formatAmount(Math.abs(item.amount))}
                      </td>
                    </tr>
                  )}
                  <tr className="ac-row-exc ac-rjip__resolve">
                    <td colSpan={8}>
                      <div className="ac-rjip__actions">
                        {item.reason && <p>{item.reason}</p>}
                        {!summary.readOnly && <ExceptionActions item={item} kind={kind} pending={pending} onDocument={onDocument} />}
                      </div>
                    </td>
                  </tr>
                </Fragment>
              ))}
              {periods.map((period) => {
                const total = totals.get(period)
                return (
                  <Fragment key={period}>
                    {data.rows
                      .filter((row) => row.date.startsWith(period) && !waiting.has(row.ledgerEntryId))
                      .map((row, index) => renderRow(row, `${row.ledgerEntryId}-${index}`))}
                    {total && (
                      <tr className="p-table__total">
                        <td colSpan={4}>Total {formatPeriod(period)}</td>
                        <td className="p-r ac-num">{formatAmount(total.cashIn)}</td>
                        <td className="p-r ac-num">{formatAmount(total.bankIn)}</td>
                        <td className="p-r ac-num">{formatAmount(total.cashOut)}</td>
                        <td className="p-r ac-num">{formatAmount(total.bankOut)}</td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

/** Un rând REF cu drill-down până la înregistrări și lunile de amortizare. */
export function RefRowView({ row }: { row: RefRow }) {
  const [open, setOpen] = useState(false)
  const contributions = row.contributions ?? []
  return (
    <>
      <tr className={contributions.length > 0 ? 'ac-tr-click' : undefined} onClick={contributions.length > 0 ? () => setOpen((value) => !value) : undefined}>
        <td style={{ width: 48 }}>
          {contributions.length > 0 && (
            <IconButton
              size="sm"
              icon={open ? LuChevronUp : LuChevronDown}
              label={open ? 'Ascunde operațiunile' : 'Arată operațiunile'}
              onClick={(event) => {
                event.stopPropagation()
                setOpen((value) => !value)
              }}
            />
          )}
        </td>
        <td>{row.calculationElement}</td>
        <td className="p-r ac-num" style={{ fontWeight: 600 }}>
          {formatAmount(row.value)}
        </td>
      </tr>
      {open && contributions.length > 0 && (
        <tr>
          <td colSpan={3} className="ac-sub-td">
            <div className="ac-drill">
              <table className="p-table">
                <tbody>
                  {contributions.map((item, index) => (
                    <tr key={`${item.ledgerEntryId ?? item.assetId}-${index}`}>
                      <td className="ac-nowrap" style={{ width: 110 }}>
                        {formatDate(item.date)}
                      </td>
                      <td>{item.label}</td>
                      <td className="p-r ac-num">{formatAmount(item.value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </td>
        </tr>
      )}
    </>
  )
}

function RefCard({ summary, year, version, pending, onDocument }: DossierTabProps & PendingProps & { year: number; version: number }) {
  const { busy, run } = useAction()
  const ref = useApi(() => accountingApi.registers.getRef(summary.id, year), [summary.id, year, version])
  const data = ref.data

  return (
    <section className="ac-surface">
      <div className="ac-row ac-row--between ac-row--lg" style={{ padding: 20 }}>
        <div className="ac-row">
          <h2 className="ac-title">Registrul de evidență fiscală {year}</h2>
          {data && (
            <AccountingBadge
              descriptor={data.status === 'INTERMEDIATE' ? { ...REF_STATUS.INTERMEDIATE, label: `Situație intermediară la ${formatDate(data.asOf)}` } : REF_STATUS[data.status]}
            />
          )}
        </div>
        <ExportButtons
          busy={busy !== null}
          onExport={(format) =>
            run('ref', async () => {
              const blob = await accountingApi.registers.exportRef(summary.id, year, format, data?.asOf ?? undefined)
              downloadBlob(blob, exportName(`REF_${summary.cui}_${year}`, blob, format))
            })
          }
        />
      </div>
      {pending.pending !== null && pending.pending.length > 0 && (
        <div style={{ padding: '0 20px' }}>
          <PendingList items={pending.pending} pending={pending} readOnly={summary.readOnly} onDocument={onDocument} />
        </div>
      )}
      {ref.error && <ErrorBlock message={ref.error} onRetry={ref.reload} />}
      {!data && !ref.error && <LoadingBlock />}
      {data && (
        <div className="ac-tablewrap ac-tablewrap--flat">
          <table className="p-table ac-table--dense">
            <thead>
              <tr>
                <th />
                <th>Element de calcul</th>
                <th className="p-r">Valoare</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row) => (
                <RefRowView key={row.calculationElement} row={row} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

/** Tabul „Registre”: starea, RJIP, REF, activele, inventarul și anul contabil (spec registre §3–§8). */
export function RegistersTab(props: DossierTabProps) {
  const lastYear = Number(currentCalendarPeriod().slice(0, 4))
  const years = yearsOf(props.summary.engagement.startDate, lastYear)
  const [year, setYear] = useState(years[0])
  const [version, setVersion] = useState(0)
  const [section, setSection] = useState<RegisterSection>('rjip')
  const changed = () => setVersion((value) => value + 1)
  const pending = useRegisterExceptions(props.summary.id, year, version, changed)
  /** Plata căreia îi cauți documentul, chiar din registru. */
  const [linking, setLinking] = useState<RegisterExceptionItem | null>(null)

  return (
    <div className="ac-stack ac-stack--lg">
      <RegisterGuide value={section} onChange={setSection} />
      <div className="ac-row ac-row--lg">
        <YearSelect years={years} year={year} onChange={setYear} />
        <RegisterStatusBar pfaId={props.summary.id} year={year} version={version} />
      </div>
      {section === 'rjip' && <RjipCard key={`rjip-${year}`} {...props} year={year} version={version} pending={pending} onDocument={setLinking} />}
      {section === 'ref' && <RefCard key={`ref-${year}`} {...props} year={year} version={version} pending={pending} onDocument={setLinking} />}
      {section === 'assets' && <AssetsCard {...props} onChanged={changed} />}
      {section === 'inventory' && <InventoryCard {...props} year={year} onChanged={changed} />}
      {section === 'year' && (
        <>
          <YearCard key={`year-${year}-${version}`} {...props} year={year} onChanged={changed} />
          <PeriodsPanel
            summary={props.summary}
            onChanged={() => {
              changed()
              props.onSummaryChanged()
            }}
          />
        </>
      )}
      {linking && (
        <LinkDocumentDialog
          pfaId={props.summary.id}
          payment={{
            id: linking.ledgerEntryId,
            date: linking.date,
            amount: linking.amount,
            counterparty: null,
            description: linking.bankDetails,
            source: linking.options.length > 0 ? 'BANK' : 'MANUAL',
          }}
          onClose={() => setLinking(null)}
          onLinked={changed}
        />
      )}
    </div>
  )
}
