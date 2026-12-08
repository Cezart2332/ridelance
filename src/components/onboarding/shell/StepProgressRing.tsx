/**
 * Progresul, ca inel. Ocupă cât un buton, deci încape în bară fără să împingă nimic — iar cifra
 * din mijloc spune la ce ecran ești.
 */
export function StepProgressRing({
  position,
  total,
  percent,
  size = 44,
}: {
  position: number
  total: number
  percent: number
  size?: number
}) {
  const stroke = 3.5
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const clamped = Math.min(Math.max(percent, 0), 100)

  return (
    <div className="o-ring">
      <div className="o-ring__svg" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="progressbar" aria-label="Progresul înrolării" aria-valuenow={Math.round(clamped)} aria-valuemin={0} aria-valuemax={100}>
          {/* Traseul complet, sub inel: fără el procentul mic n-ar avea față de ce să se citească. */}
          <circle className="o-ring__track" cx={size / 2} cy={size / 2} r={radius} />
          <circle
            className="o-ring__bar"
            cx={size / 2}
            cy={size / 2}
            r={radius}
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - clamped / 100)}
          />
        </svg>
        <span className={size > 36 ? 'o-ring__num' : 'o-ring__num o-ring__num--sm'}>{position}</span>
      </div>
      <span className="o-ring__label">
        Pasul {position} din {total}
      </span>
    </div>
  )
}
