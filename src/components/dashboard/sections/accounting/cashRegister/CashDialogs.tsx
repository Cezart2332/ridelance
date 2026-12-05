import { useState } from 'react'

import { cashRegisterService, type CashRegister, type ZReport } from '../../../../../services/cashRegister.service'
import { getErrorMessage } from '../../../../../utils/errorHandler'
import { Button, Check, Dialog, Field, Input, Money, Note } from '../../../pfa-ui'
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

  const submit = async () => {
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
    <Dialog
      open
      width={440}
      onClose={saving ? () => {} : onClose}
      title={report ? 'Modifică raport Z' : 'Adaugă raport Z'}
      onSubmit={() => void submit()}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Renunță
          </Button>
          <Button type="submit" variant="primary" loading={saving} disabled={!confirmed}>
            Trimite
          </Button>
        </>
      }
    >
      <div className="p-stack">
        <div className="p-fields">
          <Field label="Data raportului Z" htmlFor="z-date">
            <Input id="z-date" type="date" value={date} max={today} disabled={saving} onChange={(event) => setDate(event.target.value)} />
          </Field>
          <Field label="Număr raport Z" htmlFor="z-number">
            <Input id="z-number" value={number} maxLength={30} inputMode="numeric" placeholder="0024" disabled={saving} onChange={(event) => setNumber(event.target.value)} />
          </Field>
        </div>
        <Field label="Numerar încasat (lei)" htmlFor="z-cash">
          <Input id="z-cash" value={cash} inputMode="decimal" placeholder="0,00" disabled={saving} onChange={(event) => setCash(event.target.value)} />
        </Field>
        <CashFilePicker label="Atașează raportul Z" files={files} existing={report?.file ? [report.file.name] : []} disabled={saving} onChange={setFiles} />
        <Check checked={confirmed} disabled={saving} onChange={setConfirmed}>
          Datele corespund raportului Z original și păstrez documentul.
        </Check>
        {error && <Note tone="neg">{error}</Note>}
      </div>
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

  const submit = async () => {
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
    <Dialog
      open
      width={440}
      onClose={saving ? () => {} : onClose}
      title="Închidere lunară"
      onSubmit={() => void submit()}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Renunță
          </Button>
          <Button type="submit" variant="primary" loading={saving} disabled={!confirmed}>
            Confirmă luna
          </Button>
        </>
      }
    >
      <div className="p-stack">
        <Field label="Luna" htmlFor="mf-month">
          <Input
            id="mf-month"
            type="month"
            value={month}
            max={current}
            disabled={saving}
            onChange={(event) => {
              setMonth(event.target.value)
              setCash(savedCash(event.target.value))
              setError('')
            }}
          />
        </Field>
        <div className="p-lines">
          <div>
            <span className="p-muted">{reports.length} rapoarte Z</span>
            <Money value={cashOf(reports)} />
          </div>
        </div>
        <Field label="Numerar total din MF (lei)" htmlFor="mf-cash">
          <Input id="mf-cash" value={cash} inputMode="decimal" placeholder="0,00" disabled={saving} onChange={(event) => setCash(event.target.value)} />
        </Field>
        <CashFilePicker
          label="Atașează raportul MF"
          files={files}
          existing={register.months.find((item) => item.period === month)?.files.map((file) => file.name) ?? []}
          multiple
          disabled={saving}
          onChange={setFiles}
        />
        <Check checked={confirmed} disabled={saving} onChange={setConfirmed}>
          Am declarat toate rapoartele Z ale lunii și suma corespunde documentelor.
        </Check>
        {error && <Note tone="neg">{error}</Note>}
      </div>
    </Dialog>
  )
}
