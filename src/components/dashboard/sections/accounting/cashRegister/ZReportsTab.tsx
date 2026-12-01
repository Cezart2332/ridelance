import { useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material'
import AttachFileRoundedIcon from '@mui/icons-material/AttachFileRounded'
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded'
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded'
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded'
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'

import type { CashFile, CashRegister, ZReport, ZReportState } from '../../../../../services/cashRegister.service'
import { downloadBlob } from '../../../../../shared/accounting/ui/useApi'
import { formatAmount, formatLei } from '../../../../../shared/money'
import { DASHBOARD_TOKENS as T } from '../../../dashboardTheme'
import { Panel, pillToggleSx, StatusChip, type StatusTone } from '../../../ui'
import { at, boundsOf, cashOf, dayLabel, isoOf, monthLabel, monthOf, reportsCsv, reportsOf, shiftAnchor, type ZPeriod } from './cashRegisterUtils'

const STATE: Record<ZReportState, { label: string; tone: StatusTone }> = {
  REGISTERED: { label: 'Înregistrat în RJIP', tone: 'active' },
  IN_REVIEW: { label: 'La verificare', tone: 'warning' },
  ZERO: { label: 'Fără încasări', tone: 'neutral' },
}

const PERIODS: { key: ZPeriod; label: string }[] = [
  { key: 'day', label: 'Zi' },
  { key: 'week', label: 'Săptămână' },
  { key: 'month', label: 'Lună' },
  { key: 'all', label: 'Toate' },
]

const WEEKDAYS = ['L', 'Ma', 'Mi', 'J', 'V', 'S', 'D']

/** Rapoartele Z: filtrul pe perioadă, lista, calendarul lunii și extrasul din registru. */
export function ZReportsTab({
  register,
  anchor,
  onAnchor,
  busy,
  onAdd,
  onEdit,
  onDelete,
  onFile,
  onMonth,
}: {
  register: CashRegister
  anchor: string
  onAnchor: (anchor: string) => void
  busy: boolean
  onAdd: () => void
  onEdit: (report: ZReport) => void
  onDelete: (report: ZReport) => void
  onFile: (file: CashFile) => void
  onMonth: () => void
}) {
  const [period, setPeriod] = useState<ZPeriod>('month')
  const [search, setSearch] = useState('')
  const [rjipOpen, setRjipOpen] = useState(false)

  const [from, to] = boundsOf(period, anchor)
  const needle = search.trim().toLocaleLowerCase('ro')
  const reports = register.reports.filter(
    (report) => report.date >= from && report.date <= to && (!needle || report.number.toLocaleLowerCase('ro').includes(needle)),
  )
  const exportCsv = () => downloadBlob(reportsCsv(reports), 'RIDElance_rapoarte_Z.csv')

  return (
    <Stack spacing={2}>
      <Panel
        title="Istoric rapoarte Z"
        action={
          <Button size="small" variant="outlined" startIcon={<DownloadRoundedIcon />} disabled={!reports.length} onClick={exportCsv} sx={{ flexShrink: 0 }}>
            Export CSV
          </Button>
        }
      >
        <Stack direction="row" useFlexGap sx={{ gap: 1, alignItems: 'center', flexWrap: 'wrap', mb: 1.5 }}>
          <ToggleButtonGroup exclusive size="small" value={period} onChange={(_, value: ZPeriod | null) => value && setPeriod(value)} sx={pillToggleSx} aria-label="Perioada">
            {PERIODS.map(({ key, label }) => (
              <ToggleButton key={key} value={key}>{label}</ToggleButton>
            ))}
          </ToggleButtonGroup>
          {period !== 'all' && (
            <Stack direction="row" sx={{ alignItems: 'center' }}>
              <IconButton aria-label="Perioada anterioară" onClick={() => onAnchor(shiftAnchor(anchor, period, -1))}>
                <ChevronLeftRoundedIcon />
              </IconButton>
              <TextField
                size="small"
                type={period === 'month' ? 'month' : 'date'}
                value={period === 'month' ? monthOf(anchor) : anchor}
                onChange={(event) => {
                  const value = event.target.value
                  onAnchor(value ? (value.length === 7 ? `${value}-01` : value) : register.today)
                }}
                slotProps={{ htmlInput: { 'aria-label': 'Perioada afișată' } }}
              />
              <IconButton aria-label="Perioada următoare" onClick={() => onAnchor(shiftAnchor(anchor, period, 1))}>
                <ChevronRightRoundedIcon />
              </IconButton>
            </Stack>
          )}
          <TextField
            size="small"
            placeholder="Caută număr Z"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            sx={{ ml: { md: 'auto' }, width: { xs: '100%', sm: 180 } }}
            slotProps={{ htmlInput: { 'aria-label': 'Caută număr Z' } }}
          />
        </Stack>

        {reports.length === 0 ? (
          <Stack sx={{ alignItems: 'center', gap: 1.5, py: 4 }}>
            <Typography sx={{ color: T.textMuted, textAlign: 'center' }}>Nu există rapoarte pentru perioada selectată.</Typography>
            <Button variant="contained" onClick={onAdd}>Adaugă raport Z</Button>
          </Stack>
        ) : (
          <>
            <Box data-testid="z-reports">
              {reports.map((report) => (
                <ReportRow key={report.id} report={report} busy={busy} onEdit={onEdit} onDelete={onDelete} onFile={onFile} />
              ))}
            </Box>
            <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 2, pt: 1.5, borderTop: `1px solid ${T.border}` }}>
              <Typography sx={{ color: T.textMuted, fontSize: '0.85rem' }}>{reports.length === 1 ? '1 raport' : `${reports.length} rapoarte`}</Typography>
              <Typography sx={{ fontWeight: 800, color: T.ink }}>Total {formatLei(cashOf(reports))}</Typography>
            </Stack>
          </>
        )}

        <Alert severity="info" sx={{ mt: 2 }}>
          Nu ai avut încasări directe? Nu declara o sumă fictivă. Documentele originale rămân în arhiva PFA-ului.
        </Alert>
      </Panel>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1.5fr) minmax(0, 1fr)' }, gap: 2 }}>
        <Panel
          title="Calendar fiscal"
          action={
            <Stack direction="row" sx={{ alignItems: 'center' }}>
              <IconButton size="small" aria-label="Luna anterioară" onClick={() => onAnchor(shiftAnchor(anchor, 'month', -1))}>
                <ChevronLeftRoundedIcon fontSize="small" />
              </IconButton>
              <Typography sx={{ fontWeight: 700, fontSize: '0.85rem', minWidth: 120, textAlign: 'center' }}>{monthLabel(monthOf(anchor))}</Typography>
              <IconButton size="small" aria-label="Luna următoare" onClick={() => onAnchor(shiftAnchor(anchor, 'month', 1))}>
                <ChevronRightRoundedIcon fontSize="small" />
              </IconButton>
            </Stack>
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
        </Panel>
        <Panel title="Contabilitatea ta">
          <LinkRow label="Registru-jurnal de încasări și plăți" action="Vezi" onClick={() => setRjipOpen(true)} />
          <LinkRow label="Închidere lunară" action="Deschide" onClick={onMonth} />
        </Panel>
      </Box>

      {rjipOpen && <RjipDialog reports={reports} onExport={exportCsv} onClose={() => setRjipOpen(false)} />}
    </Stack>
  )
}

function ReportRow({
  report,
  busy,
  onEdit,
  onDelete,
  onFile,
}: {
  report: ZReport
  busy: boolean
  onEdit: (report: ZReport) => void
  onDelete: (report: ZReport) => void
  onFile: (file: CashFile) => void
}) {
  const { file } = report
  return (
    <Stack direction="row" useFlexGap sx={{ alignItems: 'center', gap: 1.5, py: 1.25, flexWrap: 'wrap', borderTop: `1px solid ${T.border}` }}>
      <Typography sx={{ color: T.textMuted, fontSize: '0.85rem', width: 100, flexShrink: 0 }}>{dayLabel(report.date)}</Typography>
      <Typography sx={{ fontWeight: 600, color: T.ink, flex: '1 1 150px', minWidth: 0, overflowWrap: 'anywhere' }}>Raport Z nr. {report.number}</Typography>
      <Typography sx={{ fontWeight: 800, color: T.ink, whiteSpace: 'nowrap', minWidth: { md: 110 }, textAlign: 'right' }}>{formatLei(report.cash)}</Typography>
      <StatusChip label={STATE[report.state].label} tone={STATE[report.state].tone} size="sm" />
      <Stack direction="row" sx={{ ml: 'auto', minWidth: { md: 112 }, justifyContent: 'flex-end' }}>
        {file && (
          <Tooltip title={file.name}>
            <IconButton size="small" aria-label={`Deschide documentul raportului ${report.number}`} onClick={() => onFile(file)}>
              <AttachFileRoundedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
        {report.canEdit && (
          <>
            <IconButton size="small" aria-label={`Editează raportul ${report.number}`} disabled={busy} onClick={() => onEdit(report)}>
              <EditOutlinedIcon fontSize="small" />
            </IconButton>
            <IconButton size="small" aria-label={`Șterge raportul ${report.number}`} disabled={busy} onClick={() => onDelete(report)}>
              <DeleteOutlineRoundedIcon fontSize="small" />
            </IconButton>
          </>
        )}
      </Stack>
    </Stack>
  )
}

function MonthCalendar({ register, month, selected, onDay }: { register: CashRegister; month: string; selected: string | null; onDay: (day: string) => void }) {
  const first = at(`${month}-01`)
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  const offset = (first.getDay() + 6) % 7
  const reports = reportsOf(register.reports, month)

  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 0.5 }}>
      {WEEKDAYS.map((day) => (
        <Typography key={day} sx={{ textAlign: 'center', color: T.textMuted, fontSize: '0.72rem', py: 0.5 }}>{day}</Typography>
      ))}
      {Array.from({ length: days }, (_, index) => {
        const day = isoOf(new Date(first.getFullYear(), first.getMonth(), index + 1, 12))
        const own = reports.filter((report) => report.date === day)
        return (
          <Box
            key={day}
            component="button"
            type="button"
            aria-label={own.length ? `${dayLabel(day)}, ${formatLei(cashOf(own))}` : dayLabel(day)}
            onClick={() => onDay(day)}
            sx={{
              gridColumnStart: index === 0 ? offset + 1 : undefined,
              minHeight: { xs: 42, sm: 52 },
              minWidth: 0,
              overflow: 'hidden',
              p: { xs: 0.5, sm: 0.75 },
              textAlign: 'left',
              font: 'inherit',
              fontSize: '0.78rem',
              fontWeight: own.length ? 800 : 500,
              cursor: 'pointer',
              color: own.length ? T.accent : T.textMuted,
              bgcolor: own.length ? T.accentWash : T.surface,
              border: `1px solid ${selected === day ? T.primary : 'transparent'}`,
              borderRadius: `${T.radius.sm}px`,
              '&:hover': { borderColor: T.borderHover },
            }}
          >
            {index + 1}
            {own.length > 0 && (
              <Box component="span" sx={{ display: 'block', fontSize: { xs: '0.6rem', sm: '0.7rem' }, whiteSpace: 'nowrap' }}>
                {formatAmount(cashOf(own))}
              </Box>
            )}
          </Box>
        )
      })}
    </Box>
  )
}

function LinkRow({ label, action, onClick }: { label: string; action: string; onClick: () => void }) {
  return (
    <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 2, py: 1, '& + &': { borderTop: `1px solid ${T.border}` } }}>
      <Typography sx={{ fontWeight: 600, color: T.ink }}>{label}</Typography>
      <Button size="small" onClick={onClick} sx={{ flexShrink: 0 }}>{action}</Button>
    </Stack>
  )
}

/** Cum apar rapoartele din filtru în registru: doar numerarul lor, nu registrul întreg. */
function RjipDialog({ reports, onExport, onClose }: { reports: ZReport[]; onExport: () => void; onClose: () => void }) {
  const rows = reports.filter((report) => report.state === 'REGISTERED').reverse()
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ fontWeight: 800 }}>RJIP · numerar din rapoarte Z</DialogTitle>
      <DialogContent>
        {rows.length === 0 ? (
          <Typography sx={{ color: T.textMuted }}>Nicio încasare în perioada selectată.</Typography>
        ) : (
          rows.map((report) => (
            <Stack key={report.id} direction="row" useFlexGap sx={{ gap: 1.5, py: 1, flexWrap: 'wrap', borderBottom: `1px solid ${T.border}` }}>
              <Typography sx={{ color: T.textMuted, fontSize: '0.85rem', width: 100 }}>{dayLabel(report.date)}</Typography>
              <Typography sx={{ flex: '1 1 140px', minWidth: 0, overflowWrap: 'anywhere' }}>Raport Z nr. {report.number}</Typography>
              <Typography sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{formatLei(report.cash)}</Typography>
            </Stack>
          ))
        )}
        <Typography sx={{ fontWeight: 800, pt: 1.5, textAlign: 'right' }}>Total {formatLei(cashOf(rows))}</Typography>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onExport} disabled={!rows.length}>Export CSV</Button>
        <Button variant="contained" onClick={onClose}>Închide</Button>
      </DialogActions>
    </Dialog>
  )
}
