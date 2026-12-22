import { Fragment, useState } from 'react'
import { LuChevronDown, LuChevronUp, LuFileText, LuTrash2, LuTriangleAlert } from 'react-icons/lu'

import { Badge, IconButton, Segmented } from '../../../../components/dashboard/pfa-ui'
import { accountingApi } from '../../api/accountingApi'
import type { RefRow, RegisterExceptionItem, RjipRow } from '../../api/types'
import { formatAmount, formatDate, formatLei, formatPeriod } from '../../format'
import { REF_STATUS, REGISTER_EXCEPTION_LABEL } from '../../statusLabels'
import { AccountingBadge, EmptyText, ErrorBlock, LoadingBlock, SelectField } from '../components'
import { RemoveDuplicateDialog, type Removal } from '../expenses/Duplicates'
import { duplicateText } from '../expenses/duplicateText'
import { LinkDocumentDialog } from '../expenses/LinkDocumentDialog'
import { PeriodsPanel } from '../ledger/PeriodsPanel'
import { useAction } from '../notify'
import type { DossierTabProps } from '../pfa/PfaDossierView'
import { downloadBlob, openBlob, useApi } from '../useApi'
import { currentCalendarPeriod } from '../workspace/status'
import { AssetsCard } from './AssetsCard'
import { PendingList } from './ExceptionActions'
import { InventoryCard } from './InventoryCard'
import { RegisterStatusBar } from './RegisterStatusBar'
import { YearCard } from './YearCard'
import { ScrollRows } from './ScrollRows'
import { useRegisterExceptions, type RegisterPending } from './useRegisterExceptions'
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
  /** Tabul „De rezolvat” în locul registrului. */
  resolving: boolean
  onResolving: (value: boolean) => void
}

/** Registrul sau ce așteaptă un răspuns în el, câte unul pe ecran. */
function RegisterViews({ count, pending, resolving, onResolving }: Omit<PendingProps, 'onDocument'> & { count: number }) {
  return (
    <>
      <div className="ac-toolbar ac-toolbar--split">
        <Segmented
          label="Arată"
          value={resolving ? 'todo' : 'register'}
          onChange={(next) => onResolving(next === 'todo')}
          options={[
            { value: 'register', label: 'Registru' },
            { value: 'todo', label: count > 0 ? `De rezolvat (${count})` : 'De rezolvat' },
          ]}
        />
      </div>
      {pending.error && <ErrorBlock message={pending.error} onRetry={pending.reload} />}
      {resolving && pending.pending === null && !pending.error && <LoadingBlock />}
    </>
  )
}

function RjipCard({ summary, year, version, pending, onDocument, resolving, onResolving, onChanged }: DossierTabProps & PendingProps & { year: number; version: number; onChanged: () => void }) {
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
  const toResolve = (pending.pending ?? []).filter(({ item }) => item.date >= range.from && item.date <= range.to)
  const periods = [...new Set((data?.rows ?? []).map((row) => row.date.slice(0, 7)))]

  const [removing, setRemoving] = useState<Removal | null>(null)
  const removable = !summary.readOnly && (data?.rows ?? []).some((row) => row.duplicate)
  const askRemove = (row: RjipRow) =>
    setRemoving({
      documentId: row.source?.kind === 'DOCUMENT' ? row.source.id : null,
      label: [formatDate(row.date), formatLei(row.cashOut || row.bankOut), row.operation].join(' · '),
      original: row.duplicate!,
      remove: () => accountingApi.ledger.removeDuplicateEntry(row.ledgerEntryId),
    })

  const openSource = (row: RjipRow) => run(`doc-${row.ledgerEntryId}`, async () => openBlob(await accountingApi.registers.sourceFile(row.source!)))
  const opener = (item: RegisterExceptionItem) => {
    const row = data?.rows.find((candidate) => candidate.ledgerEntryId === item.ledgerEntryId && candidate.source)
    return row && (() => void openSource(row))
  }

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
              onClick={() => void openSource(row)}
            />
          )}
          <span className="ac-ellipsis">{row.document}</span>
        </div>
      </td>
      <td>
        <div className="ac-rjip__op" title={[row.operation, row.bankDetails].filter(Boolean).join(' · ')}>
          {row.exception && <LuTriangleAlert aria-label={REGISTER_EXCEPTION_LABEL[row.exception]} />}
          <span className="ac-ellipsis">{row.operation}</span>
          {row.duplicate && (
            <Badge tone="warn" title={duplicateText(row.duplicate)}>
              Posibil duplicat
            </Badge>
          )}
        </div>
      </td>
      <td className="p-r ac-num">{cell(row.cashIn)}</td>
      <td className="p-r ac-num">{cell(row.bankIn)}</td>
      <td className="p-r ac-num">{cell(row.cashOut)}</td>
      <td className="p-r ac-num">{cell(row.bankOut)}</td>
      {removable && (
        <td className="ac-rjip__remove">
          {row.duplicate && <IconButton size="sm" className="p-neg" icon={LuTrash2} label="Șterge duplicatul" onClick={() => askRemove(row)} />}
        </td>
      )}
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
      <RegisterViews count={toResolve.length} pending={pending} resolving={resolving} onResolving={onResolving} />
      {resolving && pending.pending && <PendingList pending={pending} items={toResolve} readOnly={summary.readOnly} onDocument={onDocument} onOpen={opener} />}
      {!resolving && rjip.error && <ErrorBlock message={rjip.error} onRetry={rjip.reload} />}
      {!resolving && !data && !rjip.error && <LoadingBlock />}
      {!resolving && data?.rows.length === 0 && <EmptyText>Nicio operațiune în interval.</EmptyText>}
      {!resolving && data && data.rows.length > 0 && (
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
                {removable && <th style={{ width: 44 }} aria-label="Acțiuni" />}
              </tr>
            </thead>
            <tbody>
              {periods.map((period) => {
                const total = totals.get(period)
                return (
                  <Fragment key={period}>
                    {data.rows
                      .filter((row) => row.date.startsWith(period))
                      .map((row, index) => renderRow(row, `${row.ledgerEntryId}-${index}`))}
                    {total && (
                      <tr className="p-table__total">
                        <td colSpan={4}>Total {formatPeriod(period)}</td>
                        <td className="p-r ac-num">{formatAmount(total.cashIn)}</td>
                        <td className="p-r ac-num">{formatAmount(total.bankIn)}</td>
                        <td className="p-r ac-num">{formatAmount(total.cashOut)}</td>
                        <td className="p-r ac-num">{formatAmount(total.bankOut)}</td>
                        {removable && <td />}
                      </tr>
                    )}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      <RemoveDuplicateDialog removal={removing} onClose={() => setRemoving(null)} onRemoved={onChanged} />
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
        <td>
          <span className="ac-refname">
            {row.calculationElement}
            {contributions.length > 0 && <Badge>{contributions.length}</Badge>}
          </span>
        </td>
        <td className="p-r ac-num" style={{ fontWeight: 600 }}>
          {formatAmount(row.value)}
        </td>
      </tr>
      {open && contributions.length > 0 && (
        <tr>
          <td colSpan={3} className="ac-sub-td">
            <ScrollRows count={contributions.length}>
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
            </ScrollRows>
          </td>
        </tr>
      )}
    </>
  )
}

function RefCard({ summary, year, version, pending, onDocument, resolving, onResolving }: DossierTabProps & PendingProps & { year: number; version: number }) {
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
      <RegisterViews count={pending.pending?.length ?? 0} pending={pending} resolving={resolving} onResolving={onResolving} />
      {resolving && pending.pending && <PendingList pending={pending} items={pending.pending} readOnly={summary.readOnly} onDocument={onDocument} />}
      {!resolving && ref.error && <ErrorBlock message={ref.error} onRetry={ref.reload} />}
      {!resolving && !data && !ref.error && <LoadingBlock />}
      {!resolving && data && (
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
  const [resolving, setResolving] = useState(false)
  const views = { pending, onDocument: setLinking, resolving, onResolving: setResolving }

  return (
    <div className="ac-stack ac-stack--lg">
      <RegisterGuide value={section} onChange={setSection} />
      <div className="ac-row ac-row--lg">
        <YearSelect years={years} year={year} onChange={setYear} />
        <RegisterStatusBar pfaId={props.summary.id} year={year} version={version} />
      </div>
      {section === 'rjip' && <RjipCard key={`rjip-${year}`} {...props} {...views} year={year} version={version} onChanged={changed} />}
      {section === 'ref' && <RefCard key={`ref-${year}`} {...props} {...views} year={year} version={version} />}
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
