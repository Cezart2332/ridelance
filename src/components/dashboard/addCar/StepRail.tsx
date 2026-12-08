import { LuCheck } from 'react-icons/lu'

import { cx } from '../pfa-ui'
import { STEPS, type StepId } from './wizardModel'

/**
 * Coloana de pași din stânga formularului. Pașii deja vizitați rămân clicabili: fluxul nu e o
 * poartă, ci un cuprins.
 */
interface StepRailProps {
  active: StepId
  visited: Set<StepId>
  /** Pașii cu câmpuri obligatorii goale, marcați ca atare abia după ce au fost vizitați. */
  incomplete: Set<StepId>
  onSelect: (step: StepId) => void
}

export function StepRail({ active, visited, incomplete, onSelect }: StepRailProps) {
  return (
    <nav aria-label="Pașii adăugării" className="p-rail">
      {STEPS.map((step, index) => {
        const isActive = step.id === active
        const isVisited = visited.has(step.id)
        const needsWork = isVisited && incomplete.has(step.id)
        const isDone = isVisited && !needsWork && !isActive

        return (
          <button
            key={step.id}
            type="button"
            onClick={() => onSelect(step.id)}
            aria-current={isActive ? 'step' : undefined}
            className={cx('p-rail__step', isActive && 'is-active', isDone && 'is-done', needsWork && 'is-warn')}
          >
            <span aria-hidden className="p-rail__dot">
              {isDone ? <LuCheck /> : index + 1}
            </span>
            <span className="p-rail__text">
              <strong className="p-ellipsis">{step.title}</strong>
              <small className="p-ellipsis">{needsWork ? 'Câmpuri necompletate' : step.hint}</small>
            </span>
          </button>
        )
      })}
    </nav>
  )
}
