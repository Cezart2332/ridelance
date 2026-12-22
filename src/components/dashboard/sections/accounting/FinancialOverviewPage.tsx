import { useMemo, useState } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { LuChartColumn } from 'react-icons/lu'

import { formatPeriodLabel } from '../../home/format'
import { comparisonLabelFor, selectFinancialBreakdown } from '../../home/selectors'
import { useDashboardFilters } from '../../home/useDashboardFilters'
import { useDashboardSummary } from '../../home/useDashboardData'
import type { RealProfitPoint } from '../../../../services/pfaDashboard.service'
import { usePfaFiscalProfile } from '../../../../shared/fiscal-profile'
import { FilterRow } from '../HomeDashboardView'
import {
  Button,
  CHART,
  Card,
  ChartTip,
  Delta,
  Money,
  Note,
  Page,
  PageHeader,
  Segmented,
  Skeleton,
  Stat,
  Stats,
  axisNumber,
  axisProps,
  gridProps,
} from '../../pfa-ui'

type Series = 'netEarnings' | 'deductibleExpenses' | 'estimatedTaxes' | 'value'
const SERIES: Record<Series, { label: string; color: string }> = {
  netEarnings: { label: 'Încasări nete', color: CHART.accent },
  deductibleExpenses: { label: 'Cheltuieli', color: CHART.neg },
  estimatedTaxes: { label: 'Taxe', color: CHART.warn },
  value: { label: 'Profit real', color: CHART.pos },
}

/**
 * Situația financiară: banii perioadei de la încasări la profit, evoluția lor și tabelul pe
 * intervale. Acasă arată „cum merge”; aici e analiza, fără să repete cardurile de acolo.
 */
export function FinancialOverviewPage() {
  const { filters, setPeriod, setCustomRange, setPlatform, setPayment, reset } = useDashboardFilters()
  const query = useMemo(
    () => ({ from: filters.from, to: filters.to, platform: filters.platform, payment: filters.payment }),
    [filters.from, filters.to, filters.platform, filters.payment],
  )
  const { data, isLoading, isFetching, error, reload } = useDashboardSummary(query)
  const breakdown = data?.realProfit ? selectFinancialBreakdown(data.realProfit) : null
  const split = breakdown?.annualTaxes != null && breakdown.monthlyTaxes != null ? { annual: breakdown.annualTaxes, monthly: breakdown.monthlyTaxes } : null
  const fiscal = usePfaFiscalProfile()
  const [series, setSeries] = useState<'profit' | 'all'>('all')
  const points = data?.series.realProfit ?? []

  return (
    <Page>
      <PageHeader title="Situație financiară" lede={formatPeriodLabel(filters.from, filters.to)} />
      <FilterRow
        filters={filters}
        onPeriodChange={setPeriod}
        onCustomRangeChange={setCustomRange}
        onPlatformChange={setPlatform}
        onPaymentChange={setPayment}
        onReset={reset}
      />

      {error && !data ? (
        <Note tone="neg" actions={<Button size="sm" onClick={reload}>Reîncearcă</Button>}>{error}</Note>
      ) : isLoading || !data ? (
        <div className="p-stack">
          <Skeleton h={92} r={14} />
          <Skeleton h={340} r={14} />
        </div>
      ) : (
        <div className="p-stack" style={{ opacity: isFetching ? 0.6 : 1, transition: 'opacity 150ms ease' }}>
          <Stats cols={breakdown ? (split ? 6 : 5) : 2}>
            <Stat
              label="Încasări nete"
              value={<Money value={data.kpis.netEarnings.value} unit={null} />}
              unit="lei"
              foot={
                <>
                  <Delta value={data.kpis.netEarnings.value} previous={data.kpis.netEarnings.previous} />
                  <span>{comparisonLabelFor(filters.period)}</span>
                </>
              }
            />
            {breakdown ? (
              <>
                <Stat label="Cheltuieli deductibile" value={<Money value={breakdown.deductibleExpenses} unit={null} />} unit="lei" />
                {split ? (
                  <>
                    <Stat label="Taxe anuale" value={<Money value={split.annual} unit={null} />} unit="lei" foot="Estimat" />
                    <Stat label="Taxe lunare" value={<Money value={split.monthly} unit={null} />} unit="lei" foot={breakdown.monthlyTaxesReal ? 'Din declarații și rapoarte' : 'Estimat'} />
                  </>
                ) : (
                  <Stat label="Taxe estimate" value={<Money value={breakdown.estimatedTaxes} unit={null} />} unit="lei" />
                )}
                <Stat label="Disponibil după taxe" value={<Money value={breakdown.availableAfterTaxes} unit={null} />} unit="lei" />
                <Stat
                  label="Profit real"
                  value={<Money value={breakdown.realProfit} unit={null} className={breakdown.isNegative ? 'p-neg' : undefined} />}
                  unit="lei"
                  foot={breakdown.retentionRatio != null ? `${Math.round(breakdown.retentionRatio * 100)}% din încasări` : undefined}
                />
              </>
            ) : (
              <Stat
                label="Taxe estimate"
                value="—"
                foot={
                  <Button variant="link" size="sm" onClick={fiscal?.openForm}>
                    Completează profilul fiscal
                  </Button>
                }
              />
            )}
          </Stats>

          {breakdown && (
            <Card
              title="Evoluție"
              icon={LuChartColumn}
              aside={
                <Segmented
                  label="Serii"
                  value={series}
                  onChange={setSeries}
                  options={[
                    { value: 'all', label: 'Toate' },
                    { value: 'profit', label: 'Doar profit' },
                  ]}
                />
              }
            >
              <div className="p-row p-row--wrap" style={{ gap: 14, marginBottom: 10 }}>
                {(Object.keys(SERIES) as Series[])
                  .filter((key) => series === 'all' || key === 'value')
                  .map((key) => (
                    <span key={key} className="p-row p-small p-muted" style={{ gap: 6 }}>
                      <span style={{ width: 10, height: 3, borderRadius: 2, background: SERIES[key].color }} />
                      {SERIES[key].label}
                    </span>
                  ))}
              </div>
              <div style={{ height: 260, marginLeft: -8 }}>
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <AreaChart data={points} margin={{ top: 4, right: 6, bottom: 0, left: 0 }}>
                    <defs>
                      {(Object.keys(SERIES) as Series[]).map((key) => (
                        <linearGradient key={key} id={`fin-${key}`} x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor={SERIES[key].color} stopOpacity={key === 'value' || key === 'netEarnings' ? 0.18 : 0} />
                          <stop offset="100%" stopColor={SERIES[key].color} stopOpacity={0} />
                        </linearGradient>
                      ))}
                    </defs>
                    <CartesianGrid {...gridProps} />
                    <XAxis dataKey="label" {...axisProps} />
                    <YAxis {...axisProps} width={48} tickCount={4} tickFormatter={axisNumber} />
                    <Tooltip
                      content={({ active, payload }) => {
                        const point = payload?.[0]?.payload as RealProfitPoint | undefined
                        if (!point) return null
                        return (
                          <ChartTip
                            active={active}
                            title={point.label}
                            rows={(Object.keys(SERIES) as Series[]).map((key) => ({ label: SERIES[key].label, value: point[key], color: SERIES[key].color }))}
                          />
                        )
                      }}
                    />
                    {(Object.keys(SERIES) as Series[])
                      .filter((key) => series === 'all' || key === 'value')
                      .map((key) => (
                        <Area
                          key={key}
                          type="monotone"
                          dataKey={key}
                          stroke={SERIES[key].color}
                          strokeWidth={key === 'value' ? 2.4 : 1.6}
                          fill={`url(#fin-${key})`}
                          isAnimationActive={!isFetching}
                          dot={false}
                        />
                      ))}
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>
          )}

          {breakdown && points.length > 0 && (
            <Card title="Pe intervale" flush bare>
              <div className="p-table-wrap">
                <table className="p-table">
                  <thead>
                    <tr>
                      <th>Interval</th>
                      <th className="p-r">Încasări nete</th>
                      <th className="p-r">Cheltuieli</th>
                      {split ? (
                        <>
                          <th className="p-r">Taxe anuale</th>
                          <th className="p-r">Taxe lunare</th>
                        </>
                      ) : (
                        <th className="p-r">Taxe estimate</th>
                      )}
                      <th className="p-r">Profit real</th>
                    </tr>
                  </thead>
                  <tbody>
                    {points.map((point) => (
                      <tr key={point.bucket}>
                        <td className="p-strong">{point.label}</td>
                        <td className="p-r"><Money value={point.netEarnings} /></td>
                        <td className="p-r p-muted"><Money value={-point.deductibleExpenses} /></td>
                        {split ? (
                          <>
                            <td className="p-r p-muted"><Money value={-(point.annualTaxes ?? 0)} /></td>
                            <td className={point.monthlyTaxesReal ? 'p-r' : 'p-r p-muted'}><Money value={-(point.monthlyTaxes ?? 0)} /></td>
                          </>
                        ) : (
                          <td className="p-r p-muted"><Money value={-point.estimatedTaxes} /></td>
                        )}
                        <td className="p-r"><Money value={point.value} className={point.value < 0 ? 'p-neg' : undefined} /></td>
                      </tr>
                    ))}
                    <tr>
                      <td className="p-strong">Total</td>
                      <td className="p-r p-strong"><Money value={breakdown.netEarnings} /></td>
                      <td className="p-r"><Money value={-breakdown.deductibleExpenses} /></td>
                      {split ? (
                        <>
                          <td className="p-r"><Money value={-split.annual} /></td>
                          <td className="p-r"><Money value={-split.monthly} /></td>
                        </>
                      ) : (
                        <td className="p-r"><Money value={-breakdown.estimatedTaxes} /></td>
                      )}
                      <td className="p-r p-strong"><Money value={breakdown.realProfit} /></td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}
    </Page>
  )
}
