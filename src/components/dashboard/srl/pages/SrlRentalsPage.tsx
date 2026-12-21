import { useState } from 'react'
import { LuFileText, LuPlus } from 'react-icons/lu'

import type { Rental } from '../../../../services/rentals.service'
import { Button, Card, Empty, Money, Page, PageHeader, Search, Stat, Stats, Tabs } from '../../pfa-ui'
import { useQuickActionIntent } from '../../layout/useQuickActionIntent'
import { dueOf, formatDay, holdsCar, isRunning } from '../data/fleet'
import { useFleet } from '../data/useFleet'
import { NewRentalDialog } from '../NewRentalDialog'
import { DataTable, OpenCell, OpenRow, PageError, PageLoading } from '../parts'
import { RentalBadge, RentalSheet } from '../RentalSheet'

const TITLE = 'Contracte'

type TabId = 'open' | 'upcoming' | 'completed' | 'all'
const TABS: { value: TabId; label: string; match: (rental: Rental) => boolean }[] = [
  { value: 'open', label: 'Active', match: isRunning },
  { value: 'upcoming', label: 'Viitoare', match: (rental) => rental.status === 'upcoming' },
  { value: 'completed', label: 'Încheiate', match: (rental) => rental.status === 'completed' },
  // Plasa de siguranță: un contract pregătit sau anulat n-ar apărea în niciun alt tab.
  { value: 'all', label: 'Toate', match: () => true },
]

/** Registrul contractelor. Un rând deschide contractul cu plățile, documentele și predarea lui. */
export function SrlRentalsPage() {
  const { data, error, reload, today } = useFleet()
  const [tab, setTab] = useState<TabId>('open')
  const [search, setSearch] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const { intent, clearIntent } = useQuickActionIntent()

  if (error && !data) return <PageError title={TITLE} message={error} onRetry={reload} />
  if (!data) return <PageLoading title={TITLE} />

  const running = data.rentals.filter(isRunning)
  const needle = search.trim().toLowerCase()
  const match = TABS.find((entry) => entry.value === tab)!.match
  const visible = data.rentals
    .filter(match)
    .filter((rental) => !needle || `${rental.publicCode} ${rental.tenant.name} ${rental.carLabel}`.toLowerCase().includes(needle))
    .sort((a, b) => b.startAtUtc.localeCompare(a.startAtUtc))
  const open = data.rentals.find((rental) => rental.id === openId) ?? null
  const busy = new Set(data.rentals.filter(holdsCar).map((rental) => rental.carId))
  const closeDialog = () => {
    setAdding(false)
    clearIntent()
  }

  return (
    <Page>
      <PageHeader title={TITLE} actions={<Button variant="primary" icon={LuPlus} onClick={() => setAdding(true)} disabled={data.cars.length === 0}>Contract nou</Button>} />

      <Stats cols={4}>
        <Stat label="Contracte active" value={running.length} />
        <Stat label="Chirii pe săptămână" value={<Money value={running.reduce((sum, rental) => sum + rental.weeklyRentBani / 100, 0)} decimals={0} unit={null} />} unit="lei" />
        <Stat label="Garanții de restituit" value={<Money value={running.reduce((sum, rental) => sum + rental.depositBani / 100, 0)} decimals={0} unit={null} />} unit="lei" />
        <Stat label="Mașini libere" value={data.cars.filter((car) => !busy.has(car.id) && car.listingStatus !== 'Archived').length} />
      </Stats>

      <Card flush bare>
        <div className="p-tablebar">
          <Tabs<TabId>
            label="Starea contractelor"
            value={tab}
            onChange={setTab}
            items={TABS.map((entry) => ({ value: entry.value, label: entry.label, count: data.rentals.filter(entry.match).length }))}
          />
          <Search value={search} onChange={setSearch} placeholder="Client, mașină sau cod" />
        </div>
        <DataTable
          isEmpty={visible.length === 0}
          empty={<Empty icon={LuFileText} title={data.rentals.length === 0 ? 'Niciun contract încă' : 'Niciun contract aici'} />}
          columns={[
            { label: 'Client' },
            { label: 'Mașină', desktop: true },
            { label: 'Perioadă', desktop: true },
            { label: 'Stare', desktop: true },
            { label: 'Chirie', right: true },
          ]}
        >
          {visible.map((rental) => (
            <OpenRow key={rental.id} onOpen={() => setOpenId(rental.id)}>
              <OpenCell onOpen={() => setOpenId(rental.id)} title={rental.tenant.name} sub={<>{rental.publicCode}<span className="p-show-sm"> · {rental.carLabel}</span></>} />
              <td className="p-hide-sm">{rental.carLabel}</td>
              <td className="p-hide-sm p-muted p-nowrap">{formatDay(rental.startAtUtc, false)} – {formatDay(rental.endAtUtc)}</td>
              <td className="p-hide-sm"><RentalBadge status={rental.status} /></td>
              <td className="p-r">
                <Money value={rental.weeklyRentBani / 100} decimals={0} />
                <div className="p-xs p-subtle">pe săptămână</div>
              </td>
            </OpenRow>
          ))}
        </DataTable>
      </Card>

      <RentalSheet
        rental={open}
        due={open ? dueOf(open, data.income, today) : null}
        onClose={() => {
          setOpenId(null)
          // În panou se pot înregistra plăți și predări: lista se reîmprospătează la închidere.
          reload()
        }}
      />
      <NewRentalDialog
        open={adding || intent === 'inchiriere'}
        cars={data.cars.filter((car) => car.listingStatus !== 'Archived')}
        onClose={closeDialog}
        onSaved={() => {
          closeDialog()
          reload()
        }}
      />
    </Page>
  )
}
