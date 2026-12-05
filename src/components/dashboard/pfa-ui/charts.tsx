import type { ReactNode } from 'react'

import { formatNumber } from './format'

export function ChartTip({
  active,
  title,
  rows,
  footer,
}: {
  active?: boolean
  title: ReactNode
  rows: Array<{ label: string; value: number; color?: string; unit?: string }>
  footer?: ReactNode
}) {
  if (!active) return null
  return (
    <div className="p-pop" style={{ position: 'static', minWidth: 170, padding: '8px 10px', animation: 'none' }}>
      <div className="p-xs p-subtle" style={{ marginBottom: 6 }}>{title}</div>
      {rows.map((row) => (
        <div key={row.label} className="p-row p-row--between p-small" style={{ gap: 16, padding: '2px 0' }}>
          <span className="p-row" style={{ gap: 6 }}>
            {row.color && <span style={{ width: 8, height: 8, borderRadius: 2, background: row.color }} />}
            <span className="p-muted">{row.label}</span>
          </span>
          <span className="p-num p-strong">
            {formatNumber(row.value)} {row.unit ?? 'lei'}
          </span>
        </div>
      ))}
      {footer && <div className="p-xs p-subtle" style={{ marginTop: 6 }}>{footer}</div>}
    </div>
  )
}
