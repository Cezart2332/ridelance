import { LuCalendarCheck } from 'react-icons/lu'

import { Badge, Button, Empty, Money, cx } from '../pfa-ui'
import { formatDay, type Due } from './data/fleet'

const days = (count: number) => (count === 1 ? 'o zi' : `${count} zile`)

export function DueBadge({ due }: { due: Due }) {
  if (due.state === 'late') return <Badge tone="neg">Restant {days(-due.inDays)}</Badge>
  if (due.state === 'today') return <Badge tone="warn">Azi</Badge>
  if (due.state === 'untracked') return <Badge>Fără plăți înregistrate</Badge>
  return <Badge tone={due.inDays <= 2 ? 'warn' : 'neutral'}>în {days(due.inDays)}</Badge>
}

/** Chiriile de încasat, cea mai veche prima. Butonul înregistrează plata direct din listă. */
export function DueList({ dues, onCollect, onOpen, compact }: { dues: Due[]; onCollect: (due: Due) => void; onOpen?: (due: Due) => void; compact?: boolean }) {
  if (dues.length === 0) return <Empty icon={LuCalendarCheck} title="Nicio scadență" />
  return (
    <ul className="p-list">
      {dues.map((due) => {
        const [day, month] = formatDay(due.day, false).replace('.', '').split(' ')
        return (
          <li key={due.rental.id} className={cx(!compact && 'p-item--wrap')}>
            <span className={cx('p-datechip', due.state === 'late' && 'p-datechip--late')} aria-hidden>
              <b>{day}</b>
              {month}
            </span>
            <span className="p-item__main">
              {onOpen ? (
                <button type="button" className="p-openrow__btn p-ellipsis" onClick={() => onOpen(due)}>{due.rental.tenant.name}</button>
              ) : (
                <span className="p-item__title p-ellipsis" style={{ display: 'block' }}>{due.rental.tenant.name}</span>
              )}
              <span className="p-row" style={{ gap: 8, marginTop: 2 }}>
                <span className={cx('p-item__sub p-ellipsis', compact && 'p-hide-sm')} style={{ marginTop: 0 }}>{due.rental.carLabel}</span>
                <DueBadge due={due} />
              </span>
            </span>
            <span className="p-item__end">
              <Money value={due.amount} decimals={0} />
              <Button size="sm" variant={due.state === 'late' ? 'primary' : 'secondary'} onClick={() => onCollect(due)}>Încasează</Button>
            </span>
          </li>
        )
      })}
    </ul>
  )
}
