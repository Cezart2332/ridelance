import { useState } from 'react'
import { LuPlus } from 'react-icons/lu'

import type { PaymentMethod } from '../../../../services/payments.service'
import { useQuickActionIntent } from '../../layout/useQuickActionIntent'
import { Button, Card, Page, PageHeader, Pagination, Search, Segmented } from '../../pfa-ui'
import { movementLabel, movementsOf, type Movement } from '../data/movements'
import { IS_SAMPLE } from '../data/sampleMode'
import { useFleet } from '../data/useFleet'
import { useWorkspace } from '../data/workspace'
import { MoneyTable } from '../MoneyTable'
import { SrlTabs } from '../PageTabs'
import { PageError, PageLoading } from '../parts'
import { RecordPaymentDialog } from '../RecordPaymentDialog'

const TITLE = 'Tranzacții'
const PAGE_SIZE = 15

type Filter = 'all' | PaymentMethod
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Toate' },
  { value: 'Card', label: 'Card' },
  { value: 'BankTransfer', label: 'Virament' },
  { value: 'Cash', label: 'Numerar' },
]

const matchesMethod = (movement: Movement, filter: Filter) =>
  filter === 'all' || (movement.type === 'withdrawal' ? filter === 'BankTransfer' : movement.income.method === filter)

/** Tot ce s-a încasat pe contracte. Banca are tabul ei: acolo sunt mișcările din cont, nu cele notate aici. */
export function SrlTransactionsPage() {
  const { data, error, reload } = useFleet()
  const workspace = useWorkspace()
  const [filter, setFilter] = useState<Filter>('all')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [adding, setAdding] = useState(false)
  const { intent, clearIntent } = useQuickActionIntent()

  if (error && !data) return <PageError title={TITLE} message={error} onRetry={reload} />
  if (!data) return <PageLoading title={TITLE} />

  const needle = search.trim().toLowerCase()
  const movements = movementsOf(data.income, IS_SAMPLE ? workspace.withdrawals : []).filter((movement) => {
    if (!matchesMethod(movement, filter)) return false
    if (!needle) return true
    const income = movement.type === 'income' ? movement.income.rental : null
    return `${movementLabel(movement)} ${income?.tenant.name ?? ''} ${income?.carLabel ?? ''} ${income?.publicCode ?? ''}`.toLowerCase().includes(needle)
  })
  const pages = Math.max(1, Math.ceil(movements.length / PAGE_SIZE))
  const current = Math.min(page, pages)
  const close = () => {
    setAdding(false)
    clearIntent()
  }

  return (
    <Page>
      <PageHeader title={TITLE} actions={<Button variant="primary" icon={LuPlus} onClick={() => setAdding(true)}>Încasare</Button>} />
      <SrlTabs group="transactions" />
      <Card flush bare>
        <div className="p-tablebar p-tablebar--pad">
          <Segmented<Filter>
            label="Metodă"
            value={filter}
            onChange={(next) => {
              setFilter(next)
              setPage(1)
            }}
            options={FILTERS}
          />
          <Search
            value={search}
            onChange={(next) => {
              setSearch(next)
              setPage(1)
            }}
            placeholder="Client, mașină sau contract"
          />
        </div>
        <MoneyTable movements={movements.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)} empty={data.income.length === 0 ? 'Nicio plată înregistrată încă.' : 'Nicio tranzacție găsită.'} />
        {pages > 1 && (
          <div className="p-card__foot p-row" style={{ justifyContent: 'center' }}>
            <Pagination count={pages} page={current} onChange={setPage} />
          </div>
        )}
      </Card>
      <RecordPaymentDialog
        open={adding || intent === 'incasare'}
        rentals={data.rentals}
        onClose={close}
        onSaved={() => {
          close()
          reload()
        }}
      />
    </Page>
  )
}
