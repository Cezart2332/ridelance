import { useEffect, useState } from 'react'

import { srlCarPath } from '../../../../config/srlNavigation'
import { rentalsService, type Rental, type RentalOverview, type RentalStatus } from '../../../../services/rentals.service'
import { Button, Note, Skeleton, Tabs } from '../../pfa-ui'
import { Amount, PageHeader, Panel, StatCard, StatGrid, StatusChip } from '../../ui'
import type { StatusTone } from '../../ui'

/**
 * Închirierile flotei, ca istoric.
 *
 * Pagina a fost și locul din care se deschideau contracte și se generau documente. Nu mai e:
 * o închiriere se face pe o mașină, iar mașina are propriul ecran — a alege din nou mașina
 * dintr-un select, după ce tocmai o aveai în față, era un drum în plus fără niciun câștig.
 *
 * Ce a rămas e întrebarea la nivel de flotă: cine a avut ce, când și pe ce bani. De aceea aici nu
 * se mai poate schimba nimic; fiecare rând duce în mașina lui, unde se și operează.
 */

const STATUS_PRESENTATION: Record<RentalStatus, { label: string; tone: StatusTone }> = {
  // `draft` și `cancelled` vin din decizii, restul din calendar. Amândouă sunt neutre: nici una
  // nu cere ceva de la proprietar acum.
  draft: { label: 'Pregătită', tone: 'neutral' },
  upcoming: { label: 'Viitoare', tone: 'neutral' },
  active: { label: 'Activă', tone: 'active' },
  ending_soon: { label: 'Se apropie predarea', tone: 'warning' },
  completed: { label: 'Încheiată', tone: 'neutral' },
  cancelled: { label: 'Anulată', tone: 'neutral' },
}

const TABS = [
  { id: 'open', label: 'Active' },
  { id: 'upcoming', label: 'Viitoare' },
  { id: 'completed', label: 'Încheiate' },
  // „Toate" nu e un filtru, e o plasă de siguranță: fără el, o închiriere pregătită sau anulată
  // n-ar fi apărut în niciun tab, deci n-ar fi existat pentru cel care o caută.
  { id: 'all', label: 'Toate' },
] as const

type TabId = (typeof TABS)[number]['id']

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('ro-RO', { day: '2-digit', month: 'short', year: 'numeric' })
}

function matchesTab(rental: Rental, tab: TabId): boolean {
  if (tab === 'all') return true
  if (tab === 'upcoming') return rental.status === 'upcoming'
  if (tab === 'completed') return rental.status === 'completed'
  return rental.status === 'active' || rental.status === 'ending_soon'
}

export function SrlRentalsPage() {
  const [overview, setOverview] = useState<RentalOverview | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tab, setTab] = useState<TabId>('open')

  useEffect(() => {
    let cancelled = false

    rentalsService
      .getOverview()
      .then((data) => {
        if (!cancelled) setOverview(data)
      })
      .catch(() => {
        if (!cancelled) setError('Nu am putut încărca închirierile.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  if (loading) {
    return (
      <div className="p-stack p-srlpage" style={{ gap: 20 }}>
        <Skeleton h={72} />
        <StatGrid columns={4}>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} h={110} />
          ))}
        </StatGrid>
        <Skeleton h={280} />
      </div>
    )
  }

  if (error && !overview) {
    return (
      <div className="p-srlpage">
        <Note tone="neg">{error}</Note>
      </div>
    )
  }

  const summary = overview?.summary
  const allRentals = overview?.rentals ?? []
  const visible = allRentals.filter((r) => matchesTab(r, tab))
  // Cifra de pe fiecare tab: cel care tocmai a creat o închiriere și n-o vede în „Active" trebuie
  // să citească de pe ecran unde a ajuns, nu să le deschidă pe rând.
  const counts = Object.fromEntries(
    TABS.map((t) => [t.id, allRentals.filter((r) => matchesTab(r, t.id)).length]),
  ) as Record<TabId, number>

  return (
    <div className="p-stack p-srlpage" style={{ gap: 20 }}>
      <PageHeader title="Închirieri" />

      {summary && (
        <div className="p-srl-stats4">
          <StatCard label="Închirieri active" value={String(summary.activeCount)} variant="accent" />
          <Panel dense>
            <div className="p-xs p-muted" style={{ fontWeight: 700 }}>
              Valoare contractuală
            </div>
            <div style={{ marginTop: 6 }}>
              <Amount value={summary.monthlyContractValueBani / 100} unit="lei" size="card" decimals={0} />
            </div>
            <div className="p-xs p-subtle" style={{ marginTop: 5 }}>
              pe lună
            </div>
          </Panel>
          <StatCard label="Predări apropiate" value={String(summary.upcomingHandoverCount)} helper="în următoarele 7 zile" />
          <StatCard label="Mașini libere" value={String(summary.availableCars)} />
        </div>
      )}

      <Panel
        title="Toate închirierile"
        action={
          <Tabs
            value={tab}
            onChange={(value) => setTab(value as TabId)}
            items={TABS.map((t) => ({ value: t.id, label: t.label, count: counts[t.id] > 0 ? counts[t.id] : undefined }))}
            label="Filtru închirieri"
          />
        }
      >
        {visible.length === 0 ? (
          <p className="p-muted" style={{ margin: 0, padding: '16px 0' }}>
            {allRentals.length > 0 ? 'Nicio închiriere aici.' : 'Nicio închiriere încă. Prima se deschide din pagina unei mașini.'}
          </p>
        ) : (
          <div className="p-table-wrap">
            <table className="p-table" style={{ minWidth: 800 }}>
              <thead>
                <tr>
                  {['Mașină', 'Chiriaș', 'Perioadă', 'Chirie', 'Garanție', 'Status', ''].map((h, i) => (
                    <th key={h || i}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((rental) => (
                  <tr key={rental.id} style={{ verticalAlign: 'top' }}>
                    <td style={{ fontWeight: 750 }}>{rental.carLabel}</td>
                    <td>
                      <div style={{ fontWeight: 700 }}>{rental.tenant.name}</div>
                      {rental.tenant.phone && <div className="p-xs p-muted">{rental.tenant.phone}</div>}
                      <div className="p-xs p-subtle" style={{ fontWeight: 700 }}>
                        {rental.publicCode}
                      </div>
                    </td>
                    <td className="p-small">
                      {formatDate(rental.startAtUtc)} – {formatDate(rental.endAtUtc)}
                      {rental.closedAtUtc && <div className="p-xs p-muted">predată {formatDate(rental.closedAtUtc)}</div>}
                    </td>
                    <td>
                      <Amount value={rental.weeklyRentBani / 100} unit="lei/săpt." size="row" decimals={0} />
                    </td>
                    <td>
                      <Amount value={rental.depositBani / 100} unit="lei" size="row" decimals={0} />
                    </td>
                    <td>
                      <StatusChip label={STATUS_PRESENTATION[rental.status].label} tone={STATUS_PRESENTATION[rental.status].tone} size="sm" outlined />
                    </td>
                    {/* Singurul lucru care pleacă de aici e drumul spre mașină: documentele,
                        încheierea și predarea se fac acolo. */}
                    <td style={{ textAlign: 'right' }}>
                      <Button to={srlCarPath(rental.carId)} size="sm" variant="ghost">
                        Vezi mașina
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  )
}
