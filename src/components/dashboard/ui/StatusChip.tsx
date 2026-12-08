import type { ReactNode } from 'react'

import { cx } from '../pfa-ui'
import { documentStatusText, documentStatusTone, type StatusTone } from './statusTone'

export interface StatusChipProps {
  label: string
  tone?: StatusTone
  size?: 'sm' | 'md'
  icon?: ReactNode
  outlined?: boolean
}

/** Singurul chip de stare din dashboard. */
export function StatusChip({ label, tone = 'neutral', size = 'md', icon, outlined }: StatusChipProps) {
  return (
    <span className={cx('p-d-chip', `p-d-chip--${tone}`, size === 'sm' && 'p-d-chip--sm', outlined && 'p-d-chip--outlined')}>
      {icon}
      {label}
    </span>
  )
}

/** Chip pentru statusul unui document / al unei cheltuieli. */
export function DocumentStatusChip({ status, size }: { status: string | null | undefined; size?: 'sm' | 'md' }) {
  return <StatusChip label={documentStatusText(status)} tone={documentStatusTone(status)} size={size} />
}

/** Chip pentru statusul înregistrării PFA. */
export function PfaStatusChip({ status }: { status: string | null | undefined }) {
  if (!status) return null
  const map: Record<string, { label: string; tone: StatusTone }> = {
    Pending: { label: 'PFA în verificare', tone: 'neutral' },
    Approved: { label: 'PFA activ', tone: 'active' },
    Rejected: { label: 'PFA respins', tone: 'error' },
  }
  const cfg = map[status] ?? { label: status, tone: 'neutral' as StatusTone }
  return <StatusChip label={cfg.label} tone={cfg.tone} />
}

export default StatusChip
