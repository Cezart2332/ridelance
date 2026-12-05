import { useState } from 'react'
import {
  LuArrowDownLeft,
  LuArrowUpRight,
  LuCircleAlert,
  LuDownload,
  LuFileText,
  LuInbox,
  LuLandmark,
  LuMessageSquare,
  LuReceipt,
  LuSend,
} from 'react-icons/lu'

import { PFA_PATHS } from '../../../../config/pfaNavigation'
import { clientAnafService } from '../../../../services/clientAnaf.service'
import type { EFacturaMessage, SpvMessage } from '../../../../shared/accounting/api/types'
import { formatDateTime } from '../../../../shared/accounting/format'
import { downloadBlob, openBlob, useApi } from '../../../../shared/accounting/ui/useApi'
import { SPV_REQUEST_CELL, spvTypeLabel } from '../../../../shared/accounting/ui/workspace/spv'
import { getErrorMessage } from '../../../../utils/errorHandler'
import { Badge, Button, Card, Empty, Money, Note, Page, PageHeader, Search, Skeleton, Status, Tabs, cx, type Icon, type Tone } from '../../pfa-ui'

type Section = 'spv' | 'efactura'

const KIND: Record<EFacturaMessage['kind'], { label: string; icon: Icon; tone?: Tone }> = {
  RECEIVED: { label: 'Primită', icon: LuArrowDownLeft, tone: 'accent' },
  SENT: { label: 'Emisă', icon: LuArrowUpRight, tone: 'pos' },
  ERROR: { label: 'Eroare', icon: LuCircleAlert, tone: 'neg' },
  BUYER_MESSAGE: { label: 'Mesaj cumpărător', icon: LuMessageSquare },
  OTHER: { label: 'Mesaj', icon: LuFileText },
}
const PAYMENT: Record<EFacturaMessage['paymentStatus'], { label: string; tone: Tone }> = {
  UNPAID: { label: 'Neplătită', tone: 'warn' },
  PARTIALLY_PAID: { label: 'Parțial', tone: 'warn' },
  PAID: { label: 'Plătită', tone: 'pos' },
}

/** Data scurtă, ca în inbox: ora pentru azi, ziua și luna în rest. */
function when(iso: string): string {
  const date = new Date(iso)
  const today = new Date()
  if (date.toDateString() === today.toDateString()) return date.toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' })
  return date.toLocaleDateString('ro-RO', date.getFullYear() === today.getFullYear() ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' })
}

export function AnafMessagesPage() {
  const [section, setSection] = useState<Section>('spv')
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const spv = useApi(clientAnafService.spv, [])
  const efactura = useApi(clientAnafService.efactura, [])
  const state = section === 'spv' ? spv : efactura

  const needle = search.trim().toLocaleLowerCase('ro')
  const find = (value: string) => value.toLocaleLowerCase('ro').includes(needle)
  const messages = (spv.data?.messages ?? []).filter((m) => find(`${spvTypeLabel(m.type)} ${m.details ?? ''}`))
  // Facturile curselor au pagina lor, „Facturi curse”.
  const invoices = (efactura.data?.messages ?? []).filter(
    (m) => !m.isRideInvoice && find(`${m.invoiceNumber ?? ''} ${m.supplierName ?? ''} ${m.customerName ?? ''} ${m.details ?? ''}`),
  )
  const unread = (spv.data?.messages ?? []).filter((m) => !m.read).length
  const attention = (efactura.data?.messages ?? []).filter((m) => !m.isRideInvoice && (m.kind === 'ERROR' || (m.kind === 'RECEIVED' && m.paymentStatus === 'UNPAID'))).length

  const lastSync = section === 'spv' ? spv.data?.lastSyncAtUtc : efactura.data?.link?.lastSyncAtUtc
  const linkStatus = efactura.data?.link?.status

  const file = async (id: string, kind: 'spv' | 'xml' | 'pdf') => {
    setBusy(id)
    setError('')
    try {
      const blob = kind === 'spv' ? await clientAnafService.spvFile(id) : await clientAnafService.invoiceFile(id, kind)
      if (kind === 'pdf') openBlob(blob)
      else {
        const extension = kind !== 'spv' ? kind : blob.type.includes('pdf') ? 'pdf' : blob.type.includes('xml') ? 'xml' : blob.type.includes('zip') ? 'zip' : 'bin'
        downloadBlob(blob, `${kind === 'spv' ? 'SPV' : 'eFactura'}_${id}.${extension}`)
      }
    } catch (cause) {
      setError(getErrorMessage(cause, 'Documentul nu poate fi deschis.'))
    } finally {
      setBusy(null)
    }
  }

  const markRide = async (id: string) => {
    setBusy(id)
    setError('')
    try {
      await clientAnafService.setRide(id, true)
      efactura.reload()
    } catch (cause) {
      setError(getErrorMessage(cause, 'Factura nu a putut fi mutată.'))
    } finally {
      setBusy(null)
    }
  }

  const toggle = (id: string) => setOpen((current) => (current === id ? null : id))
  const empty = section === 'spv' ? !messages.length : !invoices.length

  return (
    <Page>
      <PageHeader
        title="SPV și e-Factura"
        lede={lastSync ? `Sincronizat ${formatDateTime(lastSync)}` : undefined}
        actions={
          <Button icon={LuSend} to={PFA_PATHS.accountantChat}>
            Scrie contabilului
          </Button>
        }
      />

      {section === 'efactura' && efactura.data && linkStatus !== 'ACTIVE' && (
        <Note tone="warn" title={linkStatus === 'NO_ACCESS' ? 'Fără acces la e-Factura' : 'e-Factura nu e conectată'}>
          Contabilul reface legătura cu ANAF. Până atunci nu apar facturi noi.
        </Note>
      )}

      <Card flush bare>
        <div className="p-card__tabs">
          <Tabs
            label="Documente ANAF"
            value={section}
            onChange={(next) => {
              setSection(next)
              setSearch('')
              setOpen(null)
            }}
            items={[
              { value: 'spv', label: 'Mesaje SPV', count: unread },
              { value: 'efactura', label: 'e-Factura', count: attention, warn: true },
            ]}
          />
          <Search value={search} onChange={setSearch} placeholder={section === 'spv' ? 'Caută mesaj' : 'Caută factură sau firmă'} style={{ width: 'min(260px, 100%)', margin: '8px 0' }} />
        </div>

        {(error || state.error) && (
          <div style={{ padding: '12px 16px 0' }}>
            <Note tone="neg" actions={state.error ? <Button size="sm" onClick={state.reload}>Reîncearcă</Button> : undefined}>
              {error || state.error}
            </Note>
          </div>
        )}

        {state.loading ? (
          <div className="p-stack p-stack--sm" style={{ padding: 16 }}>
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} h={44} />
            ))}
          </div>
        ) : state.error ? null : empty ? (
          <Empty icon={LuInbox} title={search ? 'Niciun rezultat' : section === 'spv' ? 'Niciun mesaj SPV' : 'Nicio factură'} />
        ) : (
          <ul className="p-inbox">
            {section === 'spv'
              ? messages.map((message) => (
                  <SpvRow key={message.id} message={message} open={open === message.id} busy={busy !== null} onToggle={() => toggle(message.id)} onDownload={() => void file(message.id, 'spv')} />
                ))
              : invoices.map((invoice) => (
                  <InvoiceRow
                    key={invoice.id}
                    invoice={invoice}
                    open={open === invoice.id}
                    busy={busy !== null}
                    onToggle={() => toggle(invoice.id)}
                    onFile={(kind) => void file(invoice.id, kind)}
                    onRide={() => void markRide(invoice.id)}
                  />
                ))}
          </ul>
        )}
      </Card>

      {section === 'spv' && !!spv.data?.requests.length && (
        <Card title="Cereri trimise de contabil" flush>
          <ul className="p-list">
            {spv.data.requests.map((request) => {
              const cell = SPV_REQUEST_CELL[request.status]
              return (
                <li key={request.id}>
                  <div className="p-item__main">
                    <div className="p-item__title">{spvTypeLabel(request.type)}</div>
                    <div className="p-item__sub">{request.error ?? formatDateTime(request.createdAtUtc)}</div>
                  </div>
                  <Status tone={cell?.tone === 'green' ? 'pos' : cell?.tone === 'red' ? 'neg' : cell?.tone === 'blue' ? 'accent' : 'neutral'}>{cell?.label ?? request.status}</Status>
                </li>
              )
            })}
          </ul>
        </Card>
      )}
    </Page>
  )
}

function SpvRow({ message, open, busy, onToggle, onDownload }: { message: SpvMessage; open: boolean; busy: boolean; onToggle: () => void; onDownload: () => void }) {
  const attention = message.status === 'NEEDS_ATTENTION'
  return (
    <li data-open={open} data-unread={!message.read}>
      <button type="button" className="p-inbox__row" aria-expanded={open} onClick={onToggle}>
        <span className={cx('p-item__icon', attention ? 'p-item__icon--neg' : 'p-item__icon--accent')}>
          <LuLandmark aria-hidden />
        </span>
        <span className="p-inbox__from">
          <span>{spvTypeLabel(message.type)}</span>
          {attention && <Badge tone="neg">De verificat</Badge>}
        </span>
        <span className="p-inbox__when">{when(message.createdAtUtc)}</span>
        <span className="p-inbox__excerpt">{message.details ?? 'ANAF'}</span>
        <span className="p-inbox__side">{message.hasDocument && <LuFileText aria-label="Are document" style={{ width: 14, height: 14, color: 'var(--ink-3)' }} />}</span>
      </button>
      {open && (
        <div className="p-inbox__detail">
          <span className="p-xs p-subtle">{formatDateTime(message.createdAtUtc)}</span>
          {message.details && <div>{message.details}</div>}
          {message.note && <div className="p-muted">{message.note}</div>}
          {message.hasDocument && (
            <div>
              <Button size="sm" icon={LuDownload} disabled={busy} onClick={onDownload}>
                Descarcă documentul
              </Button>
            </div>
          )}
        </div>
      )}
    </li>
  )
}

function InvoiceRow({ invoice, open, busy, onToggle, onFile, onRide }: {
  invoice: EFacturaMessage
  open: boolean
  busy: boolean
  onToggle: () => void
  onFile: (kind: 'xml' | 'pdf') => void
  onRide: () => void
}) {
  const kind = KIND[invoice.kind]
  const KindIcon = kind.icon
  const party = invoice.kind === 'SENT' ? invoice.customerName ?? invoice.customerCif : invoice.supplierName ?? invoice.supplierCif
  const payment = invoice.kind === 'RECEIVED' && invoice.paymentStatus ? PAYMENT[invoice.paymentStatus] : null
  return (
    <li data-open={open} data-unread={invoice.kind === 'ERROR'}>
      <button type="button" className="p-inbox__row" aria-expanded={open} onClick={onToggle}>
        <span className={cx('p-item__icon', kind.tone && `p-item__icon--${kind.tone}`)} title={kind.label}>
          <KindIcon aria-hidden />
        </span>
        <span className="p-inbox__from">
          <span>{party ?? kind.label}</span>
          {payment && <Status tone={payment.tone}>{payment.label}</Status>}
        </span>
        <span className="p-inbox__when">{when(invoice.issueDate ?? invoice.createdAtUtc)}</span>
        <span className="p-inbox__excerpt">
          {kind.label}
          {invoice.invoiceNumber ? ` · ${invoice.invoiceNumber}` : ''}
          {invoice.details ? ` · ${invoice.details}` : ''}
        </span>
        <span className="p-inbox__side">{invoice.totalAmount != null && <Money value={invoice.totalAmount} unit={invoice.currency && invoice.currency !== 'RON' ? invoice.currency : 'lei'} />}</span>
      </button>
      {open && (
        <div className="p-inbox__detail">
          <span className="p-xs p-subtle">
            {invoice.supplierName ?? invoice.supplierCif ?? '—'} → {invoice.customerName ?? invoice.customerCif ?? '—'}
          </span>
          {invoice.details && <div>{invoice.details}</div>}
          {invoice.downloadError && <Note tone="warn">{invoice.downloadError}</Note>}
          {invoice.downloaded && (
            <div className="p-row" style={{ gap: 6, flexWrap: 'wrap' }}>
              <Button size="sm" icon={LuReceipt} disabled={busy} onClick={() => onFile('pdf')}>
                PDF
              </Button>
              <Button size="sm" icon={LuDownload} disabled={busy} onClick={() => onFile('xml')}>
                XML
              </Button>
              {invoice.kind === 'SENT' && (
                <Button size="sm" variant="ghost" disabled={busy} onClick={onRide}>
                  Mută la facturi curse
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </li>
  )
}
