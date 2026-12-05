import { useState } from 'react'
import { LuChevronLeft, LuChevronRight, LuDownload, LuPaperclip, LuPencil, LuPlus, LuReceipt, LuTrash2 } from 'react-icons/lu'

import type { CashFile, CashRegister, ZReport, ZReportState } from '../../../../../services/cashRegister.service'
import { downloadBlob } from '../../../../../shared/accounting/ui/useApi'
import { formatAmount } from '../../../../../shared/money'
import { Button, Card, Empty, IconButton, Money, Search, Segmented, Status, cx, type Tone } from '../../../pfa-ui'
import { at, boundsOf, cashOf, dayLabel, isoOf, monthLabel, monthOf, reportsCsv, reportsOf, shiftAnchor, type ZPeriod } from './cashRegisterUtils'

const STATE: Record<ZReportState, { label: string; tone: Tone }> = {
  REGISTERED: { label: 'În RJIP', tone: 'pos' },
  IN_REVIEW: { label: 'La verificare', tone: 'warn' },
  ZERO: { label: 'Fără încasări', tone: 'neutral' },
}

const PERIODS: ReadonlyArray<{ value: ZPeriod; label: string }> = [
  { value: 'day', label: 'Zi' },
  { value: 'week', label: 'Săptămână' },
  { value: 'month', label: 'Lună' },
  { value: 'all', label: 'Toate' },
]

const WEEKDAYS = ['L', 'Ma', 'Mi', 'J', 'V', 'S', 'D']

function periodTitle(period: ZPeriod, anchor: string, from: string, to: string): string {
  if (period === 'all') return 'Toate rapoartele'
  if (period === 'month') return monthLabel(monthOf(anchor))
  if (period === 'day') return dayLabel(anchor)
  return `${at(from).toLocaleDateString('ro-RO', { day: 'numeric', month: 'short' })} – ${at(to).toLocaleDateString('ro-RO', { day: 'numeric', month: 'short' })}`
}

/** Rapoartele Z: perioada, lista și calendarul lunii. */
export function ZReportsTab({
  register,
  anchor,
  onAnchor,
  busy,
  onAdd,
  onEdit,
  onDelete,
  onFile,
}: {
  register: CashRegister
  anchor: string
  onAnchor: (anchor: string) => void
  busy: boolean
  onAdd: () => void
  onEdit: (report: ZReport) => void
  onDelete: (report: ZReport) => void
  onFile: (file: CashFile) => void
}) {
  const [period, setPeriod] = useState<ZPeriod>('month')
  const [search, setSearch] = useState('')

  const [from, to] = boundsOf(period, anchor)
  const needle = search.trim().toLocaleLowerCase('ro')
  const reports = register.reports.filter((report) => report.date >= from && report.date <= to && (!needle || report.number.toLocaleLowerCase('ro').includes(needle)))
  const exportCsv = () => downloadBlob(reportsCsv(reports), 'RIDElance_rapoarte_Z.csv')

  return (
    <div className="p-grid p-grid--main">
      <Card
        flush
        bare
        title={periodTitle(period, anchor, from, to)}
        meta={reports.length ? `${reports.length === 1 ? '1 raport' : `${reports.length} rapoarte`} · ${formatAmount(cashOf(reports))} lei` : undefined}
        aside={
          period !== 'all' && (
            <div className="p-row" style={{ gap: 2 }}>
              <IconButton size="sm" icon={LuChevronLeft} label="Perioada anterioară" onClick={() => onAnchor(shiftAnchor(anchor, period, -1))} />
              <IconButton size="sm" icon={LuChevronRight} label="Perioada următoare" onClick={() => onAnchor(shiftAnchor(anchor, period, 1))} />
            </div>
          )
        }
        footer={
          <>
            <span className="p-xs p-subtle">Fără încasări directe nu declari nicio sumă.</span>
            <span className="p-spacer" />
            <Button size="sm" variant="ghost" icon={LuDownload} disabled={!reports.length} onClick={exportCsv}>
              Export CSV
            </Button>
          </>
        }
      >
        <div className="p-filters" style={{ padding: '10px 16px', borderBottom: '1px solid var(--line)' }}>
          <Segmented label="Perioada" value={period} options={PERIODS} onChange={setPeriod} />
          <Search value={search} onChange={setSearch} placeholder="Caută număr Z" />
        </div>
        {reports.length === 0 ? (
          <Empty
            icon={LuReceipt}
            title="Niciun raport în perioadă"
            action={
              <Button size="sm" icon={LuPlus} onClick={onAdd}>
                Adaugă raport Z
              </Button>
            }
          />
        ) : (
          <ul className="p-list" data-testid="z-reports">
            {reports.map((report) => (
              <ReportRow key={report.id} report={report} busy={busy} onEdit={onEdit} onDelete={onDelete} onFile={onFile} />
            ))}
          </ul>
        )}
      </Card>

      <Card
        title={monthLabel(monthOf(anchor))}
        aside={
          <div className="p-row" style={{ gap: 2 }}>
            <IconButton size="sm" icon={LuChevronLeft} label="Luna anterioară" onClick={() => onAnchor(shiftAnchor(anchor, 'month', -1))} />
            <IconButton size="sm" icon={LuChevronRight} label="Luna următoare" onClick={() => onAnchor(shiftAnchor(anchor, 'month', 1))} />
          </div>
        }
      >
        <MonthCalendar
          register={register}
          month={monthOf(anchor)}
          selected={period === 'day' ? anchor : null}
          onDay={(day) => {
            setPeriod('day')
            onAnchor(day)
          }}
        />
      </Card>
    </div>
  )
}

function ReportRow({ report, busy, onEdit, onDelete, onFile }: { report: ZReport; busy: boolean; onEdit: (report: ZReport) => void; onDelete: (report: ZReport) => void; onFile: (file: CashFile) => void }) {
  const { file } = report
  return (
    <li className="p-item--wrap">
      <div className="p-item__main">
        <div className="p-item__title">Raport Z nr. {report.number}</div>
        <div className="p-item__sub">{dayLabel(report.date)}</div>
      </div>
      <div className="p-item__end">
        <Status tone={STATE[report.state].tone}>{STATE[report.state].label}</Status>
        <Money value={report.cash} className="p-strong" style={{ minWidth: 96, textAlign: 'right' }} />
        <div className="p-row" style={{ gap: 0, minWidth: 92, justifyContent: 'flex-end' }}>
          {file && <IconButton size="sm" icon={LuPaperclip} label={`Deschide documentul raportului ${report.number}`} onClick={() => onFile(file)} />}
          {report.canEdit && (
            <>
              <IconButton size="sm" icon={LuPencil} label={`Editează raportul ${report.number}`} disabled={busy} onClick={() => onEdit(report)} />
              <IconButton size="sm" icon={LuTrash2} label={`Șterge raportul ${report.number}`} disabled={busy} onClick={() => onDelete(report)} />
            </>
          )}
        </div>
      </div>
    </li>
  )
}

function MonthCalendar({ register, month, selected, onDay }: { register: CashRegister; month: string; selected: string | null; onDay: (day: string) => void }) {
  const first = at(`${month}-01`)
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  const offset = (first.getDay() + 6) % 7
  const reports = reportsOf(register.reports, month)

  return (
    <div className="p-cal">
      {WEEKDAYS.map((day) => (
        <span key={day} className="p-cal__wd">
          {day}
        </span>
      ))}
      {Array.from({ length: days }, (_, index) => {
        const day = isoOf(new Date(first.getFullYear(), first.getMonth(), index + 1, 12))
        const own = reports.filter((report) => report.date === day)
        const total = cashOf(own)
        return (
          <button
            key={day}
            type="button"
            className={cx('p-cal__day', own.length > 0 && 'p-cal__day--on', selected === day && 'p-cal__day--sel', day === register.today && 'p-cal__day--today')}
            style={index === 0 ? { gridColumnStart: offset + 1 } : undefined}
            aria-label={own.length ? `${dayLabel(day)}, ${formatAmount(total)} lei` : dayLabel(day)}
            onClick={() => onDay(day)}
          >
            <span>{index + 1}</span>
            {own.length > 0 && <small>{formatAmount(total)}</small>}
          </button>
        )
      })}
    </div>
  )
}
