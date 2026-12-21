import { useState } from 'react'
import { LuHandCoins, LuPlus } from 'react-icons/lu'

import { SRL_PATHS } from '../../../../config/srlNavigation'
import type { Car } from '../../../../services/cars.service'
import { DateField } from '../../../common/DateField'
import { useQuickActionIntent } from '../../layout/useQuickActionIntent'
import { Badge, Button, Card, Dialog, Empty, Field, Input, Money, Note, Page, PageHeader, Search, Select, Stat, Stats, useToast } from '../../pfa-ui'
import { addDays, carName, dayOf, doneMaintenance, formatDay, total } from '../data/fleet'
import { IS_SAMPLE } from '../data/sampleMode'
import { useFleet, type Fleet } from '../data/useFleet'
import { EXPENSE_KINDS, EXPENSE_METHODS, newId, updateWorkspace, useWorkspace, type Expense, type ExpenseMethod } from '../data/workspace'
import { DataTable, OpenCell, OpenRow, PageError, PageLoading } from '../parts'

const TITLE = 'Cheltuieli'
const SERVICE = 'Service'

interface CostRow {
  id: string
  day: string
  title: string
  detail: string | null
  kind: string
  carLabel: string
  amount: number
  /** Cheltuiala editabilă. Lipsă = vine din istoricul de service. */
  expense?: Expense
}

export function SrlExpensesPage() {
  const { data, error, reload, today } = useFleet()
  if (error && !data) return <PageError title={TITLE} message={error} onRetry={reload} />
  if (!data) return <PageLoading title={TITLE} />
  return <ExpensesContent fleet={data} today={today} />
}

/** Costurile flotei. Service-ul intră singur; restul se adaugă aici, deocamdată doar în exemplu. */
function ExpensesContent({ fleet, today }: { fleet: Fleet; today: string }) {
  const workspace = useWorkspace()
  const [kind, setKind] = useState('')
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<Expense | 'new' | null>(null)
  const { intent, clearIntent } = useQuickActionIntent()

  const labelOf = (carId: string | null) => {
    const car = fleet.cars.find((entry) => entry.id === carId)
    return car ? carName(car) : 'Firmă'
  }
  const service: CostRow[] = doneMaintenance(fleet.maintenance, today)
    .filter((entry) => entry.costBani > 0)
    .map((entry) => ({ id: entry.id, day: dayOf(entry.performedAtUtc), title: entry.title, detail: null, kind: SERVICE, carLabel: entry.carLabel, amount: entry.costBani / 100 }))
  const own: CostRow[] = (IS_SAMPLE ? workspace.expenses : []).map((entry) => ({
    id: entry.id, day: entry.day, title: entry.supplier, detail: entry.reference, kind: entry.kind, carLabel: labelOf(entry.carId), amount: entry.amount, expense: entry,
  }))
  const all = [...own, ...service].sort((a, b) => b.day.localeCompare(a.day))
  const needle = search.trim().toLowerCase()
  const visible = all.filter((row) => (!kind || row.kind === kind) && (!needle || `${row.title} ${row.detail ?? ''} ${row.carLabel}`.toLowerCase().includes(needle)))
  const month = all.filter((row) => row.day >= addDays(today, -29))
  const kinds = [...new Set(all.map((row) => row.kind))]
  const dialog = editing ?? (IS_SAMPLE && intent === 'cheltuiala' ? 'new' : null)

  return (
    <Page>
      <PageHeader
        title={TITLE}
        actions={
          IS_SAMPLE ? (
            <Button variant="primary" icon={LuPlus} onClick={() => setEditing('new')}>Cheltuială nouă</Button>
          ) : (
            <Button to={`${SRL_PATHS.maintenance}?actiune=service`} icon={LuPlus}>Intervenție service</Button>
          )
        }
      />
      <Stats cols={3}>
        <Stat label="În 30 de zile" value={<Money value={total(month)} decimals={0} unit={null} />} unit="lei" />
        <Stat label="Din care service" value={<Money value={total(month.filter((row) => row.kind === SERVICE))} decimals={0} unit={null} />} unit="lei" />
        <Stat label="Total înregistrat" value={<Money value={total(all)} decimals={0} unit={null} />} unit="lei" />
      </Stats>
      <Card flush bare>
        <div className="p-tablebar p-tablebar--pad">
          <Select aria-label="Categorie" value={kind} onValueChange={setKind} options={[{ value: '', label: 'Toate categoriile' }, ...kinds.map((entry) => ({ value: entry, label: entry }))]} style={{ width: 200 }} />
          <Search value={search} onChange={setSearch} placeholder="Furnizor, document sau mașină" />
        </div>
        <DataTable
          isEmpty={visible.length === 0}
          empty={<Empty icon={LuHandCoins} title={all.length === 0 ? 'Nicio cheltuială încă' : 'Nicio cheltuială găsită'} />}
          columns={[{ label: 'Furnizor' }, { label: 'Categorie', desktop: true }, { label: 'Alocare', desktop: true }, { label: 'Data', desktop: true }, { label: 'Valoare', right: true }]}
        >
          {visible.map((row) => {
            const sub = <>{row.detail}<span className="p-show-sm">{row.detail && ' · '}{row.carLabel} · {formatDay(row.day, false)}</span></>
            const cells = (
              <>
                <td className="p-hide-sm"><Badge tone={row.kind === SERVICE ? 'accent' : 'neutral'}>{row.kind}</Badge></td>
                <td className="p-hide-sm">{row.carLabel}</td>
                <td className="p-hide-sm p-muted p-nowrap">{formatDay(row.day)}</td>
                <td className="p-r">
                  <Money value={row.amount} />
                  {row.expense?.method === 'Neachitată' && <div className="p-xs p-warn">Neachitată</div>}
                </td>
              </>
            )
            const { expense } = row
            return expense ? (
              <OpenRow key={row.id} onOpen={() => setEditing(expense)}>
                <OpenCell onOpen={() => setEditing(expense)} title={row.title} sub={sub} />
                {cells}
              </OpenRow>
            ) : (
              <tr key={row.id}>
                <td>
                  <span className="p-strong">{row.title}</span>
                  <div className="p-xs p-subtle">{sub}</div>
                </td>
                {cells}
              </tr>
            )
          })}
        </DataTable>
      </Card>

      {dialog && (
        <ExpenseForm
          expense={dialog === 'new' ? null : dialog}
          cars={fleet.cars}
          today={today}
          onClose={() => {
            setEditing(null)
            clearIntent()
          }}
        />
      )}
    </Page>
  )
}

function ExpenseForm({ expense, cars, today, onClose }: { expense: Expense | null; cars: Car[]; today: string; onClose: () => void }) {
  const [draft, setDraft] = useState<Omit<Expense, 'amount'> & { amount: string }>(() =>
    expense
      ? { ...expense, amount: String(expense.amount) }
      : { id: newId(), day: today, supplier: '', reference: '', kind: EXPENSE_KINDS[0], carId: null, method: 'Card', amount: '' },
  )
  const [error, setError] = useState<string | null>(null)
  const toast = useToast()
  const set = <K extends keyof typeof draft>(key: K, value: (typeof draft)[K]) => setDraft((current) => ({ ...current, [key]: value }))

  const save = () => {
    const amount = Number(draft.amount.replace(',', '.'))
    if (!draft.supplier.trim()) return setError('Scrie furnizorul.')
    if (!(amount > 0)) return setError('Scrie valoarea.')
    if (!draft.day) return setError('Alege data.')
    const saved: Expense = { ...draft, supplier: draft.supplier.trim(), amount }
    updateWorkspace((current) => ({ expenses: [saved, ...current.expenses.filter((entry) => entry.id !== saved.id)] }))
    toast('Cheltuiala a fost salvată în exemplu.', 'success')
    onClose()
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={expense ? 'Cheltuială' : 'Cheltuială nouă'}
      onSubmit={save}
      footer={
        <>
          {expense && (
            <Button
              variant="danger"
              onClick={() => {
                updateWorkspace((current) => ({ expenses: current.expenses.filter((entry) => entry.id !== expense.id) }))
                onClose()
              }}
              style={{ marginRight: 'auto' }}
            >
              Șterge
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>Renunță</Button>
          <Button variant="primary" type="submit">Salvează</Button>
        </>
      }
    >
      {error && <Note tone="neg">{error}</Note>}
      <div className="p-fields">
        <Field label="Furnizor"><Input value={draft.supplier} onChange={(event) => set('supplier', event.target.value)} /></Field>
        <Field label="Document"><Input value={draft.reference} onChange={(event) => set('reference', event.target.value)} /></Field>
        <Field label="Valoare (lei)"><Input inputMode="decimal" value={draft.amount} onChange={(event) => set('amount', event.target.value)} /></Field>
        <DateField label="Data" value={draft.day} onChange={(value) => set('day', value)} />
        <Field label="Alocare">
          <Select aria-label="Alocare" value={draft.carId ?? ''} onValueChange={(value) => set('carId', value || null)} options={[{ value: '', label: 'Firmă' }, ...cars.map((car) => ({ value: car.id, label: carName(car) }))]} />
        </Field>
        <Field label="Categorie">
          <Select aria-label="Categorie" value={draft.kind} onValueChange={(value) => set('kind', value)} options={EXPENSE_KINDS.map((entry) => ({ value: entry, label: entry }))} />
        </Field>
        <Field label="Metodă de plată">
          <Select aria-label="Metodă de plată" value={draft.method} onValueChange={(value) => set('method', value as ExpenseMethod)} options={EXPENSE_METHODS.map((entry) => ({ value: entry, label: entry }))} />
        </Field>
      </div>
    </Dialog>
  )
}
