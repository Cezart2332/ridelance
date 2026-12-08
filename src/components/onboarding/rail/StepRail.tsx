import { motion } from 'motion/react'

import { useMotionTokens } from '../motion'
import { completedCount, type StepView } from '../stepModel'
import { RailProgress } from './RailProgress'
import { StepRailItem } from './StepRailItem'

/**
 * Rail-ul stâng: unde ai ajuns în flux. Cardul de progres plus pașii numerotați — ce ai de făcut
 * acum e scris în coloana centrală și numărat în rail-ul din dreapta.
 */
export function StepRail({
  steps,
  activeKey,
  onSelect,
  estimate,
}: {
  steps: StepView[]
  activeKey: string | null
  onSelect: (step: StepView) => void
  /** Timp estimat pentru pasul curent, afișat în cardul de progres. */
  estimate?: string | null
}) {
  const { reduced, step: stepTransition } = useMotionTokens()

  return (
    <div className="o-steprail">
      <RailProgress
        done={completedCount(steps)}
        total={steps.length}
        position={Math.max(1, steps.findIndex((s) => s.key === activeKey) + 1)}
        stepLabel={steps.find((s) => s.key === activeKey)?.label ?? null}
        estimate={estimate}
      />

      <motion.ol layout={reduced ? false : true} transition={stepTransition} className="o-railist">
        {steps.map((step) => (
          <StepRailItem key={step.key} step={step} active={step.key === activeKey} onSelect={onSelect} />
        ))}
      </motion.ol>
    </div>
  )
}
