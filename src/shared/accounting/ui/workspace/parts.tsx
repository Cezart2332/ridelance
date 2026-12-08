import type { CSSProperties, ReactNode } from 'react'

import { Select } from '../../../../components/dashboard/pfa-ui'
import type { Period } from '../../api/types'
import { formatPeriod } from '../../format'
import { currentCalendarPeriod, initials, recentPeriods, TONES, type Cell, type Tone } from './status'

/** Bulină + un cuvânt, pe fundalul tonului. */
export function StatusPill({ cell }: { cell: Cell | null }) {
  if (!cell) return <span className="ac-dash">—</span>
  const tone = TONES[cell.tone]
  return (
    <span className="ac-pill" title={cell.title} style={{ background: tone.bg, color: tone.text }}>
      <span className="ac-pill__dot" style={{ background: tone.dot }} />
      {cell.label}
    </span>
  )
}

export function Dot({ tone, size = 10 }: { tone: Tone; size?: number }) {
  return <span style={{ width: size, height: size, borderRadius: '50%', background: TONES[tone].dot, flexShrink: 0 }} />
}

export function Panel({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <div className="ac-panel" style={style}>
      {children}
    </div>
  )
}

export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  return (
    <span aria-hidden className="ac-avatar" style={{ width: size, height: size, fontSize: size * 0.34 }}>
      {initials(name) || '?'}
    </span>
  )
}

export function PageTitle({ children }: { children: ReactNode }) {
  return <h1 className="ac-pagetitle">{children}</h1>
}

export function SectionTitle({ tone, title, count }: { tone?: Tone; title: string; count?: number }) {
  return (
    <div className="ac-sectitle">
      {tone && <Dot tone={tone} />}
      <h2>{title}</h2>
      {count !== undefined && <span>{count}</span>}
    </div>
  )
}

export function MonthSelect({ value, current, onChange }: { value: Period; current: Period; onChange: (period: Period) => void }) {
  const calendar = currentCalendarPeriod()
  const options = recentPeriods(calendar > current ? calendar : current)
  if (!options.includes(value)) options.unshift(value)
  return (
    <Select
      aria-label="Luna"
      value={value}
      onValueChange={onChange}
      style={{ width: 'auto', minWidth: 180 }}
      options={options.map((option) => ({ value: option, label: `${formatPeriod(option)}${option === calendar ? ' · în curs' : ''}` }))}
    />
  )
}
