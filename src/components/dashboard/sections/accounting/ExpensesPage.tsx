import { useEffect, useMemo, useState } from 'react'
import { LuPaperclip, LuPlus, LuReceipt } from 'react-icons/lu'

import { expenseService, type DeductibleExpense } from '../../../../services/expense.service'
import { getErrorMessage } from '../../../../utils/errorHandler'
import { openDocument } from '../../../common/documentViewerBus'
import { useQuickActionIntent } from '../../layout/useQuickActionIntent'
import { Button, Card, Empty, Money, Note, Page, PageHeader, Search, Segmented, Select, Skeleton, Status, formatMoney, type Tone } from '../../pfa-ui'
import { ExpenseDialog } from './ExpenseDialog'

const MONTHS = ['Ianuarie', 'Februarie', 'Martie', 'Aprilie', 'Mai', 'Iunie', 'Iulie', 'August', 'Septembrie', 'Octombrie', 'Noiembrie', 'Decembrie']

type StatusFilter = 'all' | 'Confirmed' | 'Draft'
const STATUS_OPTIONS: ReadonlyArray<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'Toate' },
  { value: 'Confirmed', label: 'Confirmate' },
  { value: 'Draft', label: 'Ciorne' },
]

const shortDate = (value: string | null) => {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('ro-RO', { day: '2-digit', month: 'short' })
}

function statusOf(expense: DeductibleExpense): { label: string; tone: Tone } {
  if (expense.isNote && expense.documentStatus !== 'Rejected') return expense.annexOfDocumentId ? { label: 'Legată de bon', tone: 'pos' } : { label: 'Fără bon', tone: 'warn' }
  if (expense.status === 'Draft' && !expense.duplicate && !expense.ledgerEntryId) return { label: 'Ciornă', tone: 'neutral' }
  if (expense.documentStatus === 'Rejected') return { label: 'Respins', tone: 'neg' }
  if (expense.duplicate) return { label: 'Posibil duplicat', tone: 'warn' }
  if (expense.awaitingPayment) return { label: 'Așteaptă plata', tone: 'accent' }
  if (!expense.ledgerEntryId) return { label: 'Fără plată', tone: 'warn' }
  if (expense.documentStatus === 'Verified') return { label: 'Confirmată', tone: 'pos' }
  return { label: 'În verificare', tone: 'accent' }
}

export function ExpensesPage({ pfaRegistrationId }: { pfaRegistrationId: string | null }) {
  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState<number | 'all'>(now.getMonth() + 1)
  const [category, setCategory] = useState('all')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [search, setSearch] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<DeductibleExpense | null>(null)
  const [reloadToken, setReloadToken] = useState(0)
  const { intent, clearIntent } = useQuickActionIntent()
  const showDialog = dialogOpen || intent === 'cheltuiala'

  const key = `${pfaRegistrationId}|${year}|${month}|${reloadToken}`
  const [loaded, setLoaded] = useState<{ key: string; items: DeductibleExpense[]; error: string | null }>({ key: '', items: [], error: null })

  useEffect(() => {
    if (!pfaRegistrationId) return undefined
    let cancelled = false
    expenseService
      .getByPfa(pfaRegistrationId, year, month === 'all' ? undefined : month)
      .then((items) => {
        if (!cancelled) setLoaded({ key, items: items ?? [], error: null })
      })
      .catch((cause: unknown) => {
        if (!cancelled) setLoaded({ key, items: [], error: getErrorMessage(cause, 'Nu am putut încărca cheltuielile.') })
      })
    return () => {
      cancelled = true
    }
  }, [key, pfaRegistrationId, year, month])

  const loading = pfaRegistrationId !== null && loaded.key !== key
  const categories = useMemo(() => [...new Map(loaded.items.map((item) => [item.catalogCategory, item.itemName])).entries()], [loaded.items])

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return loaded.items.filter((expense) => {
      if (status !== 'all' && expense.status !== status) return false
      if (category !== 'all' && expense.catalogCategory !== category) return false
      if (!needle) return true
      return expense.itemName.toLowerCase().includes(needle) || (expense.supplierName ?? '').toLowerCase().includes(needle)
    })
  }, [loaded.items, status, category, search])

  const total = visible.reduce((sum, expense) => sum + (expense.amountRon ?? 0), 0)
  const deductible = visible.reduce((sum, expense) => sum + (expense.deductibleAmount ?? 0), 0)
  const years = Array.from({ length: 5 }, (_, index) => now.getFullYear() - index)
  const period = month === 'all' ? String(year) : `${MONTHS[month - 1]} ${year}`

  return (
    <Page>
      <PageHeader
        title="Cheltuieli"
        actions={
          <Button variant="primary" icon={LuPlus} onClick={() => setDialogOpen(true)} disabled={!pfaRegistrationId}>
            Adaugă cheltuială
          </Button>
        }
      />

      <div className="p-filters">
        <Select aria-label="An" value={year} onChange={(e) => setYear(Number(e.target.value))}>
          {years.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </Select>
        <Select aria-label="Lună" value={month} onChange={(e) => setMonth(e.target.value === 'all' ? 'all' : Number(e.target.value))}>
          <option value="all">Tot anul</option>
          {MONTHS.map((label, index) => (
            <option key={label} value={index + 1}>
              {label}
            </option>
          ))}
        </Select>
        <Segmented label="Status" value={status} options={STATUS_OPTIONS} onChange={setStatus} />
        {categories.length > 1 && (
          <Select aria-label="Categorie" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="all">Toate categoriile</option>
            {categories.map(([code, label]) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </Select>
        )}
        <Search value={search} onChange={setSearch} placeholder="Furnizor sau denumire" />
      </div>

      {loaded.error && <Note tone="neg">{loaded.error}</Note>}

      <Card
        flush
        title={period}
        meta={visible.length ? `${visible.length} ${visible.length === 1 ? 'document' : 'documente'}` : undefined}
        aside={
          visible.length > 0 && (
            <span className="p-small p-muted p-num">
              Total <strong className="p-strong">{formatMoney(total)}</strong> · deductibil <strong className="p-strong">{formatMoney(deductible)}</strong>
            </span>
          )
        }
      >
        {loading ? (
          <div className="p-stack p-stack--sm" style={{ padding: 16 }}>
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} h={40} />
            ))}
          </div>
        ) : visible.length === 0 ? (
          <Empty
            icon={LuReceipt}
            title="Nicio cheltuială"
            action={
              <Button size="sm" icon={LuPlus} onClick={() => setDialogOpen(true)} disabled={!pfaRegistrationId}>
                Încarcă un bon
              </Button>
            }
          />
        ) : (
          <>
            <div className="p-table-wrap p-desktop-only">
              <table className="p-table">
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Furnizor</th>
                    <th>Categorie</th>
                    <th>Document</th>
                    <th className="p-r">Sumă</th>
                    <th className="p-r">Deductibil</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((expense) => {
                    const state = statusOf(expense)
                    return (
                      <tr key={expense.id} onClick={() => setEditing(expense)} style={{ cursor: 'pointer' }}>
                        <td className="p-nowrap p-muted">{shortDate(expense.expenseDate)}</td>
                        <td className="p-strong">{expense.supplierName ?? '—'}</td>
                        <td className="p-muted">{expense.isNote ? 'Notă justificativă' : expense.itemName}</td>
                        <td>
                          <button
                            type="button"
                            className="p-btn p-btn--link p-btn--sm"
                            onClick={(event) => {
                              event.stopPropagation()
                              openDocument(expense.documentId, expense.originalFileName)
                            }}
                          >
                            <LuPaperclip aria-hidden />
                            {expense.documentTypeLabel ?? 'Vezi'}
                          </button>
                        </td>
                        <td className="p-r">{expense.amountRon == null ? '—' : <Money value={expense.amountRon} />}</td>
                        <td className="p-r p-muted">{expense.deductibleAmount == null ? '—' : <Money value={expense.deductibleAmount} />}</td>
                        <td>
                          <Status tone={state.tone}>{state.label}</Status>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <ul className="p-list p-list--hover p-mobile-only">
              {visible.map((expense) => {
                const state = statusOf(expense)
                return (
                  <li key={expense.id} onClick={() => setEditing(expense)}>
                    <div className="p-item__main">
                      <div className="p-item__title">{expense.supplierName ?? expense.itemName}</div>
                      <div className="p-item__sub">
                        {shortDate(expense.expenseDate)} · {expense.isNote ? 'Notă justificativă' : expense.itemName}
                      </div>
                    </div>
                    <div className="p-item__end" style={{ flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                      {expense.amountRon == null ? '—' : <Money value={expense.amountRon} />}
                      <Status tone={state.tone}>{state.label}</Status>
                    </div>
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </Card>

      {(showDialog || editing) && (
        <ExpenseDialog
          pfaRegistrationId={pfaRegistrationId}
          expense={editing ?? undefined}
          onClose={() => {
            setDialogOpen(false)
            setEditing(null)
            clearIntent()
          }}
          onSaved={() => setReloadToken((token) => token + 1)}
        />
      )}
    </Page>
  )
}
