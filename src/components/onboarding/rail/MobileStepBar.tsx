import { motion } from 'motion/react'
import { useState } from 'react'
import { LuChevronDown } from 'react-icons/lu'

import { Sheet } from '../../dashboard/pfa-ui'
import { useMotionTokens } from '../motion'
import { completedCount, stepStateLabel, type StepView } from '../stepModel'
import { StepRailItem } from './StepRailItem'
import { StepStatusIcon } from './StepStatusIcon'

export const MOBILE_BAR_HEIGHT = 56

/**
 * Pe telefon rail-ul nu încape lângă conținut, deci devine o bară de progres fixată sus. Lista
 * completă de pași se deschide într-un sheet de jos — ajunge cu degetul mare.
 *
 * `position: fixed`, nu `sticky`: html/body/#root au toate `overflow-x: hidden`, ceea ce rupe
 * `position: sticky` în tot proiectul.
 */
export function MobileStepBar({
  steps,
  activeKey,
  onSelect,
}: {
  steps: StepView[]
  activeKey: string | null
  onSelect: (step: StepView) => void
}) {
  const [open, setOpen] = useState(false)
  const { step: stepTransition } = useMotionTokens()

  const done = completedCount(steps)
  const active = steps.find((s) => s.key === activeKey) ?? null
  const ratio = steps.length > 0 ? done / steps.length : 0

  const handleSelect = (step: StepView) => {
    setOpen(false)
    onSelect(step)
  }

  return (
    <>
      <div className="o-mbar">
        <button type="button" onClick={() => setOpen(true)} aria-label="Vezi toți pașii înrolării" className="o-mbar__btn" style={{ height: MOBILE_BAR_HEIGHT }}>
          {active && <StepStatusIcon state={active.state} order={active.order} size={26} />}
          <span className="o-mbar__text">
            <span className="o-mbar__label">{active?.label ?? 'Înrolare'}</span>
            <span className="o-mbar__state">{active ? stepStateLabel(active.state) : 'Se încarcă'}</span>
          </span>
          <span className="o-mbar__count">
            {done}/{steps.length}
          </span>
          <LuChevronDown aria-hidden className="o-mbar__chev" />
        </button>

        <div className="o-mbar__track">
          <motion.div initial={false} animate={{ scaleX: ratio }} transition={stepTransition} className="o-mbar__fill" />
        </div>
      </div>

      <Sheet open={open} onClose={() => setOpen(false)} side="bottom" label="Pașii înrolării">
        <ol className="o-railist o-railist--sheet">
          {steps.map((step) => (
            <StepRailItem key={step.key} step={step} active={step.key === activeKey} onSelect={handleSelect} />
          ))}
        </ol>
      </Sheet>
    </>
  )
}
