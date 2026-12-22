import { useEffect, useMemo, useState } from 'react'
import { Bar as RBar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { LuCalendarRange, LuCar, LuPlug, LuSlidersHorizontal, LuTrendingUp, LuX } from 'react-icons/lu'

import { formatPeriodLabel } from '../home/format'
import { comparisonLabelFor } from '../home/selectors'
import { useDashboardFilters, type DashboardFilters, type PeriodPreset } from '../home/useDashboardFilters'
import { useDashboardSummary } from '../home/useDashboardData'
import { isBoltStale, isUberStale } from '../home/sourceFreshness'
import type { DashboardPayment, DashboardPlatform, PfaDashboardSummary, PlatformSplitRow, RidesPage, TaxReserve } from '../../../services/pfaDashboard.service'
import { usePfaFiscalProfile } from '../../../shared/fiscal-profile'
import { PFA_PATHS } from '../../../config/pfaNavigation'
import { TaxEstimateCard } from '../fiscal/TaxEstimateCard'
import { RidesCard } from '../home/RidesCard'
import {
  Bar,
  Button,
  CHART,
  Card,
  ChartTip,
  DateInput,
  Delta,
  Dialog,
  Money,
  Note,
  Page,
  PageHeader,
  Platform,
  Segmented,
  Skeleton,
  Stat,
  Stats,
  axisNumber,
  axisProps,
  formatNumber,
  gridProps,
} from '../pfa-ui'

const BANNER_DISMISSED_KEY = 'ridelance:fiscal-profile-banner-dismissed'

function bannerDismissed(): boolean {
  try {
    return sessionStorage.getItem(BANNER_DISMISSED_KEY) === '1'
  } catch {
    return false
  }
}

interface HomeDashboardViewProps {
  onNavigate?: (sectionId: string) => void
}

/** Acasă: cum merge activitatea, în ordinea întrebărilor: cât am câștigat, cât e al meu, cât dau la stat, ce am făcut. */
export function HomeDashboardView({ onNavigate }: HomeDashboardViewProps) {
  const { filters, setPeriod, setCustomRange, setPlatform, setPayment, reset } = useDashboardFilters()
  const query = useMemo(
    () => ({ from: filters.from, to: filters.to, platform: filters.platform, payment: filters.payment }),
    [filters.from, filters.to, filters.platform, filters.payment],
  )
  const { data, isLoading, isFetching, error, reload } = useDashboardSummary(query)

  return (
    <HomeDashboardContent
      data={data}
      isLoading={isLoading}
      isFetching={isFetching}
      error={error}
      onRetry={reload}
      filters={filters}
      onPeriodChange={setPeriod}
      onCustomRangeChange={setCustomRange}
      onPlatformChange={setPlatform}
      onPaymentChange={setPayment}
      onReset={reset}
      onNavigate={onNavigate}
    />
  )
}

export interface HomeDashboardContentProps {
  data: PfaDashboardSummary | null
  isLoading: boolean
  isFetching: boolean
  error: string | null
  onRetry: () => void
  filters: DashboardFilters
  onPeriodChange: (period: PeriodPreset) => void
  onCustomRangeChange: (from: string, to: string) => void
  onPlatformChange: (platform: DashboardPlatform) => void
  onPaymentChange: (payment: DashboardPayment) => void
  onReset: () => void
  onNavigate?: (sectionId: string) => void
  /** Demo-ul public: cursele vin din fixture, nu din API. */
  ridesOverride?: RidesPage
}

const PERIODS: ReadonlyArray<{ value: PeriodPreset; label: string }> = [
  { value: 'week', label: 'Săptămâna' },
  { value: 'month', label: 'Luna' },
  { value: 'prevMonth', label: 'Luna trecută' },
  { value: 'year', label: 'Anul' },
  { value: 'custom', label: 'Interval' },
]

export function HomeDashboardContent({
  data,
  isLoading,
  isFetching,
  error,
  onRetry,
  filters,
  onPeriodChange,
  onCustomRangeChange,
  onPlatformChange,
  onPaymentChange,
  onReset,
  onNavigate,
  ridesOverride,
}: HomeDashboardContentProps) {
  const periodLabel = formatPeriodLabel(filters.from, filters.to)
  const comparison = comparisonLabelFor(filters.period)
  const sources = data?.sources

  const fiscal = usePfaFiscalProfile()
  const promptIfFirstVisit = fiscal?.promptIfFirstVisit
  useEffect(() => {
    promptIfFirstVisit?.()
  }, [promptIfFirstVisit])

  const [hideBanner, setHideBanner] = useState(bannerDismissed)
  const dismissBanner = () => {
    setHideBanner(true)
    try {
      sessionStorage.setItem(BANNER_DISMISSED_KEY, '1')
    } catch {
      // fără stocare, bannerul revine la următoarea vizită
    }
  }

  const estimatesLocked = data?.taxProfile?.estimatesLocked === true || (!!data && !data.taxProfile && data.taxReserve === null)
  const engineEstimates = !!data?.taxProfile && !estimatesLocked
  const showBanner = !!fiscal && fiscal.status !== null && fiscal.status !== 'COMPLETED' && !hideBanner

  // Ce lipsește din date: o singură linie, nu trei pastile.
  const noSources = !!sources && !sources.bolt.configured && !sources.uber.connected
  const boltMissing = !!sources && !sources.bolt.configured && sources.bolt.used !== false && !sources.bolt.onboardingPending
  const uberMissing = !!sources && !sources.uber.connected && sources.uber.used !== false && !sources.uber.onboardingPending
  const pending = [sources?.uber.onboardingPending ? 'Uber Fleet' : null, sources?.bolt.onboardingPending ? 'Bolt Fleet' : null].filter(Boolean).join(' și ')

  const loading = isLoading || !data

  return (
    <Page>
      <PageHeader
        title="Activitate"
        lede={periodLabel}
        actions={sources && <SourcesState sources={sources} onOpen={() => onNavigate?.('bolt_integration')} />}
      />

      <FilterRow
        filters={filters}
        onPeriodChange={onPeriodChange}
        onCustomRangeChange={onCustomRangeChange}
        onPlatformChange={onPlatformChange}
        onPaymentChange={onPaymentChange}
        onReset={onReset}
      />

      {showBanner && (
        <Note
          title="Profilul fiscal nu e completat"
          actions={
            <>
              <Button size="sm" variant="primary" onClick={fiscal?.openForm}>Completează</Button>
              <Button size="sm" variant="ghost" onClick={dismissBanner} aria-label="Ascunde">
                <LuX aria-hidden />
              </Button>
            </>
          }
        />
      )}
      {pending && <Note tone="neutral">{pending}: cont în curs de activare.</Note>}
      {!noSources && boltMissing !== uberMissing && (
        <Note tone="neutral" icon={LuPlug} actions={<Button size="sm" to={PFA_PATHS.connections}>Conectează</Button>}>
          {uberMissing ? 'Uber nu e conectat: cifrele includ doar Bolt.' : 'Bolt nu e conectat: cifrele includ doar Uber.'}
        </Note>
      )}
      {noSources && (
        <Note icon={LuPlug} title="Conectează Bolt sau Uber" actions={<Button size="sm" variant="primary" to={PFA_PATHS.connections}>Conexiuni</Button>} />
      )}

      {error && !data ? (
        <Note tone="neg" title="Nu am putut încărca dashboardul" actions={<Button size="sm" onClick={onRetry}>Reîncearcă</Button>}>
          {error}
        </Note>
      ) : (
        <div className="p-stack" style={{ opacity: isFetching && data ? 0.6 : 1, transition: 'opacity 150ms ease' }}>
          {loading ? (
            <Skeleton h={92} r={14} />
          ) : (
            <Stats cols={5}>
              <Stat
                label="Comision platforme"
                value={<Money value={data.kpis.platformFees.value} decimals={0} unit={null} />}
                unit="lei"
                foot={<Delta value={data.kpis.platformFees.value} previous={data.kpis.platformFees.previous} invert />}
              />
              <Stat
                label="Ore online"
                value={formatNumber(data.kpis.onlineHours.value, 1)}
                unit="h"
                foot={<Delta value={data.kpis.onlineHours.value} previous={data.kpis.onlineHours.previous} />}
              />
              <Stat
                label="Km în cursă"
                value={formatNumber(data.kpis.rideKm.value, 0)}
                unit="km"
                foot={<Delta value={data.kpis.rideKm.value} previous={data.kpis.rideKm.previous} />}
              />
              <Stat
                label="Net pe oră"
                value={formatNumber(data.kpis.netPerHour.value, 1)}
                unit="lei"
                foot={<Delta value={data.kpis.netPerHour.value} previous={data.kpis.netPerHour.previous} />}
              />
              <Stat
                label="Net pe km"
                value={formatNumber(data.kpis.netPerKm.value, 2)}
                unit="lei"
                foot={<Delta value={data.kpis.netPerKm.value} previous={data.kpis.netPerKm.previous} />}
              />
            </Stats>
          )}

          <div className="p-grid p-grid--main">
            {loading ? <Skeleton h={340} r={14} /> : <EarningsCard data={data} comparison={comparison} animate={!isFetching} />}
            {loading ? (
              <Skeleton h={340} r={14} />
            ) : estimatesLocked ? (
              <div data-testid="fiscal-profile-invite">
                <Card title="Activează estimările de taxe" meta="Alege situația ta fiscală o singură dată pe an.">
                  <Button variant="primary" onClick={fiscal?.openForm}>Alege situația</Button>
                </Card>
              </div>
            ) : engineEstimates || !data.taxReserve ? (
              <TaxEstimateCard onEditProfile={fiscal?.openForm} onContactAccountant={onNavigate ? () => onNavigate('support') : undefined} />
            ) : (
              <ReserveCard reserve={data.taxReserve} />
            )}
          </div>

          {loading ? <Skeleton h={180} r={14} /> : <PlatformCard rows={data.platformSplit} />}

          <RidesCard filters={filters} uberConnected={sources?.uber.connected ?? false} override={ridesOverride} />

          {data?.uberIsMonthlyAggregate && (
            <p className="p-xs p-subtle">Uber dă doar totaluri lunare; în grafic sunt împărțite pe zile. Totalurile sunt exacte.</p>
          )}
        </div>
      )}
    </Page>
  )
}

/* ── Filtre ──────────────────────────────────────────────────────────────── */

export function FilterRow({
  filters,
  onPeriodChange,
  onCustomRangeChange,
  onPlatformChange,
  onPaymentChange,
  onReset,
}: Pick<HomeDashboardContentProps, 'filters' | 'onPeriodChange' | 'onCustomRangeChange' | 'onPlatformChange' | 'onPaymentChange' | 'onReset'>) {
  const [sheet, setSheet] = useState(false)
  const active = (filters.platform !== 'all' ? 1 : 0) + (filters.payment !== 'all' ? 1 : 0)

  const platform = (
    <Segmented
      label="Platformă"
      value={filters.platform}
      onChange={onPlatformChange}
      options={[
        { value: 'all', label: 'Toate' },
        { value: 'bolt', label: <Platform name="bolt" /> },
        { value: 'uber', label: <Platform name="uber" /> },
      ]}
    />
  )
  const payment = (
    <Segmented
      label="Tip plată"
      value={filters.payment}
      onChange={onPaymentChange}
      options={[
        { value: 'all', label: 'Card și cash' },
        { value: 'card', label: 'Card' },
        { value: 'cash', label: 'Cash' },
      ]}
    />
  )
  const range = filters.period === 'custom' && (
    <div className="p-row" style={{ gap: 6 }}>
      <DateInput aria-label="De la" value={filters.from} max={filters.to} onChange={(value) => value && onCustomRangeChange(value, filters.to)} style={{ height: 34, width: 150 }} />
      <span className="p-subtle">–</span>
      <DateInput aria-label="Până la" value={filters.to} min={filters.from} onChange={(value) => value && onCustomRangeChange(filters.from, value)} style={{ height: 34, width: 150 }} />
    </div>
  )

  return (
    <div className="p-row p-row--wrap" style={{ gap: 10 }}>
      <Segmented label="Perioadă" value={filters.period} onChange={onPeriodChange} options={PERIODS} />
      {range}
      <div className="p-desktop-only p-row" style={{ gap: 10 }}>
        {platform}
        {payment}
      </div>
      <div className="p-mobile-only">
        <Button icon={LuSlidersHorizontal} onClick={() => setSheet(true)}>
          Filtre{active ? ` · ${active}` : ''}
        </Button>
      </div>
      {!filters.isDefault && (
        <Button variant="ghost" size="sm" onClick={onReset}>
          Resetează
        </Button>
      )}
      <Dialog open={sheet} onClose={() => setSheet(false)} title="Filtre" footer={<Button variant="primary" block onClick={() => setSheet(false)}>Gata</Button>}>
        <div className="p-field">
          <span className="p-field__label">Platformă</span>
          {platform}
        </div>
        <div className="p-field">
          <span className="p-field__label">Tip plată</span>
          {payment}
        </div>
      </Dialog>
    </div>
  )
}

function SourcesState({ sources, onOpen }: { sources: PfaDashboardSummary['sources']; onOpen: () => void }) {
  const boltStale = isBoltStale(sources)
  const uberStale = isUberStale(sources)
  const stale = boltStale || uberStale
  const last = sources.bolt.lastSyncAt ?? sources.uber.lastReportAt
  const lastLabel = last ? new Date(last).toLocaleDateString('ro-RO', { day: '2-digit', month: 'short' }) : null
  const label = boltStale ? 'Bolt nesincronizat' : uberStale ? 'Raport Uber vechi' : lastLabel ? `Sincronizat ${lastLabel}` : 'Sincronizat'
  const detail = [
    sources.bolt.configured ? (sources.bolt.lastSyncAt ? `Bolt: ${new Date(sources.bolt.lastSyncAt).toLocaleString('ro-RO')}` : 'Bolt: nesincronizat') : 'Bolt: neconectat',
    sources.uber.connected ? (sources.uber.lastReportAt ? `Uber: raport din ${new Date(sources.uber.lastReportAt).toLocaleDateString('ro-RO')}` : 'Uber: niciun raport') : 'Uber: neconectat',
  ].join(' · ')
  return (
    <button type="button" className="p-badge" onClick={onOpen} title={detail} aria-label={`${label}. ${detail}`} style={{ cursor: 'pointer', height: 28, padding: '0 10px' }}>
      <span className="p-dot" style={{ color: stale ? 'var(--warn)' : 'var(--pos)' }} />
      {label}
    </button>
  )
}

/* ── Încasări ────────────────────────────────────────────────────────────── */

function EarningsCard({ data, comparison, animate }: { data: PfaDashboardSummary; comparison: string; animate: boolean }) {
  const [split, setSplit] = useState<'total' | 'platform'>('total')
  const points = data.series.netEarnings
  const net = data.kpis.netEarnings
  const rides = data.platformSplit.reduce((sum, row) => sum + row.rides, 0)
  const granularity = data.period.granularity
  // Pe axă săptămâna e doar intervalul („1–6”); luna întreagă apare în tooltip.
  const tick = (label: string) => (granularity === 'week' ? label.replace(/\s+\p{L}+\.?$/u, '') : label)
  const tipTitle = (point: (typeof points)[number]) => (granularity === 'month' ? `${point.label} ${point.bucket.slice(0, 4)}` : point.label)

  return (
    <Card
      className="p-card--fill"
      title="Încasări nete"
      icon={LuTrendingUp}
      aside={
        <Segmented
          label="Grafic"
          value={split}
          onChange={setSplit}
          options={[
            { value: 'total', label: 'Total' },
            { value: 'platform', label: 'Pe platforme' },
          ]}
        />
      }
    >
      <div className="p-row p-row--wrap" style={{ alignItems: 'baseline', gap: '4px 14px' }}>
        <span className="p-figure p-figure--xl">
          <Money value={net.value} />
        </span>
        <span className="p-row" style={{ gap: 6 }}>
          <Delta value={net.value} previous={net.previous} />
          {net.previous != null && <span className="p-xs p-subtle">{comparison}</span>}
        </span>
      </div>
      <div className="p-small p-muted" style={{ marginTop: 4 }}>
        după comisioane · {formatNumber(rides, 0)} curse
      </div>
      <div className="p-fillchart" role="img" aria-label={`Încasări nete pe perioadă, total ${formatNumber(net.value)} lei`}>
        <div>
          {points.length === 0 ? (
            <div className="p-center p-muted p-small" style={{ height: '100%' }}>Nicio cursă în perioada aleasă.</div>
          ) : (
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={points} margin={{ top: 4, right: 4, bottom: 0, left: 0 }} barCategoryGap="32%">
                <CartesianGrid {...gridProps} />
                <XAxis dataKey="label" {...axisProps} tickFormatter={tick} />
                <YAxis {...axisProps} width={48} tickCount={4} tickFormatter={axisNumber} />
                <Tooltip
                  cursor={{ fill: CHART.grid, opacity: 0.6 }}
                  content={({ active, payload }) => {
                    const point = payload?.[0]?.payload as (typeof points)[number] | undefined
                    if (!point) return null
                    return (
                      <ChartTip
                        active={active}
                        title={tipTitle(point)}
                        rows={[
                          { label: 'Bolt', value: point.bolt, color: CHART.bolt },
                          { label: 'Uber', value: point.uber, color: CHART.uber },
                          { label: 'Total', value: point.total },
                        ]}
                        footer={point.rides ? `${point.rides} curse` : undefined}
                      />
                    )
                  }}
                />
                {split === 'platform' ? (
                  <>
                    <RBar dataKey="bolt" stackId="p" fill={CHART.bolt} maxBarSize={40} isAnimationActive={animate} />
                    <RBar dataKey="uber" stackId="p" fill={CHART.uber} maxBarSize={40} radius={[5, 5, 0, 0]} isAnimationActive={animate} />
                  </>
                ) : (
                  <RBar dataKey="total" fill={CHART.accent} maxBarSize={40} radius={[5, 5, 0, 0]} isAnimationActive={animate} />
                )}
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </Card>
  )
}

/* ── Profit real ─────────────────────────────────────────────────────────── */

/* ── Platforme ───────────────────────────────────────────────────────────── */

export function PlatformCard({ rows }: { rows: PlatformSplitRow[] }) {
  const total = rows.reduce((sum, row) => sum + row.net, 0)
  const cash = rows.reduce((sum, row) => sum + row.cash, 0)
  const card = rows.reduce((sum, row) => sum + row.card, 0)
  return (
    <Card title="Pe platforme" icon={LuCar} bare>
      {rows.length === 0 ? (
        <p className="p-muted p-small" style={{ padding: '0 16px 16px' }}>Nicio încasare în perioadă.</p>
      ) : (
        <>
          <div style={{ padding: '0 16px 14px' }}>
            <Bar size="lg" parts={rows.map((row) => ({ value: row.net, color: row.platform === 'bolt' ? CHART.bolt : CHART.uber, label: row.platform }))} />
          </div>
          <div className="p-table-wrap">
            <table className="p-table p-table--compact">
              <thead>
                <tr>
                  <th>Platformă</th>
                  <th className="p-r">Curse</th>
                  <th className="p-r">Comision</th>
                  <th className="p-r">Net</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.platform}>
                    <td>
                      <Platform name={row.platform} />
                      <span className="p-xs p-subtle" style={{ marginLeft: 8 }}>
                        {total > 0 ? `${formatNumber((row.net / total) * 100, 0)}%` : ''}
                      </span>
                    </td>
                    <td className="p-r p-num">{formatNumber(row.rides, 0)}</td>
                    <td className="p-r p-muted"><Money value={row.fees} /></td>
                    <td className="p-r"><Money value={row.net} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="p-card__foot p-small">
            <span className="p-muted">Card</span>
            <Money value={card} />
            <span className="p-spacer" />
            <span className="p-muted">Cash</span>
            <Money value={cash} />
          </div>
        </>
      )}
    </Card>
  )
}

/* ── Rezerva veche (fără motorul fiscal) ─────────────────────────────────── */

const MONTHLY_RESERVE_KEYS = new Set(['vatIntracom', 'boltNonResident'])

function ReserveCard({ reserve }: { reserve: TaxReserve }) {
  return (
    <Card title="Cât să pui deoparte" icon={LuCalendarRange}>
      <div className="p-figure p-figure--lg">
        <Money value={reserve.total} />
      </div>
      {[
        { title: 'Anuale', rows: reserve.components.filter((c) => !MONTHLY_RESERVE_KEYS.has(c.key)) },
        { title: 'Lunare', rows: reserve.components.filter((c) => MONTHLY_RESERVE_KEYS.has(c.key)) },
      ].map(({ title, rows }) => (
        <div key={title} style={{ marginTop: 12 }}>
          <div className="p-small p-strong">{title}</div>
          <div className="p-lines">
            {rows.map((component) => (
              <div key={component.key}>
                <span className="p-muted">{component.label}</span>
                <Money value={component.amount} />
              </div>
            ))}
          </div>
        </div>
      ))}
    </Card>
  )
}
