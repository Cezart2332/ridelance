import { Bar as RBar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import { CHART, ChartTip, axisNumber, axisProps, formatNumber, gridProps } from '../pfa-ui'
import { formatDay, inRange, total, type Bucket, type Income } from './data/fleet'

const SERIES = [
  { key: 'card', label: 'Card', color: CHART.accent },
  { key: 'transfer', label: 'Virament', color: CHART.accentSoft },
  { key: 'cash', label: 'Numerar', color: CHART.axis },
] as const

interface Point extends Bucket {
  card: number
  transfer: number
  cash: number
}

/** Chiriile încasate pe perioade, împărțite după cum s-au plătit. Garanțiile nu intră: nu sunt venit. */
export function IncomeChart({ income, buckets, height = 210 }: { income: Income[]; buckets: Bucket[]; height?: number }) {
  const rent = income.filter((entry) => entry.kind === 'rent')
  const points: Point[] = buckets.map((bucket) => {
    const own = rent.filter((entry) => inRange(entry.day, bucket))
    const card = total(own.filter((entry) => entry.method === 'Card'))
    const cash = total(own.filter((entry) => entry.method === 'Cash'))
    return { ...bucket, card, cash, transfer: total(own) - card - cash }
  })
  const sum = points.reduce((acc, point) => acc + point.card + point.cash + point.transfer, 0)

  return (
    <>
      <div className="p-srllegend">
        {SERIES.map((entry) => (
          <span key={entry.key}>
            <i style={{ background: entry.color }} />
            {entry.label}
          </span>
        ))}
      </div>
      <div style={{ height, marginLeft: -8 }} role="img" aria-label={`Chirii încasate, total ${formatNumber(sum)} lei`}>
        {sum === 0 ? (
          <div className="p-center p-muted p-small" style={{ height: '100%' }}>
            Nicio chirie înregistrată în perioadă.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart data={points} margin={{ top: 6, right: 4, bottom: 0, left: 0 }} barCategoryGap="34%">
              <CartesianGrid {...gridProps} />
              <XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" />
              <YAxis {...axisProps} width={48} tickCount={4} tickFormatter={axisNumber} />
              <Tooltip
                cursor={{ fill: CHART.grid, opacity: 0.6 }}
                content={({ active, payload }) => {
                  const point = payload?.[0]?.payload as Point | undefined
                  if (!point) return null
                  return (
                    <ChartTip
                      active={active}
                      title={point.from === point.to ? formatDay(point.from) : `${formatDay(point.from, false)} – ${formatDay(point.to)}`}
                      rows={[
                        ...SERIES.filter((entry) => point[entry.key] > 0).map((entry) => ({ label: entry.label, value: point[entry.key], color: entry.color })),
                        { label: 'Total', value: point.card + point.cash + point.transfer },
                      ]}
                    />
                  )
                }}
              />
              {SERIES.map((entry) => (
                <RBar key={entry.key} dataKey={entry.key} stackId="income" fill={entry.color} maxBarSize={34} radius={3} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </>
  )
}
