import { useEffect, useState } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import { LuCar, LuCircleAlert, LuInfo, LuTriangleAlert } from 'react-icons/lu'
import type { IconType } from 'react-icons'

import { SRL_ROOT, SRL_PATHS } from '../../../../config/srlNavigation'
import {
  srlHomeService,
  type AttentionItem,
  type AttentionSeverity,
  type SrlHome,
} from '../../../../services/srlHome.service'
import { Button, Note, Skeleton } from '../../pfa-ui'
import { Amount, PageHeader, Panel, SplitBar, StatCard, StatGrid, StatusChip } from '../../ui'
import { ListingQuotaCard } from '../ListingQuotaCard'

/**
 * Acasă în dashboardul SRL.
 *
 * Răspunde la o singură întrebare: ce trebuie făcut azi. De aceea „Necesită atenție" e primul
 * bloc după cifre și fiecare rând din el duce undeva — o alertă fără destinație e o notificare,
 * nu o sarcină.
 *
 * Cifrele vin gata calculate de pe server. Compuse în frontend din trei liste separate, ar fi
 * ajuns să se contrazică cu paginile care le arată pe fiecare în parte.
 */

const SEVERITY: Record<AttentionSeverity, { tone: 'neg' | 'warn' | 'accent'; icon: IconType }> = {
  danger: { tone: 'neg', icon: LuCircleAlert },
  warning: { tone: 'warn', icon: LuTriangleAlert },
  info: { tone: 'accent', icon: LuInfo },
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('ro-RO', { day: '2-digit', month: 'short' })
}

export function SrlHomePage() {
  const [data, setData] = useState<SrlHome | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    srlHomeService
      .get()
      .then((home) => {
        if (!cancelled) setData(home)
      })
      .catch(() => {
        if (!cancelled) setError('Nu am putut încărca situația flotei.')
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
        <div className="p-srl-stats3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} h={110} />
          ))}
        </div>
        <Skeleton h={280} />
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="p-srlpage">
        <Note tone="neg">{error ?? 'Nu am putut încărca situația flotei.'}</Note>
      </div>
    )
  }

  const utilisation = data.fleetSize === 0 ? 0 : Math.round((data.rentedCount / data.fleetSize) * 100)

  return (
    <div className="p-stack p-srlpage" style={{ gap: 20 }}>
      <PageHeader
        title="Bun venit înapoi."
        actions={
          <div className="p-row" style={{ gap: 8 }}>
            <Button to={SRL_PATHS.companyPage} variant="secondary">
              Pagina publică
            </Button>
            {/* Închirierea se deschide de pe mașină, nu de aici: butonul duce în flotă, unde
                fiecare card are acțiunea pe el. */}
            <Button variant="primary" to={SRL_PATHS.cars} icon={LuCar}>
              Mașinile mele
            </Button>
          </div>
        }
      />

      {/* Șase cifre: trei pe rând pe desktop, ca fiecare să aibă loc de etichetă. */}
      <StatGrid columns={3}>
        <StatCard label="Mașini în flotă" value={String(data.fleetSize)} helper={`${data.publishedCount} publicate`} variant="accent" />
        <ListingQuotaCard quota={data.listingQuota} />
        <StatCard label="Închirieri active" value={String(data.activeRentals)} helper={`${data.availableCount} mașini libere`} />
        <Panel dense>
          <div className="p-xs p-muted" style={{ fontWeight: 700 }}>
            Valoare contractuală
          </div>
          <div style={{ marginTop: 6 }}>
            <Amount value={data.monthlyContractValueBani / 100} unit="lei" size="card" decimals={0} />
          </div>
          <div className="p-xs p-subtle" style={{ marginTop: 5 }}>
            pe lună
          </div>
        </Panel>
        <StatCard label="Documente expiră" value={String(data.documentsExpiringSoon)} helper="în 30 de zile" />
        <StatCard label="Mentenanță programată" value={String(data.scheduledMaintenance)} helper="în 14 zile" />
      </StatGrid>

      <div className="p-srlhome-split">
        <Panel title="Necesită atenție" fill>
          {data.attention.length === 0 ? (
            <p className="p-muted" style={{ margin: 0, padding: '12px 0' }}>
              Nimic urgent. Flota e în regulă.
            </p>
          ) : (
            <div className="p-stack" style={{ gap: 8 }}>
              {data.attention.map((item) => (
                <AttentionRow key={item.id} item={item} />
              ))}
            </div>
          )}
        </Panel>

        <Panel
          title="Utilizare flotă"
          subtitle={`${data.rentedCount} din ${data.fleetSize} mașini sunt închiriate`}
          action={<StatusChip label={`${utilisation}%`} tone="active" size="sm" />}
          fill
        >
          <SplitBar first={data.rentedCount} second={data.availableCount} />

          {/* `BreakdownRow` formatează valoarea în lei; aici sunt mașini, deci etichetele se scriu direct. */}
          <div className="p-row p-row--between" style={{ gap: 16, marginTop: 12 }}>
            <Legend color="var(--accent)" label="Închiriate" value={data.rentedCount} />
            <Legend color="var(--d-accent-soft)" label="Libere" value={data.availableCount} />
          </div>
        </Panel>
      </div>

      <Panel
        title="Închirieri active"
        action={
          <Button to={SRL_PATHS.rentals} size="sm" variant="ghost">
            Toate închirierile
          </Button>
        }
      >
        {data.activeRentalRows.length === 0 ? (
          <p className="p-muted" style={{ margin: 0, padding: '12px 0' }}>
            Nicio închiriere în desfășurare.
          </p>
        ) : (
          <div className="p-table-wrap">
            <table className="p-table" style={{ minWidth: 620 }}>
              <thead>
                <tr>
                  {['Mașină', 'Chiriaș', 'Perioadă', 'Chirie', 'Status'].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.activeRentalRows.map((row) => (
                  <tr key={row.id}>
                    <td style={{ fontWeight: 750 }}>{row.carLabel}</td>
                    <td>{row.tenantName}</td>
                    <td className="p-muted">
                      {formatDate(row.startAtUtc)} – {formatDate(row.endAtUtc)}
                    </td>
                    <td>
                      <Amount value={row.weeklyRentBani / 100} unit="lei/săpt." size="row" decimals={0} />
                    </td>
                    <td>
                      <StatusChip
                        label={row.status === 'ending_soon' ? 'Se apropie predarea' : 'Activă'}
                        tone={row.status === 'ending_soon' ? 'warning' : 'active'}
                        size="sm"
                        outlined
                      />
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

function Legend({ color, label, value }: { color: string; label: string; value: number }) {
  return (
    <div className="p-row p-small" style={{ gap: 7 }}>
      <span style={{ width: 8, height: 8, borderRadius: '50%', background: color, flexShrink: 0 }} />
      <span className="p-muted">{label}</span>
      <strong>{value}</strong>
    </div>
  )
}

function AttentionRow({ item }: { item: AttentionItem }) {
  const { tone, icon: Icon } = SEVERITY[item.severity]

  return (
    <RouterLink to={`${SRL_ROOT}/${item.target}`} className="p-attn">
      <span className={`p-attn__icon p-attn__icon--${tone}`}>
        <Icon aria-hidden />
      </span>
      <span style={{ minWidth: 0 }}>
        <span className="p-attn__title">{item.title}</span>
        <span className="p-attn__detail p-ellipsis">{item.detail}</span>
      </span>
    </RouterLink>
  )
}
