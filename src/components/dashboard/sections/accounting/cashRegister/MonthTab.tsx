import { Alert, Box, Button, Stack, TextField, Typography } from '@mui/material'

import type { CashFile, CashRegister } from '../../../../../services/cashRegister.service'
import { formatLei } from '../../../../../shared/money'
import { DASHBOARD_TOKENS as T } from '../../../dashboardTheme'
import { Panel, StatusChip } from '../../../ui'
import { cashOf, MONTH_STATE, monthLabel, monthOf, reportsOf } from './cashRegisterUtils'

/** Închiderea lunii: numerarul din raportul MF față de rapoartele Z, și istoricul lunilor. */
export function MonthTab({
  register,
  month,
  onMonth,
  onClose,
  onFile,
}: {
  register: CashRegister
  month: string
  onMonth: (month: string) => void
  onClose: () => void
  onFile: (file: CashFile) => void
}) {
  const reports = reportsOf(register.reports, month)
  const z = cashOf(reports)
  const saved = register.months.find((item) => item.period === month)
  const difference = saved ? Math.round((saved.cash - z) * 100) / 100 : null

  return (
    <Stack spacing={2}>
      <Panel
        title="Închidere lunară"
        action={
          <TextField
            size="small"
            type="month"
            value={month}
            onChange={(event) => onMonth(event.target.value || monthOf(register.today))}
            slotProps={{ htmlInput: { 'aria-label': 'Luna închiderii', max: monthOf(register.today) } }}
          />
        }
      >
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1.5fr) minmax(0, 1fr)' }, gap: 2 }}>
          <Box>
            <Line label="Rapoarte Z declarate" value={String(reports.length)} />
            <Line label="Numerar total din Z" value={formatLei(z)} />
            <Line label="Numerar total din MF" value={saved ? formatLei(saved.cash) : '—'} />
            <Line label="Diferență" value={difference === null ? '—' : formatLei(difference)} warning={Boolean(difference)} />
          </Box>
          <Stack sx={{ gap: 1.5, alignItems: 'flex-start', justifyContent: 'center' }}>
            <StatusChip {...(saved ? MONTH_STATE[saved.state] : { label: 'În așteptare', tone: 'neutral' as const })} />
            <Button variant="contained" disabled={month > monthOf(register.today)} onClick={onClose}>
              {saved ? 'Actualizează închiderea' : 'Închide luna'}
            </Button>
          </Stack>
        </Box>
        <Alert severity="info" sx={{ mt: 2 }}>
          Raportul MF nu adaugă o a doua încasare. Dacă nu separă numerarul de alte metode de plată, cere ajutor înainte de confirmare.
        </Alert>
      </Panel>

      <Panel title="Arhivă rapoarte MF">
        {register.months.length === 0 ? (
          <Typography sx={{ color: T.textMuted, py: 2 }}>Nicio închidere lunară înregistrată.</Typography>
        ) : (
          <Box data-testid="mf-months">
            {register.months.map((item) => (
              <Stack key={item.period} direction="row" useFlexGap sx={{ alignItems: 'center', gap: 1.5, py: 1.25, flexWrap: 'wrap', borderTop: `1px solid ${T.border}`, '&:first-of-type': { borderTop: 'none' } }}>
                <Button size="small" onClick={() => onMonth(item.period)} sx={{ justifyContent: 'flex-start', minWidth: 130, fontWeight: 700 }}>
                  {monthLabel(item.period)}
                </Button>
                <Typography sx={{ fontWeight: 800, color: T.ink, whiteSpace: 'nowrap', minWidth: { md: 110 } }}>{formatLei(item.cash)}</Typography>
                <StatusChip {...MONTH_STATE[item.state]} size="sm" />
                <Stack direction="row" useFlexGap sx={{ ml: 'auto', flexWrap: 'wrap', minWidth: 0 }}>
                  {item.files.map((file) => (
                    <Button key={file.id} size="small" onClick={() => onFile(file)} sx={{ maxWidth: 220 }}>
                      <Typography noWrap sx={{ fontSize: 'inherit', fontWeight: 'inherit' }}>{file.name}</Typography>
                    </Button>
                  ))}
                </Stack>
              </Stack>
            ))}
          </Box>
        )}
      </Panel>
    </Stack>
  )
}

function Line({ label, value, warning = false }: { label: string; value: string; warning?: boolean }) {
  return (
    <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 2, py: 1, borderBottom: `1px solid ${T.border}`, '&:last-of-type': { borderBottom: 'none' } }}>
      <Typography sx={{ color: T.textMuted }}>{label}</Typography>
      <Typography sx={{ fontWeight: 800, color: warning ? T.stateWarning : T.ink, whiteSpace: 'nowrap' }}>{value}</Typography>
    </Stack>
  )
}
