import { useState } from 'react'
import { LuPlus, LuWrench } from 'react-icons/lu'
import { Link } from 'react-router-dom'

import { srlCarPath } from '../../../../config/srlNavigation'
import type { MaintenanceEntry } from '../../../../services/maintenance.service'
import { useQuickActionIntent } from '../../layout/useQuickActionIntent'
import { Badge, Button, Card, Empty, Money, Page, PageHeader, Select, Stat, Stats, formatNumber } from '../../pfa-ui'
import { addDays, carName, dayOf, daysBetween, doneMaintenance, formatDay } from '../data/fleet'
import { useFleet } from '../data/useFleet'
import { MaintenanceEntryDialog } from '../MaintenanceEntryDialog'
import { DataTable, PageError, PageLoading } from '../parts'

const TITLE = 'Istoric service'

/** Service-ul flotei: ce urmează și ce s-a făcut, în aceeași listă, ca firul să nu se rupă. */
export function SrlMaintenancePage() {
  const { data, error, reload, today } = useFleet()
  const [carId, setCarId] = useState('')
  const [adding, setAdding] = useState(false)
  const { intent, clearIntent } = useQuickActionIntent()

  if (error && !data) return <PageError title={TITLE} message={error} onRetry={reload} />
  if (!data) return <PageLoading title={TITLE} />

  const entries = [...data.maintenance].filter((entry) => !carId || entry.carId === carId).sort((a, b) => b.performedAtUtc.localeCompare(a.performedAtUtc))
  const done = doneMaintenance(data.maintenance, today)
  const cost = (from: string) => done.filter((entry) => dayOf(entry.performedAtUtc) >= from).reduce((sum, entry) => sum + entry.costBani / 100, 0)
  const close = () => {
    setAdding(false)
    clearIntent()
  }

  return (
    <Page>
      <PageHeader title={TITLE} actions={<Button variant="primary" icon={LuPlus} onClick={() => setAdding(true)} disabled={data.cars.length === 0}>Intervenție nouă</Button>} />
      <Stats cols={4}>
        <Stat label="Cost în 30 de zile" value={<Money value={cost(addDays(today, -29))} decimals={0} unit={null} />} unit="lei" />
        <Stat label="Cost anul acesta" value={<Money value={cost(`${today.slice(0, 4)}-01-01`)} decimals={0} unit={null} />} unit="lei" />
        <Stat label="Programate" value={data.maintenance.length - done.length} />
        <Stat label="Mașini cu service" value={new Set(data.maintenance.map((entry) => entry.carId)).size} />
      </Stats>

      <Card
        title="Intervenții"
        flush
        bare
        aside={
          data.cars.length > 1 && (
            <Select
              aria-label="Mașină"
              value={carId}
              onValueChange={setCarId}
              options={[{ value: '', label: 'Toate mașinile' }, ...data.cars.map((car) => ({ value: car.id, label: carName(car) }))]}
              style={{ width: 180 }}
            />
          )
        }
      >
        <DataTable
          isEmpty={entries.length === 0}
          empty={<Empty icon={LuWrench} title="Nicio intervenție înregistrată" />}
          columns={[{ label: 'Intervenție' }, { label: 'Mașină', desktop: true }, { label: 'Data', desktop: true }, { label: 'Kilometraj', right: true, desktop: true }, { label: 'Cost', right: true }]}
        >
          {entries.map((entry) => (
            <tr key={entry.id}>
              <td>
                <div className="p-row p-row--wrap" style={{ gap: '4px 8px' }}>
                  <span className="p-strong">{entry.title}</span>
                  <EntryBadge entry={entry} today={today} />
                </div>
                <div className="p-xs p-subtle">
                  <span className="p-show-sm">{entry.carLabel} · {formatDay(entry.performedAtUtc, false)}</span>
                  <span className="p-hide-sm">{entry.notes}</span>
                </div>
              </td>
              <td className="p-hide-sm"><Link to={srlCarPath(entry.carId)} className="p-rowlink">{entry.carLabel}</Link></td>
              <td className="p-hide-sm p-muted p-nowrap">{formatDay(entry.performedAtUtc)}</td>
              <td className="p-r p-hide-sm p-muted p-num">{entry.mileage != null ? `${formatNumber(entry.mileage, 0)} km` : '—'}</td>
              <td className="p-r"><Money value={entry.costBani / 100} decimals={0} /></td>
            </tr>
          ))}
        </DataTable>
      </Card>

      <MaintenanceEntryDialog
        open={adding || intent === 'service'}
        cars={data.cars}
        onClose={close}
        onSaved={() => {
          close()
          reload()
        }}
      />
    </Page>
  )
}

/** Programată sau reamintire. Cea pe kilometraj n-are dată, deci se arată ca prag, nu ca termen. */
function EntryBadge({ entry, today }: { entry: MaintenanceEntry; today: string }) {
  if (dayOf(entry.performedAtUtc) > today) return <Badge tone="accent">Programată</Badge>
  if (entry.reminderMileage != null) return <Badge>la {formatNumber(entry.reminderMileage, 0)} km</Badge>
  if (!entry.reminderDateUtc) return null
  const left = daysBetween(today, dayOf(entry.reminderDateUtc))
  if (left < 0) return <Badge tone="neg">Reamintire depășită</Badge>
  return <Badge tone={left <= 14 ? 'warn' : 'neutral'}>{left <= 60 ? `din nou în ${left} zile` : `din nou pe ${formatDay(entry.reminderDateUtc)}`}</Badge>
}
