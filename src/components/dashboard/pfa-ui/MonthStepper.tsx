import { LuChevronLeft, LuChevronRight } from 'react-icons/lu'

import { IconButton } from './primitives'

/** Luna afișată, cu săgeți. `month` e prima zi a lunii. */
export function MonthStepper({ month, onChange, max }: { month: Date; onChange: (month: Date) => void; max?: Date }) {
  const label = month.toLocaleDateString('ro-RO', { month: 'long', year: 'numeric' })
  const next = new Date(month.getFullYear(), month.getMonth() + 1, 1)
  return (
    <div className="p-row" style={{ gap: 2, border: '1px solid var(--line)', borderRadius: 10, padding: 2, background: 'var(--surface)' }}>
      <IconButton size="sm" icon={LuChevronLeft} label="Luna anterioară" onClick={() => onChange(new Date(month.getFullYear(), month.getMonth() - 1, 1))} />
      <span className="p-strong p-small" style={{ minWidth: 112, textAlign: 'center', textTransform: 'capitalize' }}>{label}</span>
      <IconButton size="sm" icon={LuChevronRight} label="Luna următoare" disabled={!!max && next > max} onClick={() => onChange(next)} />
    </div>
  )
}
