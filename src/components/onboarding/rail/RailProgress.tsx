import { motion } from 'motion/react'

import { useMotionTokens } from '../motion'

/**
 * Cardul de progres din capul rail-ului: unde ești, cât ai făcut, cât mai durează pasul curent.
 *
 * E singura suprafață închisă din tot shell-ul. Contrastul nu e decorativ: rail-ul e o listă
 * lungă de rânduri deschise, iar ancora „unde sunt" trebuie găsită dintr-o privire. Din același
 * motiv nu mai există o a doua suprafață închisă nicăieri — două ar anula-o pe prima.
 *
 * Inelul și bara arată același lucru, deci nu se dublează: inelul dă procentul exact, bara dă
 * forma. Ambele numără pași finalizați, nu ecrane — un contor care sare înapoi la fiecare pas nou
 * nu înseamnă nimic.
 */
export function RailProgress({
  done,
  total,
  position,
  stepLabel,
  estimate,
}: {
  done: number
  total: number
  /** Pasul curent, 1-based. Singurul contor din interfață — topbarul îl repetă, nu îl contrazice. */
  position: number
  stepLabel?: string | null
  /** Timp estimat pentru pasul curent, ex. „≈ 2 min". */
  estimate?: string | null
}) {
  const { step } = useMotionTokens()
  const ratio = total > 0 ? done / total : 0
  const percent = Math.round(ratio * 100)

  return (
    <div className="o-railprog">
      <div className="o-railprog__top">
        <div style={{ minWidth: 0 }}>
          <span className="o-railprog__eyebrow">Înscriere</span>
          <span className="o-railprog__pos">
            Pasul {position} din {total}
          </span>
        </div>
        <ProgressRing percent={percent} />
      </div>

      {(stepLabel || estimate) && (
        <div className="o-railprog__meta">
          <span className="o-railprog__label">{stepLabel}</span>
          {estimate && <span className="o-railprog__est">{estimate}</span>}
        </div>
      )}

      <div
        role="progressbar"
        aria-valuenow={done}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-label={`${done} din ${total} pași finalizați`}
        className="o-railprog__track"
      >
        {/* scaleX, nu width — animăm doar transform. */}
        <motion.div initial={false} animate={{ scaleX: ratio }} transition={step} className="o-railprog__fill" />
      </div>
    </div>
  )
}

/** Inel subțire cu procentul în mijloc. SVG, nu două `CircularProgress` suprapuse. */
function ProgressRing({ percent }: { percent: number }) {
  const size = 44
  const stroke = 3
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const { step } = useMotionTokens()

  return (
    <div className="o-railprog__ring" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255, 255, 255, 0.14)"
          strokeWidth={stroke}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--brand)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={false}
          animate={{ strokeDashoffset: circumference * (1 - percent / 100) }}
          transition={step}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span className="o-railprog__pct">{percent}%</span>
    </div>
  )
}
