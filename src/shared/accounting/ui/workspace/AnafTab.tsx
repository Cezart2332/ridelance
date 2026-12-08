import { useState } from 'react'
import type { CSSProperties } from 'react'

import { Button, Note } from '../../../../components/dashboard/pfa-ui'

import { accountingApi } from '../../api/accountingApi'
import type { EFacturaMessage, EFacturaMessageKind, InvoicePaymentStatus } from '../../api/types'
import { formatDate, formatDateTime, formatMoney } from '../../format'
import { importSummary } from '../../importSummary'
import { EmptyText, ErrorBlock, LoadingBlock } from '../components'
import { useAccountingNav } from '../navigation'
import { useNotify } from '../notify'
import { downloadBlob, errorMessage, openBlob, useApi } from '../useApi'
import { useAnafReturnNotice } from './anafReturn'
import { Panel, StatusPill } from './parts'
import { SpvSection } from './SpvSection'
import { TONES, type Cell, type Tone } from './status'

/** Plata facturilor primite, legată din bancă (spec flux contabil R03–R04b). */
const PAYMENT_CELL: Record<InvoicePaymentStatus, Cell> = {
  UNPAID: { tone: 'yellow', label: 'Neplătită' },
  PARTIALLY_PAID: { tone: 'blue', label: 'Plătită parțial' },
  PAID: { tone: 'green', label: 'Plătită' },
}

const KIND_CELL: Record<EFacturaMessageKind, Cell> = {
  RECEIVED: { tone: 'blue', label: 'Primită' },
  SENT: { tone: 'green', label: 'Trimisă' },
  ERROR: { tone: 'red', label: 'Eroare' },
  BUYER_MESSAGE: { tone: 'gray', label: 'Mesaj' },
  OTHER: { tone: 'gray', label: 'Altul' },
}

const RIDE_LABEL = { UBER: 'Cursă Uber', BOLT: 'Cursă Bolt', NONE: 'Cursă' }

type Filter = 'ALL' | 'RECEIVED' | 'SENT' | 'RIDES' | 'ERROR'

const FILTERS: { value: Filter; label: string; tone: Tone | null }[] = [
  { value: 'ALL', label: 'Toate', tone: null },
  { value: 'RECEIVED', label: 'Primite', tone: 'blue' },
  { value: 'SENT', label: 'Trimise', tone: 'green' },
  { value: 'RIDES', label: 'Curse', tone: 'gray' },
  { value: 'ERROR', label: 'Erori', tone: 'red' },
]

/** „Trimise” sunt cele fără curse: cursele au filtrul lor, ca în contul clientului. */
const matches = (message: EFacturaMessage, filter: Filter) =>
  filter === 'ALL' ||
  (filter === 'RIDES' ? message.isRideInvoice === true : message.kind === filter && !(filter === 'SENT' && message.isRideInvoice))

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="ac-kv">
      <span>{label}</span>
      <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{children}</span>
    </div>
  )
}

/**
 * „ANAF”: conexiunea împuternicitului (OAuth, certificatul adminului) și e-Factura clientului.
 * Conectarea și sincronizarea le face doar adminul; facturile le vede și contabilul.
 */
export function AnafTab({ pfaId }: { pfaId: string }) {
  const nav = useAccountingNav()
  const notify = useNotify()
  const state = useApi(() => accountingApi.anaf.forPfa(pfaId), [pfaId])
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('ALL')
  const admin = nav.role === 'Admin'

  useAnafReturnNotice()

  if (state.error && !state.data) return <ErrorBlock message={state.error} onRetry={state.reload} />
  if (!state.data) return <LoadingBlock />
  const { connection, link, messages } = state.data

  const run = async (key: string, action: () => Promise<unknown>, done?: string) => {
    setBusy(key)
    setError(null)
    try {
      await action()
      if (done) notify(done, 'success')
      state.reload()
    } catch (actionError) {
      setError(errorMessage(actionError))
    } finally {
      setBusy(null)
    }
  }

  const file = (message: EFacturaMessage, kind: 'xml' | 'pdf') =>
    run(`${kind}-${message.id}`, async () => {
      const blob = await accountingApi.anaf.getFile(message.id, kind)
      if (kind === 'pdf') openBlob(blob)
      else downloadBlob(blob, `efactura_${message.invoiceNumber ?? message.id}.xml`)
    })

  const accountActive = connection.status === 'ACTIVE'
  const accountCell: Cell = accountActive
    ? { tone: 'green', label: 'Conectat' }
    : connection.status === 'EXPIRED'
      ? { tone: 'red', label: 'Expirat' }
      : { tone: 'gray', label: 'Neconectat' }
  const linkCell: Cell | null = link
    ? link.status === 'ACTIVE'
      ? { tone: 'green', label: 'Conectat' }
      : link.status === 'NO_ACCESS'
        ? { tone: 'red', label: 'Fără drept în SPV', title: link.lastError ?? undefined }
        : { tone: 'gray', label: 'Oprit' }
    : null

  const visible = messages.filter((message) => matches(message, filter))
  const button = (key: string, label: string, onClick: () => void, primary = false) => (
    <Button variant={primary ? 'ink' : 'secondary'} disabled={busy !== null} onClick={onClick}>
      {busy === key ? 'Se lucrează…' : label}
    </Button>
  )

  return (
    <div className="ac-stack ac-stack--lg">
      {!connection.configured && <Note tone="warn">Conexiunea ANAF nu e configurată pe server.</Note>}
      {error && <Note tone="neg">{error}</Note>}

      <div className="ac-pair">
        <Panel style={{ padding: '16px 20px' }}>
          <div className="ac-row ac-row--between" style={{ marginBottom: 8 }}>
            <h2 className="ac-cardtitle">Cont ANAF</h2>
            <StatusPill cell={accountCell} />
          </div>
          {connection.connectedBy && <Row label="Conectat de">{connection.connectedBy}</Row>}
          {accountActive && <Row label="Valabil până la">{formatDate(connection.refreshExpiresAtUtc)}</Row>}
          {connection.lastError && <Note tone="warn">{connection.lastError}</Note>}
          {admin && connection.configured && !accountActive && (
            <div style={{ paddingTop: 12 }}>{button('account', connection.status === 'EXPIRED' ? 'Reconectează' : 'Conectează contul ANAF', nav.openAnaf, true)}</div>
          )}
        </Panel>

        <Panel style={{ padding: '16px 20px' }}>
          <div className="ac-row ac-row--between" style={{ marginBottom: 8 }}>
            <h2 className="ac-cardtitle">e-Factura</h2>
            <StatusPill cell={linkCell} />
          </div>
          {link?.lastSyncAtUtc && <Row label="Sincronizat">{formatDateTime(link.lastSyncAtUtc)}</Row>}
          {link?.status === 'ACTIVE' && link.lastError && <Note tone="warn">{link.lastError}</Note>}
          {link?.status === 'NO_ACCESS' && link.lastError && <Note tone="neg">{link.lastError}</Note>}
          {admin && accountActive && (
            <div className="ac-row" style={{ paddingTop: 12 }}>
              {link?.status === 'ACTIVE' ? (
                <>
                  {button('sync', 'Sincronizează', () => void run('sync', () => accountingApi.anaf.sync(pfaId), 'Sincronizat.'), true)}
                  {button('disable', 'Oprește', () => void run('disable', () => accountingApi.anaf.disablePfa(pfaId)))}
                </>
              ) : (
                button('connect', link ? 'Conectează din nou' : 'Conectează clientul', () => void run('connect', () => accountingApi.anaf.connectPfa(pfaId)), true)
              )}
            </div>
          )}
        </Panel>
      </div>

      <div className="ac-stack" style={{ gap: 12 }}>
        <div className="ac-row ac-row--between">
          <h2 className="ac-cardtitle">Facturi e-Factura</h2>
          <label className="p-btn p-btn--secondary p-btn--sm ac-filebtn" aria-disabled={busy !== null || undefined} style={busy !== null ? { pointerEvents: 'none', opacity: 0.6 } : undefined}>
            {busy === 'import' ? 'Se lucrează…' : 'Încarcă facturi vechi'}
            <input
              type="file"
              multiple
              accept=".xml,.zip"
              onChange={(event) => {
                const files = [...(event.target.files ?? [])]
                event.target.value = ''
                if (files.length) void run('import', async () => notify(importSummary(await accountingApi.anaf.importInvoices(pfaId, files)), 'success'))
              }}
            />
          </label>
        </div>
        <div className="ac-row" role="group" aria-label="Filtru">
          {FILTERS.map((item) => {
            const tone = item.tone ? TONES[item.tone] : null
            const style = tone ? ({ '--f-border': tone.border, '--f-bg': tone.bg, '--f-text': tone.text } as CSSProperties) : undefined
            return (
              <button key={item.value} type="button" className="ac-filter ac-filter--sm" style={style} aria-pressed={item.value === filter} onClick={() => setFilter(item.value)}>
                {item.label} {messages.filter((message) => matches(message, item.value)).length}
              </button>
            )
          })}
        </div>

        <Panel>
          {visible.length === 0 ? (
            <div style={{ padding: '4px 20px' }}>
              <EmptyText>Nicio factură e-Factura.</EmptyText>
            </div>
          ) : (
            <div className="ac-tablewrap ac-tablewrap--flat">
              <table className="p-table">
                <thead>
                  <tr>
                    <th>Factura</th>
                    <th className="ac-hide-sm">Data</th>
                    <th className="p-r">Total</th>
                    <th>Tip</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {visible.map((message) => {
                    const party = message.kind === 'SENT' ? message.customerName : message.supplierName
                    const invoice = message.kind === 'RECEIVED' || message.kind === 'SENT'
                    return (
                      <tr key={message.id}>
                        <td>
                          <span className="ac-name" style={{ fontSize: 14 }}>
                            {party ?? message.anafType}
                          </span>
                          {message.invoiceNumber && (
                            <span className="ac-caption" style={{ fontSize: 13 }}>
                              {message.invoiceNumber}
                            </span>
                          )}
                        </td>
                        <td className="ac-hide-sm">{formatDate(message.issueDate ?? message.createdAtUtc)}</td>
                        <td className="p-r ac-num ac-nowrap">{message.totalAmount !== null ? formatMoney(message.totalAmount, message.currency) : ''}</td>
                        <td>
                          <div className="ac-row" style={{ gap: 6 }}>
                            <StatusPill cell={{ ...KIND_CELL[message.kind], title: message.downloadError ?? undefined }} />
                            {message.isRideInvoice && <StatusPill cell={{ tone: 'gray', label: RIDE_LABEL[message.ridePlatform ?? 'NONE'] }} />}
                            {message.kind === 'RECEIVED' && message.totalAmount !== null && PAYMENT_CELL[message.paymentStatus] && (
                              <StatusPill
                                cell={{
                                  ...PAYMENT_CELL[message.paymentStatus],
                                  title: message.paymentStatus === 'PARTIALLY_PAID' ? `${formatMoney(message.paidAmount, message.currency)} plătiți` : undefined,
                                }}
                              />
                            )}
                          </div>
                        </td>
                        <td className="ac-cellactions">
                          {invoice && message.downloaded && (
                            <>
                              {message.kind === 'SENT' && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  disabled={busy !== null}
                                  onClick={() => void run(`ride-${message.id}`, () => accountingApi.anaf.setRide(pfaId, message.id, !message.isRideInvoice))}
                                >
                                  {message.isRideInvoice ? 'Nu e cursă' : 'E cursă'}
                                </Button>
                              )}
                              <Button size="sm" variant="ghost" disabled={busy !== null} onClick={() => void file(message, 'pdf')}>
                                PDF
                              </Button>
                              <Button size="sm" variant="ghost" disabled={busy !== null} onClick={() => void file(message, 'xml')}>
                                XML
                              </Button>
                            </>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>

      <SpvSection pfaId={pfaId} />
    </div>
  )
}
