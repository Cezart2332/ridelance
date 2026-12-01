import { useState, type FormEvent } from 'react'
import { Alert, Button, Checkbox, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Stack, TextField, Typography } from '@mui/material'

import { cashRegisterService, type CashRegister, type ZReport } from '../../../../../services/cashRegister.service'
import { formatLei } from '../../../../../shared/money'
import { getErrorMessage } from '../../../../../utils/errorHandler'
import { CashFilePicker } from './CashFilePicker'
import { cashOf, monthOf, parseCash, reportsOf } from './cashRegisterUtils'

const amountText = (value: number) => value.toFixed(2).replace('.', ',')

/** Raportul Z: cele trei informații de pe document, fișierul opțional și confirmarea. */
export function ZReportDialog({
  report,
  today,
  onClose,
  onSaved,
}: {
  report: ZReport | null
  today: string
  onClose: () => void
  onSaved: (register: CashRegister, date: string) => void
}) {
  const [date, setDate] = useState(report?.date ?? today)
  const [number, setNumber] = useState(report?.number ?? '')
  const [cash, setCash] = useState(report ? amountText(report.cash) : '')
  const [files, setFiles] = useState<File[]>([])
  const [confirmed, setConfirmed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const amount = parseCash(cash)
    if (!date || date > today || !number.trim() || amount === null) {
      setError('Verifică data, numărul Z și suma (maximum două zecimale).')
      return
    }
    setSaving(true)
    setError('')
    try {
      onSaved(await cashRegisterService.saveReport(report?.id ?? null, { date, number: number.trim(), cash: amount, file: files[0] ?? null }), date)
    } catch (cause) {
      setError(getErrorMessage(cause, 'Raportul Z nu a putut fi salvat.'))
      setSaving(false)
    }
  }

  return (
    <Dialog open onClose={saving ? undefined : onClose} fullWidth maxWidth="xs">
      <form onSubmit={(event) => void submit(event)} onChange={() => setError('')} noValidate>
        <DialogTitle sx={{ fontWeight: 800 }}>{report ? 'Modifică raport Z' : 'Adaugă raport Z'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField label="Data raportului Z" type="date" value={date} disabled={saving} onChange={(event) => setDate(event.target.value)} slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: today } }} />
            <TextField label="Număr raport Z" value={number} disabled={saving} placeholder="Ex. 0024" onChange={(event) => setNumber(event.target.value)} slotProps={{ htmlInput: { maxLength: 30, inputMode: 'numeric' } }} />
            <TextField label="Numerar încasat (lei)" value={cash} disabled={saving} placeholder="0,00" onChange={(event) => setCash(event.target.value)} slotProps={{ htmlInput: { inputMode: 'decimal' } }} />
            <CashFilePicker label="Atașează raportul Z (opțional)" files={files} existing={report?.file ? [report.file.name] : []} disabled={saving} onChange={setFiles} />
            <FormControlLabel
              sx={{ alignItems: 'flex-start', mr: 0, '& .MuiFormControlLabel-label': { fontSize: '0.85rem', pt: 1 } }}
              control={<Checkbox size="small" checked={confirmed} disabled={saving} onChange={(event) => setConfirmed(event.target.checked)} />}
              label="Confirm că datele corespund raportului Z original și că păstrez documentul justificativ."
            />
            {error && <Alert severity="error">{error}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={onClose} disabled={saving}>Renunță</Button>
          <Button type="submit" variant="contained" disabled={saving || !confirmed}>
            {saving ? <CircularProgress size={18} color="inherit" /> : 'Trimite'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

/** Închiderea lunii: numerarul din raportul MF, lângă suma rapoartelor Z. */
export function CloseMonthDialog({
  register,
  initialMonth,
  onClose,
  onSaved,
}: {
  register: CashRegister
  initialMonth: string
  onClose: () => void
  onSaved: (register: CashRegister, month: string) => void
}) {
  const savedCash = (period: string) => {
    const saved = register.months.find((item) => item.period === period)
    return saved ? amountText(saved.cash) : ''
  }
  const [month, setMonth] = useState(initialMonth)
  const [cash, setCash] = useState(savedCash(initialMonth))
  const [files, setFiles] = useState<File[]>([])
  const [confirmed, setConfirmed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const current = monthOf(register.today)
  const reports = reportsOf(register.reports, month)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const amount = parseCash(cash)
    if (!month || month > current || amount === null) {
      setError('Selectează luna și introdu o sumă validă.')
      return
    }
    setSaving(true)
    setError('')
    try {
      onSaved(await cashRegisterService.closeMonth(month, amount, files), month)
    } catch (cause) {
      setError(getErrorMessage(cause, 'Luna nu a putut fi salvată.'))
      setSaving(false)
    }
  }

  return (
    <Dialog open onClose={saving ? undefined : onClose} fullWidth maxWidth="xs">
      <form onSubmit={(event) => void submit(event)} onChange={() => setError('')} noValidate>
        <DialogTitle sx={{ fontWeight: 800 }}>Închidere lunară · Raport MF</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              label="Luna de raportare"
              type="month"
              value={month}
              disabled={saving}
              onChange={(event) => {
                setMonth(event.target.value)
                setCash(savedCash(event.target.value))
                setError('')
              }}
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: current } }}
            />
            <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 2 }}>
              <Typography>{reports.length} rapoarte Z</Typography>
              <Typography sx={{ fontWeight: 800 }}>{formatLei(cashOf(reports))}</Typography>
            </Stack>
            <TextField label="Numerar total din MF (lei)" value={cash} disabled={saving} placeholder="0,00" onChange={(event) => setCash(event.target.value)} slotProps={{ htmlInput: { inputMode: 'decimal' } }} />
            <CashFilePicker
              label="Atașează raport MF (opțional)"
              files={files}
              existing={register.months.find((item) => item.period === month)?.files.map((file) => file.name) ?? []}
              multiple
              disabled={saving}
              onChange={setFiles}
            />
            <FormControlLabel
              sx={{ alignItems: 'flex-start', mr: 0, '& .MuiFormControlLabel-label': { fontSize: '0.85rem', pt: 1 } }}
              control={<Checkbox size="small" checked={confirmed} disabled={saving} onChange={(event) => setConfirmed(event.target.checked)} />}
              label="Confirm că am declarat toate rapoartele Z pentru această lună și că suma corespunde documentelor originale."
            />
            {error && <Alert severity="error">{error}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={onClose} disabled={saving}>Renunță</Button>
          <Button type="submit" variant="contained" disabled={saving || !confirmed}>
            {saving ? <CircularProgress size={18} color="inherit" /> : 'Confirmă luna'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
