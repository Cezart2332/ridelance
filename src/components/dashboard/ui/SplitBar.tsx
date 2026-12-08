import { formatLei } from './formatLei'

/** Bară de proporție cu două segmente și 2px de suprafață între ele. */
export function SplitBar({ first, second, firstColor, secondColor }: {
  first: number
  second: number
  firstColor?: string
  secondColor?: string
}) {
  const total = first + second
  const firstPct = total > 0 ? (first / total) * 100 : 0

  return (
    <div className="p-d-split">
      {total > 0 && (
        <>
          <span style={{ width: `${firstPct}%`, background: firstColor ?? 'var(--accent)' }} />
          <span style={{ flex: 1, background: secondColor ?? 'var(--d-accent-soft)' }} />
        </>
      )}
    </div>
  )
}

/** O linie din defalcare: punct colorat, etichetă, procent, sumă. Suma se scrie mereu. */
export function BreakdownRow({ color, label, value, share }: {
  color: string
  label: string
  value: number
  share?: string | null
}) {
  return (
    <div className="p-d-brow">
      <span className="p-d-brow__dot" style={{ background: color }} />
      <span className="p-d-brow__label">{label}</span>
      {share && <span className="p-d-brow__share">{share}</span>}
      <span className="p-d-brow__value">{formatLei(value)}</span>
    </div>
  )
}

export default SplitBar
