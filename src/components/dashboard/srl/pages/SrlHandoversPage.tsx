import { useState } from 'react'
import { LuKeyRound, LuLogIn, LuLogOut } from 'react-icons/lu'

import type { Rental } from '../../../../services/rentals.service'
import { Badge, Button, Card, Empty, Page, PageHeader, cx } from '../../pfa-ui'
import { dayOf, daysBetween, formatDay } from '../data/fleet'
import { useFleet } from '../data/useFleet'
import { PageError, PageLoading } from '../parts'
import { RentalSheet } from '../RentalSheet'

const TITLE = 'Predări și returnări'

interface Handover {
  id: string
  kind: 'out' | 'in'
  day: string
  rental: Rental
}

/** Fiecare contract are două momente: predarea la început și returnarea la sfârșit. */
function handoversOf(rentals: Rental[]): Handover[] {
  return rentals
    .filter((rental) => rental.status !== 'draft' && rental.status !== 'cancelled')
    .flatMap((rental) => [
      { id: `${rental.id}-out`, kind: 'out' as const, day: dayOf(rental.startAtUtc), rental },
      { id: `${rental.id}-in`, kind: 'in' as const, day: dayOf(rental.closedAtUtc ?? rental.endAtUtc), rental },
    ])
}

export function SrlHandoversPage() {
  const { data, error, reload, today } = useFleet()
  const [openId, setOpenId] = useState<string | null>(null)

  if (error && !data) return <PageError title={TITLE} message={error} onRetry={reload} />
  if (!data) return <PageLoading title={TITLE} />

  const all = handoversOf(data.rentals)
  // O returnare depășită, cu contractul încă deschis, rămâne de făcut: nu intră în istoric.
  const pending = (item: Handover) => (item.kind === 'out' ? item.day >= today && item.rental.status === 'upcoming' : !item.rental.closedAtUtc && item.rental.status !== 'completed')
  const next = all.filter(pending).sort((a, b) => a.day.localeCompare(b.day))
  const past = all.filter((item) => !pending(item)).sort((a, b) => b.day.localeCompare(a.day))

  return (
    <Page>
      <PageHeader title={TITLE} />
      <Card title="Urmează" bare>
        <HandoverRows items={next} today={today} empty="Nicio predare programată" onOpen={setOpenId} />
      </Card>
      <Card title="Istoric" bare>
        <HandoverRows items={past} today={today} empty="Nicio predare făcută" onOpen={setOpenId} done />
      </Card>
      <RentalSheet
        rental={data.rentals.find((rental) => rental.id === openId) ?? null}
        initialTab="handover"
        onClose={() => {
          setOpenId(null)
          reload()
        }}
      />
    </Page>
  )
}

function HandoverRows({ items, today, empty, onOpen, done }: { items: Handover[]; today: string; empty: string; onOpen: (rentalId: string) => void; done?: boolean }) {
  if (items.length === 0) return <Empty icon={LuKeyRound} title={empty} />
  return (
    <ul className="p-list">
      {items.map((item) => {
        const Icon = item.kind === 'out' ? LuLogOut : LuLogIn
        const left = daysBetween(today, item.day)
        return (
          <li key={item.id} className={cx(!done && 'p-item--wrap')}>
            <span className={cx('p-item__icon', !done && 'p-item__icon--accent')}>
              <Icon aria-hidden />
            </span>
            <span className="p-item__main">
              <span className="p-item__title p-ellipsis" style={{ display: 'block' }}>{item.kind === 'out' ? 'Predare' : 'Returnare'} · {item.rental.carLabel}</span>
              <span className="p-item__sub p-ellipsis" style={{ display: 'block' }}>{item.rental.tenant.name}<span className="p-show-sm"> · {formatDay(item.day, false)}</span></span>
            </span>
            <span className="p-item__end">
              {!done && left <= 14 && <Badge tone={left < 0 ? 'neg' : 'warn'}>{left < 0 ? 'Depășită' : left === 0 ? 'Azi' : left === 1 ? 'Mâine' : `în ${left} zile`}</Badge>}
              <span className="p-small p-muted p-nowrap p-hide-sm">{formatDay(item.day)}</span>
              <Button size="sm" onClick={() => onOpen(item.rental.id)}>{done ? 'Vezi' : 'Proces-verbal'}</Button>
            </span>
          </li>
        )
      })}
    </ul>
  )
}
