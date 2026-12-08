import type { KeyboardEvent } from 'react'
import { LuCheck } from 'react-icons/lu'

import type { MicroStepDef } from '../microStepTypes'
import { useMicroSteps } from '../useMicroSteps'

/**
 * Bifuri multiple, în același limbaj vizual ca `ChoiceGroup` — doar că se pot alege mai multe.
 *
 * Rândurile arată la fel ca la o întrebare cu variante fiindcă sunt același gest: alegi dintr-o
 * listă. Diferența (una sau mai multe) o comunică forma indicatorului, pătrat în loc de cerc.
 */
export function MicroMultiStep({ def }: { def: MicroStepDef }) {
  const { answers, answer } = useMicroSteps()

  const stored = answers[def.id]
  const selected = Array.isArray(stored) ? stored : []

  const toggle = (value: string) => {
    const next = selected.includes(value) ? selected.filter((item) => item !== value) : [...selected, value]
    answer(def.id, next)
  }

  return (
    <ul className="o-multi" role="group" aria-label={def.title}>
      {(def.choices ?? []).map((choice) => {
        const checked = selected.includes(choice.value)

        const onKeyDown = (event: KeyboardEvent<HTMLLIElement>) => {
          if (event.key !== ' ' && event.key !== 'Enter') return
          event.preventDefault()
          toggle(choice.value)
        }

        return (
          <li
            key={choice.value}
            role="checkbox"
            aria-checked={checked}
            tabIndex={0}
            onClick={() => toggle(choice.value)}
            onKeyDown={onKeyDown}
            className={`o-choice o-choice--multi${checked ? ' is-selected' : ''}`}
          >
            <span className="o-check" aria-hidden>
              {checked && <LuCheck strokeWidth={3} />}
            </span>
            <span className="o-choice__title">{choice.title}</span>
          </li>
        )
      })}
    </ul>
  )
}
