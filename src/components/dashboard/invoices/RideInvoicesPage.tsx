import { useMemo, useState } from 'react'
import { LuArrowLeftRight, LuDownload, LuFileText, LuReceipt, LuUpload } from 'react-icons/lu'

import { clientAnafService } from '../../../services/clientAnaf.service'
import type { EFacturaMessage } from '../../../shared/accounting/api/types'
import { importSummary } from '../../../shared/accounting/importSummary'
import { downloadBlob, openBlob, useApi } from '../../../shared/accounting/ui/useApi'
import { getErrorMessage } from '../../../utils/errorHandler'
import { Bar, Button, Card, CHART, Empty, FilePick, IconButton, Money, Note, Page, PageHeader, Platform, Search, Skeleton, formatNumber } from '../pfa-ui'

const PLATFORM_NAME = { UBER: 'uber', BOLT: 'bolt' } as const

const monthKey = (iso: string) => iso.slice(0, 7)
const monthLabel = (key: string) => {
  const label = new Date(`${key}-01T00:00:00`).toLocaleDateString('ro-RO', { month: 'long', year: 'numeric' })
  return label.charAt(0).toUpperCase() + label.slice(1)
}
const dayLabel = (iso: string) => new Date(iso).toLocaleDateString('ro-RO', { day: '2-digit', month: '2-digit' })

/**
 * Facturile curselor: Fonoa (înainte, Oblio) le emite din Uber și Bolt în numele PFA-ului și le trimite
 * în SPV; le aducem de acolo prin API-ul ANAF. ANAF ține lista 60 de zile, cele mai vechi se încarcă
 * din XML-uri. Un registru, nu un inbox: număr, dată, pasager, platformă, sumă, grupate pe luni.
 */
export function RideInvoicesPage() {
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [imported, setImported] = useState('')
  const efactura = useApi(clientAnafService.efactura, [])

  const all = useMemo(() => (efactura.data?.messages ?? []).filter((m) => m.isRideInvoice), [efactura.data])
  const query = search.trim().toLocaleLowerCase('ro')
  const invoices = all.filter((m) => `${m.invoiceNumber ?? ''} ${m.customerName ?? ''} ${m.details ?? ''}`.toLocaleLowerCase('ro').includes(query))

  const months = useMemo(() => {
    const groups = new Map<string, EFacturaMessage[]>()
    for (const invoice of [...invoices].sort((a, b) => (b.issueDate ?? b.createdAtUtc).localeCompare(a.issueDate ?? a.createdAtUtc))) {
      const key = monthKey(invoice.issueDate ?? invoice.createdAtUtc)
      groups.set(key, [...(groups.get(key) ?? []), invoice])
    }
    return [...groups.entries()]
  }, [invoices])

  const totals = useMemo(() => {
    const sum = (list: EFacturaMessage[]) => list.reduce((acc, m) => acc + (m.totalAmount ?? 0), 0)
    return {
      all: sum(all),
      bolt: sum(all.filter((m) => m.ridePlatform === 'BOLT')),
      uber: sum(all.filter((m) => m.ridePlatform === 'UBER')),
      other: sum(all.filter((m) => !m.ridePlatform)),
    }
  }, [all])

  const file = async (id: string, kind: 'xml' | 'pdf') => {
    setBusy(true)
    setError('')
    try {
      const blob = await clientAnafService.invoiceFile(id, kind)
      if (kind === 'pdf') openBlob(blob)
      else downloadBlob(blob, `Factura_cursa_${id}.xml`)
    } catch (cause) {
      setError(getErrorMessage(cause, 'Documentul nu poate fi deschis.'))
    } finally {
      setBusy(false)
    }
  }

  const notRide = async (id: string) => {
    setBusy(true)
    setError('')
    try {
      await clientAnafService.setRide(id, false)
      efactura.reload()
    } catch (cause) {
      setError(getErrorMessage(cause, 'Factura nu a putut fi mutată.'))
    } finally {
      setBusy(false)
    }
  }

  const upload = async (files: File[]) => {
    setBusy(true)
    setError('')
    setImported('')
    try {
      setImported(importSummary(await clientAnafService.importInvoices(files)))
      efactura.reload()
    } catch (cause) {
      setError(getErrorMessage(cause, 'Facturile nu au putut fi încărcate.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Page>
      <PageHeader
        title="Facturi curse"
        actions={
          <FilePick multiple accept=".xml,.zip" onFiles={(files) => void upload(files)} disabled={busy} testId="ride-upload">
            {(open) => (
              <Button icon={LuUpload} onClick={open} disabled={busy}>
                Încarcă facturi vechi
              </Button>
            )}
          </FilePick>
        }
      />

      {imported && <Note tone="pos">{imported}</Note>}
      {(error || efactura.error) && (
        <Note tone="neg" actions={efactura.error ? <Button size="sm" onClick={efactura.reload}>Reîncearcă</Button> : undefined}>
          {error || efactura.error}
        </Note>
      )}

      {all.length > 0 && (
        <Card flush bare>
          <div className="p-tape">
            <div>
              <div className="p-stat__label">Total facturat</div>
              <div className="p-figure p-figure--lg" style={{ marginTop: 4 }}>
                <Money value={totals.all} />
              </div>
              <div style={{ marginTop: 12 }}>
                <Bar
                  parts={[
                    { value: totals.bolt, color: CHART.bolt, label: 'Bolt' },
                    { value: totals.uber, color: CHART.uber, label: 'Uber' },
                    { value: totals.other, color: 'var(--line-strong)', label: 'Fără platformă' },
                  ]}
                />
              </div>
            </div>
            <div>
              <div className="p-stat__label">Facturi</div>
              <div className="p-stat__value p-num">{formatNumber(all.length, 0)}</div>
            </div>
            <div>
              <div className="p-stat__label">
                <Platform name="bolt" />
              </div>
              <div className="p-stat__value">
                <Money value={totals.bolt} />
              </div>
            </div>
            <div>
              <div className="p-stat__label">
                <Platform name="uber" />
              </div>
              <div className="p-stat__value">
                <Money value={totals.uber} />
              </div>
            </div>
          </div>
        </Card>
      )}

      <Card
        flush
        bare
        title="Registru"
        aside={<Search value={search} onChange={setSearch} placeholder="Număr sau pasager" style={{ width: 'min(240px, 44vw)' }} />}
      >
        {efactura.loading ? (
          <div className="p-stack p-stack--sm" style={{ padding: 16 }}>
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} h={30} />
            ))}
          </div>
        ) : efactura.error ? null : !invoices.length ? (
          <div data-testid="ride-invoices">
            <Empty icon={LuReceipt} title={search ? 'Niciun rezultat' : 'Nicio factură de cursă'} />
          </div>
        ) : (
          <div className="p-table-wrap" data-testid="ride-invoices">
            <table className="p-ledger">
              <thead>
                <tr>
                  <th>Număr</th>
                  <th>Data</th>
                  <th>Pasager</th>
                  <th>Platformă</th>
                  <th style={{ textAlign: 'right' }}>Sumă</th>
                  <th aria-label="Acțiuni" />
                </tr>
              </thead>
              {months.map(([key, list]) => (
                <tbody key={key}>
                  <tr className="p-ledger__month">
                    <td colSpan={4}>
                      {monthLabel(key)} <span className="p-subtle" style={{ fontWeight: 400, marginLeft: 6 }}>{list.length}</span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <Money value={list.reduce((acc, m) => acc + (m.totalAmount ?? 0), 0)} />
                    </td>
                    <td />
                  </tr>
                  {list.map((invoice) => (
                    <tr key={invoice.id}>
                      <td className="p-ledger__no">{invoice.invoiceNumber ?? '—'}</td>
                      <td className="p-muted p-nowrap">{dayLabel(invoice.issueDate ?? invoice.createdAtUtc)}</td>
                      <td className="p-ellipsis" style={{ maxWidth: 280 }} title={`${invoice.supplierName ?? ''} → ${invoice.customerName ?? ''}`}>
                        {invoice.customerName ?? invoice.customerCif ?? '—'}
                      </td>
                      <td>{invoice.ridePlatform ? <Platform name={PLATFORM_NAME[invoice.ridePlatform]} /> : <span className="p-subtle">—</span>}</td>
                      <td style={{ textAlign: 'right' }}>{invoice.totalAmount != null ? <Money value={invoice.totalAmount} /> : '—'}</td>
                      <td>
                        <div className="p-ledger__actions">
                          {invoice.downloaded && (
                            <>
                              <IconButton size="sm" icon={LuFileText} label="Vezi PDF" disabled={busy} onClick={() => void file(invoice.id, 'pdf')} />
                              <IconButton size="sm" icon={LuDownload} label="Descarcă XML" disabled={busy} onClick={() => void file(invoice.id, 'xml')} />
                            </>
                          )}
                          <IconButton size="sm" icon={LuArrowLeftRight} label="Nu e cursă" disabled={busy} onClick={() => void notRide(invoice.id)} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          </div>
        )}
      </Card>
    </Page>
  )
}
