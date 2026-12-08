import { useEffect, useState } from 'react'
import { serviceOrdersService, type ServiceOrder } from '../../../../services/serviceOrders.service'
import { Badge, Empty, Field, Loading, Note, Select } from '../../pfa-ui'

function formatAmount(bani: number | null): string {
  if (bani == null) return '—'
  return `${(bani / 100).toLocaleString('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} lei`
}

function statusBadge(status: string) {
  const paid = status.toLowerCase() === 'paid'
  return <Badge tone={paid ? 'pos' : 'warn'}>{paid ? 'Plătit' : 'În așteptare'}</Badge>
}

const STATUS_OPTIONS = [
  { value: '', label: 'Toate' },
  { value: 'Paid', label: 'Plătite' },
  { value: 'Pending', label: 'În așteptare' },
]

export function ServicesAdminView() {
  const [orders, setOrders] = useState<ServiceOrder[]>([])
  const [error, setError] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<string>('')
  // Se încarcă până când lista afișată e cea pentru filtrul ales.
  const [loadedFilter, setLoadedFilter] = useState<string | null>(null)
  const loading = loadedFilter !== statusFilter

  useEffect(() => {
    serviceOrdersService
      .getAllAdmin(statusFilter || undefined)
      .then((items) => {
        setOrders(items)
        setError(null)
      })
      .catch(() => setError('Nu s-au putut încărca comenzile de servicii.'))
      .finally(() => setLoadedFilter(statusFilter))
  }, [statusFilter])

  return (
    <div className="p-stack" style={{ gap: 20 }}>
      <header className="p-head">
        <h1>Comenzi de servicii</h1>
      </header>

      <div style={{ maxWidth: 220 }}>
        <Field label="Filtru status">
          <Select value={statusFilter} onValueChange={setStatusFilter} options={STATUS_OPTIONS} aria-label="Filtru status" />
        </Field>
      </div>

      {loading && <Loading />}
      {error && <Note tone="neg">{error}</Note>}
      {!loading && !error && orders.length === 0 && <Empty title="Nicio comandă de serviciu." />}
      {!loading && !error && orders.length > 0 && (
        <div className="p-table-wrap">
          <table className="p-table">
            <thead>
              <tr>
                <th>Client</th>
                <th>Serviciu</th>
                <th>Sumă</th>
                <th>Data</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td>
                    <div style={{ fontWeight: 650 }}>{order.customerName}</div>
                    <div className="p-xs p-muted">{order.customerEmail}</div>
                    <div className="p-xs p-muted">{order.customerPhone}</div>
                  </td>
                  <td style={{ fontWeight: 700 }}>{order.serviceTitle}</td>
                  <td style={{ fontWeight: 600 }}>{formatAmount(order.amountBani)}</td>
                  <td className="p-xs p-muted">
                    {(order.paidAtUtc ?? order.createdAtUtc)
                      ? new Date(order.paidAtUtc ?? order.createdAtUtc).toLocaleString('ro-RO')
                      : '—'}
                  </td>
                  <td>{statusBadge(order.status)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
