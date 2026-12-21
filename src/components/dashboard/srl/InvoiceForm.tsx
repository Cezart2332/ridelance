import { useState } from 'react'
import { LuPlus, LuTrash2 } from 'react-icons/lu'

import { DateField } from '../../common/DateField'
import { Button, Dialog, Field, IconButton, Input, Money, Note, Select } from '../pfa-ui'
import { addDays, type ClientRow } from './data/fleet'
import { invoiceTotal, newId, updateWorkspace, type Invoice, type InvoiceLine } from './data/workspace'

/** Rândul în formular: numerele se țin ca text, ca virgula să se poată scrie. */
interface LineDraft {
  key: string
  name: string
  quantity: string
  unitPrice: string
  vatRate: string
}

const toNumber = (value: string) => Number(value.replace(',', '.')) || 0
const toLine = (line: LineDraft): InvoiceLine => ({ name: line.name.trim(), quantity: toNumber(line.quantity), unitPrice: toNumber(line.unitPrice), vatRate: toNumber(line.vatRate) })
const newLine = (name: string): LineDraft => ({ key: newId(), name, quantity: '1', unitPrice: '', vatRate: '0' })
const VAT = ['0', '11', '21']

interface InvoiceFormProps {
  invoice: Invoice | null
  clients: ClientRow[]
  today: string
  onClose: () => void
  onSaved: (id: string) => void
}

export function InvoiceForm({ invoice, clients, today, onClose, onSaved }: InvoiceFormProps) {
  const [head, setHead] = useState(() => ({
    client: invoice?.client ?? '',
    cui: invoice?.cui ?? '',
    address: invoice?.address ?? '',
    email: invoice?.email ?? '',
    day: invoice?.day ?? today,
    dueDay: invoice?.dueDay ?? addDays(today, 7),
  }))
  const [lines, setLines] = useState<LineDraft[]>(() =>
    invoice
      ? invoice.lines.map((line) => ({ key: newId(), name: line.name, quantity: String(line.quantity), unitPrice: String(line.unitPrice), vatRate: String(line.vatRate) }))
      : [newLine('Chirie auto')],
  )
  const [error, setError] = useState<string | null>(null)
  const set = (key: keyof typeof head, value: string) => setHead((current) => ({ ...current, [key]: value }))
  const setLine = (key: string, change: Partial<LineDraft>) => setLines((current) => current.map((line) => (line.key === key ? { ...line, ...change } : line)))

  const pick = (id: string) => {
    const row = clients.find((entry) => entry.tenant.id === id)
    if (!row) return
    setHead((current) => ({ ...current, client: row.tenant.name, cui: row.tenant.cui ?? '', address: row.tenant.address ?? '', email: row.tenant.email ?? '' }))
    const rent = row.rentals[0]?.weeklyRentBani
    // Chiria se propune doar cât timp prețul e necompletat.
    if (rent) setLines((current) => current.map((line, index) => (index === 0 && !line.unitPrice ? { ...line, unitPrice: String(rent / 100) } : line)))
  }

  const save = () => {
    const parsed = lines.map(toLine)
    if (!head.client.trim() || !head.cui.trim()) return setError('Completează beneficiarul și CUI-ul.')
    if (!head.day || !head.dueDay || head.dueDay < head.day) return setError('Scadența nu poate fi înaintea emiterii.')
    if (parsed.some((line) => !line.name || line.quantity <= 0 || line.unitPrice <= 0)) return setError('Fiecare poziție are nevoie de descriere, cantitate și preț.')
    const base = invoice ?? { id: newId(), number: null, state: 'draft' as const, paid: false, emailed: false, spv: 'none' as const, spvMessage: null }
    const saved: Invoice = { ...base, ...head, lines: parsed }
    updateWorkspace((current) => ({ invoices: [saved, ...current.invoices.filter((entry) => entry.id !== saved.id)] }))
    onSaved(saved.id)
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={invoice ? 'Editează ciorna' : 'Factură nouă'}
      width={720}
      onSubmit={save}
      footer={
        <>
          <span className="p-row" style={{ marginRight: 'auto', gap: 8 }}>
            <span className="p-muted">Total</span>
            <Money value={invoiceTotal(lines.map(toLine))} />
          </span>
          <Button variant="ghost" onClick={onClose}>Renunță</Button>
          <Button variant="primary" type="submit">Salvează ciorna</Button>
        </>
      }
    >
      {error && <Note tone="neg">{error}</Note>}
      <Field label="Client">
        <Select
          aria-label="Client"
          value={clients.find((entry) => entry.tenant.name === head.client)?.tenant.id ?? ''}
          onValueChange={pick}
          options={[{ value: '', label: 'Alege clientul' }, ...clients.map((entry) => ({ value: entry.tenant.id, label: entry.tenant.name }))]}
        />
      </Field>
      <div className="p-fields">
        <Field label="Beneficiar"><Input value={head.client} onChange={(event) => set('client', event.target.value)} /></Field>
        <Field label="CUI"><Input value={head.cui} onChange={(event) => set('cui', event.target.value)} /></Field>
        <Field label="Adresă"><Input value={head.address} onChange={(event) => set('address', event.target.value)} /></Field>
        <Field label="E-mail"><Input type="email" value={head.email} onChange={(event) => set('email', event.target.value)} /></Field>
        <DateField label="Data emiterii" value={head.day} onChange={(value) => set('day', value)} />
        <DateField label="Scadență" value={head.dueDay} onChange={(value) => set('dueDay', value)} />
      </div>
      <div className="p-invlines">
        {lines.map((line, index) => (
          <div key={line.key} className="p-invlines__row">
            <Field label="Descriere"><Input value={line.name} onChange={(event) => setLine(line.key, { name: event.target.value })} /></Field>
            <Field label="Cant."><Input inputMode="decimal" value={line.quantity} onChange={(event) => setLine(line.key, { quantity: event.target.value })} /></Field>
            <Field label="Preț (lei)"><Input inputMode="decimal" value={line.unitPrice} onChange={(event) => setLine(line.key, { unitPrice: event.target.value })} /></Field>
            <Field label="TVA">
              <Select aria-label={`TVA poziția ${index + 1}`} value={line.vatRate} onValueChange={(value) => setLine(line.key, { vatRate: value })} options={VAT.map((rate) => ({ value: rate, label: `${rate}%` }))} />
            </Field>
            <IconButton icon={LuTrash2} label={`Șterge poziția ${index + 1}`} disabled={lines.length === 1} onClick={() => setLines((current) => current.filter((entry) => entry.key !== line.key))} />
          </div>
        ))}
        <div>
          <Button size="sm" icon={LuPlus} onClick={() => setLines((current) => [...current, newLine('')])}>Poziție</Button>
        </div>
      </div>
    </Dialog>
  )
}
