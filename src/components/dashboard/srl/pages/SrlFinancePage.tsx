import { useMemo, useState } from 'react'
import { LuChartColumn } from 'react-icons/lu'
import { Link } from 'react-router-dom'

import { srlCarPath } from '../../../../config/srlNavigation'
import { Card, Money, Page, PageHeader, Segmented, Stat, Stats } from '../../pfa-ui'
import { addDays, carName, dayOf, doneMaintenance, inRange, monthBuckets, total } from '../data/fleet'
import { IS_SAMPLE } from '../data/sampleMode'
import { useFleet, type Fleet } from '../data/useFleet'
import { useWorkspace } from '../data/workspace'
import { IncomeChart } from '../IncomeChart'
import { DataTable, Lines, PageError, PageLoading } from '../parts'

const TITLE = 'Situație financiară'
type Period = 'month' | 'previous' | 'year' | 'all'

export function SrlFinancePage() {
  const { data, error, reload, today } = useFleet()
  if (error && !data) return <PageError title={TITLE} message={error} onRetry={reload} />
  if (!data) return <PageLoading title={TITLE} />
  return <FinanceContent fleet={data} today={today} />
}

function rangeOf(period: Period, today: string): { from: string; to: string } {
  const firstOfMonth = `${today.slice(0, 8)}01`
  if (period === 'month') return { from: firstOfMonth, to: today }
  if (period === 'year') return { from: `${today.slice(0, 4)}-01-01`, to: today }
  if (period === 'all') return { from: '0000-00-00', to: today }
  const to = addDays(firstOfMonth, -1)
  return { from: `${to.slice(0, 8)}01`, to }
}

/** Chirii minus costuri, pe perioada aleasă. Garanțiile stau separat: nu sunt nici venit, nici cost. */
function FinanceContent({ fleet, today }: { fleet: Fleet; today: string }) {
  const workspace = useWorkspace()
  const [period, setPeriod] = useState<Period>('month')
  const range = useMemo(() => rangeOf(period, today), [period, today])
  // Ultimele 12 luni, dar nu mai puțin de 6: lunile goale dinaintea primei chirii nu spun nimic.
  const months = useMemo(() => {
    const first = fleet.income.reduce((min, entry) => (entry.day < min ? entry.day : min), today)
    return monthBuckets(today, 12).filter((bucket, index) => index >= 6 || bucket.to >= first)
  }, [today, fleet.income])

  const inPeriod = fleet.income.filter((entry) => inRange(entry.day, range))
  const rent = inPeriod.filter((entry) => entry.kind === 'rent')
  const service = doneMaintenance(fleet.maintenance, today)
    .filter((entry) => inRange(dayOf(entry.performedAtUtc), range))
    .map((entry) => ({ carId: entry.carId, amount: entry.costBani / 100 }))
  // Cheltuielile firmei n-au încă server: intră în calcul doar în exemplu.
  const expenses = (IS_SAMPLE ? workspace.expenses : []).filter((entry) => inRange(entry.day, range))
  const costs = total(service) + total(expenses)
  const net = total(rent) - costs

  const cars = fleet.cars
    .map((car) => {
      const income = total(rent.filter((entry) => entry.rental.carId === car.id))
      const cost = total(service.filter((entry) => entry.carId === car.id)) + total(expenses.filter((entry) => entry.carId === car.id))
      return { car, income, cost, net: income - cost }
    })
    .filter((row) => row.income > 0 || row.cost > 0)
    .sort((a, b) => b.net - a.net)

  return (
    <Page>
      <PageHeader
        title={TITLE}
        actions={
          <Segmented<Period>
            label="Perioadă"
            value={period}
            onChange={setPeriod}
            options={[
              { value: 'month', label: 'Luna' },
              { value: 'previous', label: 'Luna trecută' },
              { value: 'year', label: 'Anul' },
              { value: 'all', label: 'Tot' },
            ]}
          />
        }
      />

      <Stats cols={4}>
        <Stat label="Chirii încasate" value={<Money value={total(rent)} unit={null} />} unit="lei" />
        <Stat label="Costuri" value={<Money value={costs} unit={null} />} unit="lei" />
        <Stat label="Diferență" value={<Money value={net} unit={null} className={net < 0 ? 'p-neg' : undefined} />} unit="lei" />
        <Stat label="Garanții primite" value={<Money value={total(inPeriod.filter((entry) => entry.kind === 'deposit'))} unit={null} />} unit="lei" />
      </Stats>

      <div className="p-grid p-grid--main">
        <Card title="Chirii pe luni" icon={LuChartColumn}>
          <IncomeChart income={fleet.income} buckets={months} height={250} />
        </Card>
        <Card title="Din ce se compune">
          <Lines
            rows={[
              ['Chirii cu cardul', <Money key="card" value={total(rent.filter((entry) => entry.method === 'Card'))} />],
              ['Chirii prin virament', <Money key="transfer" value={total(rent.filter((entry) => entry.method === 'BankTransfer' || entry.method === 'Other'))} />],
              ['Chirii în numerar', <Money key="cash" value={total(rent.filter((entry) => entry.method === 'Cash'))} />],
              ['Service', <Money key="service" value={-total(service)} />],
              IS_SAMPLE && ['Alte cheltuieli', <Money key="other" value={-total(expenses)} />],
            ]}
          />
          <div className="p-lines">
            <div className="p-lines__total">
              <span>Diferență</span>
              <Money value={net} className={net < 0 ? 'p-neg' : undefined} />
            </div>
          </div>
        </Card>
      </div>

      <Card title="Pe mașini" flush bare>
        <DataTable
          isEmpty={cars.length === 0}
          empty={<p className="p-tableempty">Nicio mișcare în perioadă.</p>}
          columns={[{ label: 'Mașină' }, { label: 'Chirii', right: true, desktop: true }, { label: 'Costuri', right: true, desktop: true }, { label: 'Diferență', right: true }]}
        >
          {cars.map((row) => (
            <tr key={row.car.id}>
              <td>
                <Link to={srlCarPath(row.car.id)} className="p-rowlink p-strong">{carName(row.car)}</Link>
                <div className="p-xs p-subtle">{row.car.details?.plateNumber}</div>
              </td>
              <td className="p-r p-hide-sm"><Money value={row.income} decimals={0} /></td>
              <td className="p-r p-hide-sm p-muted"><Money value={-row.cost} decimals={0} /></td>
              <td className="p-r"><Money value={row.net} decimals={0} className={row.net < 0 ? 'p-neg' : undefined} /></td>
            </tr>
          ))}
        </DataTable>
      </Card>
    </Page>
  )
}
