import { useState } from 'react'
import { LuCheck, LuMail, LuPencil, LuPrinter, LuSend } from 'react-icons/lu'

import type { CompanyProfile } from '../../../services/company.service'
import { Badge, Button, Money, Note, Sheet, useToast, type Tone } from '../pfa-ui'
import { formatDay } from './data/fleet'
import { invoiceNet, invoiceTotal, lineNet, lineVat, updateWorkspace, useWorkspace, type Invoice, type SpvState } from './data/workspace'
import { Lines } from './parts'

const SPV: Record<SpvState, { label: string; tone: Tone }> = {
  none: { label: 'Netrimisă', tone: 'neutral' },
  processing: { label: 'În prelucrare', tone: 'accent' },
  accepted: { label: 'Acceptată', tone: 'pos' },
  rejected: { label: 'Respinsă', tone: 'neg' },
}

export function SpvBadge({ state }: { state: SpvState }) {
  return <Badge tone={SPV[state].tone}>{SPV[state].label}</Badge>
}

export function PaidBadge({ invoice, today }: { invoice: Invoice; today: string }) {
  if (invoice.state === 'draft') return <Badge>Ciornă</Badge>
  if (invoice.paid) return <Badge tone="pos">Achitată</Badge>
  return invoice.dueDay < today ? <Badge tone="neg">Restantă</Badge> : <Badge tone="warn">Neachitată</Badge>
}

const patch = (id: string, change: Partial<Invoice>) =>
  updateWorkspace((current) => ({ invoices: current.invoices.map((entry) => (entry.id === id ? { ...entry, ...change } : entry)) }))

/** Factura ca document, cu acțiunile ei: emitere, SPV, e-mail, tipărire, achitare. */
export function InvoiceSheet({ invoice, company, today, onEdit, onClose }: { invoice: Invoice | null; company: CompanyProfile | null; today: string; onEdit?: (invoice: Invoice) => void; onClose: () => void }) {
  const workspace = useWorkspace()
  const toast = useToast()
  const [printing, setPrinting] = useState(false)
  if (!invoice) return null

  const issue = () => {
    const number = `${workspace.series}-${String(workspace.nextNumber).padStart(4, '0')}`
    updateWorkspace((current) => ({ nextNumber: current.nextNumber + 1 }))
    patch(invoice.id, { number, state: 'issued' })
    toast(`Factura ${number} a fost emisă în exemplu.`, 'success')
  }
  const print = () => {
    setPrinting(true)
    const root = document.documentElement
    root.classList.add('is-printing-sheet')
    window.print()
    root.classList.remove('is-printing-sheet')
    setPrinting(false)
  }
  const canSend = invoice.spv === 'none' || invoice.spv === 'rejected'

  const footer =
    invoice.state === 'draft' ? (
      <>
        {onEdit && <Button icon={LuPencil} onClick={() => onEdit(invoice)}>Editează</Button>}
        <Button variant="primary" icon={LuCheck} onClick={issue}>Emite factura</Button>
      </>
    ) : (
      <>
        <Button icon={LuPrinter} onClick={print} disabled={printing}>Tipărește</Button>
        {!invoice.emailed && (
          <Button
            icon={LuMail}
            onClick={() => {
              patch(invoice.id, { emailed: true })
              toast('Marcată ca trimisă pe e-mail, în exemplu.', 'success')
            }}
          >
            Trimite pe e-mail
          </Button>
        )}
        {!invoice.paid && <Button icon={LuCheck} onClick={() => patch(invoice.id, { paid: true })}>Marchează achitată</Button>}
        {canSend && (
          <Button variant="primary" icon={LuSend} onClick={() => patch(invoice.id, { spv: 'processing', spvMessage: null })}>
            {invoice.spv === 'rejected' ? 'Retrimite în SPV' : 'Trimite în SPV'}
          </Button>
        )}
      </>
    )

  return (
    <Sheet
      open
      onClose={onClose}
      width={600}
      label={invoice.number ?? 'Ciornă'}
      title={
        <span className="p-row" style={{ gap: 10 }}>
          {invoice.number ?? 'Factură'}
          <PaidBadge invoice={invoice} today={today} />
        </span>
      }
      footer={<div className="p-row p-row--wrap">{footer}</div>}
    >
      <div className="p-stack" style={{ padding: 20, gap: 16 }}>
        {invoice.spv === 'rejected' && invoice.spvMessage && <Note tone="neg" title="Respinsă de SPV">{invoice.spvMessage}</Note>}
        <article className="p-paper">
          <header className="p-paper__head">
            <h3>Factură {invoice.number ?? ''}</h3>
            <Money value={invoiceTotal(invoice.lines)} />
          </header>
          <div className="p-paper__parties">
            <div>
              <small>Furnizor</small>
              <strong>{company?.legalName ?? 'Firma ta SRL'}</strong>
              <span>{company?.cui}</span>
              <span>{company?.registeredOffice}</span>
            </div>
            <div>
              <small>Beneficiar</small>
              <strong>{invoice.client}</strong>
              <span>{invoice.cui}</span>
              <span>{invoice.address}</span>
            </div>
          </div>
          <table className="p-table p-table--compact p-paper__lines">
            <thead>
              <tr>
                <th>Descriere</th>
                <th className="p-r">Cant.</th>
                <th className="p-r">Preț</th>
                <th className="p-r">TVA</th>
                <th className="p-r">Total</th>
              </tr>
            </thead>
            <tbody>
              {invoice.lines.map((line, index) => (
                <tr key={index}>
                  <td>{line.name}</td>
                  <td className="p-r p-num">{line.quantity}</td>
                  <td className="p-r"><Money value={line.unitPrice} unit={null} /></td>
                  <td className="p-r p-num">{line.vatRate}%</td>
                  <td className="p-r"><Money value={lineNet(line) + lineVat(line)} unit={null} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="p-lines p-paper__sum">
            <div><span className="p-muted">Bază</span><Money value={invoiceNet(invoice.lines)} /></div>
            <div><span className="p-muted">TVA</span><Money value={invoiceTotal(invoice.lines) - invoiceNet(invoice.lines)} /></div>
            <div className="p-lines__total"><span>Total de plată</span><Money value={invoiceTotal(invoice.lines)} /></div>
          </div>
        </article>
        <Lines
          rows={[
            ['Emisă', formatDay(invoice.day)],
            ['Scadentă', formatDay(invoice.dueDay)],
            invoice.state === 'issued' && ['E-mail', invoice.emailed ? 'Trimisă' : 'Netrimisă'],
            invoice.state === 'issued' && ['SPV', <SpvBadge key="spv" state={invoice.spv} />],
          ]}
        />
      </div>
    </Sheet>
  )
}
