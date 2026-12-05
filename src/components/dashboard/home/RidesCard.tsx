import { useEffect, useMemo, useState } from 'react'
import { LuArrowDown, LuArrowUp, LuChevronLeft, LuChevronRight, LuMapPin } from 'react-icons/lu'

import type { RideRow, RidesPage } from '../../../services/pfaDashboard.service'
import type { DashboardFilters } from './useDashboardFilters'
import { useRidesHistory } from './useDashboardData'
import { Badge, Button, Card, Empty, IconButton, Money, Note, Platform, Search, Select, Skeleton, cx, formatNumber } from '../pfa-ui'

type SortField = 'date' | 'distance' | 'duration' | 'net'
const PAGE_SIZES = [8, 20, 50] as const

const dateTime = (iso: string) => {
  const d = new Date(iso)
  return {
    day: d.toLocaleDateString('ro-RO', { day: '2-digit', month: 'short' }),
    time: d.toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' }),
  }
}

/** Ultimele curse, cu căutare pe adresă, sortare și pagini. */
export function RidesCard({ filters, uberConnected, override }: { filters: DashboardFilters; uberConnected: boolean; override?: RidesPage }) {
  const [pageState, setPageState] = useState({ key: '', page: 1 })
  const [pageSize, setPageSize] = useState<number>(PAGE_SIZES[0])
  const [sortField, setSortField] = useState<SortField>('date')
  const [desc, setDesc] = useState(true)
  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')

  useEffect(() => {
    const timer = window.setTimeout(() => setQ(search.trim()), 300)
    return () => window.clearTimeout(timer)
  }, [search])

  const resetKey = `${filters.from}|${filters.to}|${filters.platform}|${filters.payment}|${q}|${pageSize}`
  const page = pageState.key === resetKey ? pageState.page : 1
  const setPage = (next: number) => setPageState({ key: resetKey, page: next })

  const query = useMemo(
    () => ({ from: filters.from, to: filters.to, platform: filters.platform, payment: filters.payment, page, pageSize, sort: `${desc ? '-' : ''}${sortField}`, q }),
    [filters, page, pageSize, sortField, desc, q],
  )
  const fetched = useRidesHistory(query, !override)
  const { isLoading, isFetching, error, reload } = override ? { isLoading: false, isFetching: false, error: null, reload: () => {} } : fetched
  const data = override ?? fetched.data
  const items = data?.items ?? []
  const total = data?.total ?? 0
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1
  const last = Math.min(page * pageSize, total)

  const sortBy = (field: SortField) => {
    if (field === sortField) setDesc((d) => !d)
    else {
      setSortField(field)
      setDesc(true)
    }
  }
  const sortIcon = (field: SortField) => (sortField === field ? desc ? <LuArrowDown aria-hidden style={{ width: 12, height: 12, verticalAlign: -1 }} /> : <LuArrowUp aria-hidden style={{ width: 12, height: 12, verticalAlign: -1 }} /> : null)
  const th = (field: SortField, label: string, right?: boolean) => (
    <th className={cx('p-sort', right && 'p-r')} onClick={() => sortBy(field)} aria-sort={sortField === field ? (desc ? 'descending' : 'ascending') : 'none'}>
      {label} {sortIcon(field)}
    </th>
  )

  return (
    <Card
      flush
      title="Curse"
      meta={total ? `${formatNumber(total, 0)} în perioadă` : undefined}
      aside={<Search value={search} onChange={setSearch} placeholder="Caută adresă" style={{ width: 'min(240px, 44vw)' }} />}
      bare
    >
      {uberConnected && data && !data.uberRidesAvailable && (
        <div style={{ padding: '12px 16px 0' }}>
          <Note tone="neutral">Uber dă doar totaluri lunare; cursele de aici sunt din Bolt.</Note>
        </div>
      )}
      {error && !data ? (
        <div style={{ padding: 16 }}>
          <Note tone="neg" actions={<Button size="sm" onClick={reload}>Reîncearcă</Button>}>{error}</Note>
        </div>
      ) : isLoading ? (
        <div className="p-stack p-stack--sm" style={{ padding: 16 }}>
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} h={36} />
          ))}
        </div>
      ) : items.length === 0 ? (
        <Empty icon={LuMapPin} title={q ? 'Nicio cursă găsită' : 'Nicio cursă în perioadă'} />
      ) : (
        <div style={{ opacity: isFetching ? 0.55 : 1, transition: 'opacity 150ms ease' }}>
          <div className="p-table-wrap p-desktop-only">
            <table className="p-table">
              <thead>
                <tr>
                  {th('date', 'Când')}
                  <th>Platformă</th>
                  <th>Traseu</th>
                  {th('distance', 'Distanță', true)}
                  {th('duration', 'Durată', true)}
                  <th>Plată</th>
                  {th('net', 'Net', true)}
                </tr>
              </thead>
              <tbody>
                {items.map((ride) => (
                  <RideTableRow key={ride.id} ride={ride} />
                ))}
              </tbody>
            </table>
          </div>
          <ul className="p-list p-mobile-only">
            {items.map((ride) => (
              <RideListItem key={ride.id} ride={ride} />
            ))}
          </ul>
        </div>
      )}
      {total > 0 && (
        <div className="p-card__foot p-small">
          <span className="p-muted p-num" aria-live="polite">
            {first}–{last} din {formatNumber(total, 0)}
          </span>
          <span className="p-spacer" />
          <Select value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))} aria-label="Curse pe pagină" style={{ width: 'auto', height: 28, fontSize: 12.5 }}>
            {PAGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {size} / pagină
              </option>
            ))}
          </Select>
          <IconButton size="sm" icon={LuChevronLeft} label="Pagina anterioară" disabled={page === 1 || isFetching} onClick={() => setPage(Math.max(1, page - 1))} />
          <IconButton size="sm" icon={LuChevronRight} label="Pagina următoare" disabled={page * pageSize >= total || isFetching} onClick={() => setPage(page + 1)} />
        </div>
      )}
    </Card>
  )
}

function Route({ ride }: { ride: RideRow }) {
  return (
    <span className="p-ellipsis" style={{ display: 'block', maxWidth: 360 }}>
      {ride.pickup ?? '—'} <span className="p-subtle">→</span> {ride.dropoff ?? '—'}
    </span>
  )
}

function RideTableRow({ ride }: { ride: RideRow }) {
  const { day, time } = dateTime(ride.startedAtUtc)
  return (
    <tr>
      <td className="p-nowrap">
        {day} <span className="p-subtle p-num">{time}</span>
      </td>
      <td>
        <Platform name={ride.platform} />
        {ride.category && <span className="p-xs p-subtle" style={{ marginLeft: 6 }}>{ride.category}</span>}
      </td>
      <td style={{ maxWidth: 380 }}>
        <Route ride={ride} />
      </td>
      <td className="p-r p-num p-muted">{ride.distanceKm != null ? `${formatNumber(ride.distanceKm, 1)} km` : '—'}</td>
      <td className="p-r p-num p-muted">{ride.durationMin != null ? `${Math.round(ride.durationMin)} min` : '—'}</td>
      <td>
        <Badge tone={ride.paymentType === 'cash' ? 'warn' : undefined}>{ride.paymentType === 'cash' ? 'Cash' : 'Card'}</Badge>
      </td>
      <td className="p-r">{ride.net != null ? <Money value={ride.net} /> : <span className="p-subtle" title="Uber dă câștigul doar pe lună">—</span>}</td>
    </tr>
  )
}

function RideListItem({ ride }: { ride: RideRow }) {
  const { day, time } = dateTime(ride.startedAtUtc)
  return (
    <li>
      <div className="p-item__main">
        <div className="p-row" style={{ gap: 8 }}>
          <Platform name={ride.platform} />
          <span className="p-xs p-subtle">
            {day}, {time} · {ride.paymentType === 'cash' ? 'Cash' : 'Card'}
          </span>
        </div>
        <div className="p-item__sub" style={{ color: 'var(--ink-2)', marginTop: 3 }}>
          <Route ride={ride} />
        </div>
      </div>
      <div className="p-item__end" style={{ flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}>
        {ride.net != null ? <Money value={ride.net} /> : <span className="p-subtle">—</span>}
        <span className="p-xs p-subtle p-num">{ride.distanceKm != null ? `${formatNumber(ride.distanceKm, 1)} km` : ''}</span>
      </div>
    </li>
  )
}
