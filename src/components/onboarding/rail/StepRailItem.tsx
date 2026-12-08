import { stepStateLabel, type StepView } from '../stepModel'
import { StepStatusIcon } from './StepStatusIcon'

/**
 * Un pas din rail — un RÂND, nu un card: numărul pasului și titlul lui. Statusul îl poartă
 * indexul, care devine iconiță când e cazul. Motivul blocării e în `title`; motivul respingerii
 * se scrie pe rând, fiindcă pe telefon nu există hover.
 *
 * Singura suprafață din rail e pasul curent; rândurile blocate se comprimă și ies din tab order.
 */
export function StepRailItem({
  step,
  active,
  onSelect,
}: {
  step: StepView
  active: boolean
  onSelect: (step: StepView) => void
}) {
  const locked = step.state === 'locked'
  const showReasonInline = step.state === 'rejected' && Boolean(step.reason)

  return (
    <li aria-current={active ? 'step' : undefined} title={step.reason && !showReasonInline ? step.reason : undefined}>
      <button
        type="button"
        // Un pas blocat nu e o destinație: scos din tab order, dar rămâne vizibil ca reper.
        tabIndex={locked ? -1 : 0}
        aria-disabled={locked || undefined}
        onClick={() => {
          if (!locked) onSelect(step)
        }}
        aria-label={`${step.label} — ${stepStateLabel(step.state)}`}
        className={['o-railitem', active && 'is-active', locked && 'is-locked', showReasonInline && 'has-reason'].filter(Boolean).join(' ')}
      >
        <StepStatusIcon state={step.state} order={step.order} />
        <span className="o-railitem__text">
          <span className="o-railitem__label">{step.label}</span>
          {showReasonInline && <span className="o-railitem__reason">{step.reason}</span>}
        </span>
        {/* Un pas sărit în modul dev nu are voie să arate ca unul parcurs corect (§13.6). */}
        {step.skippedInDev && <span className="o-railitem__skip">sărit</span>}
      </button>
    </li>
  )
}
