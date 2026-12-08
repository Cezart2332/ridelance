import type { KeyboardEvent } from 'react'

import type { ChoiceDef } from '../microStepTypes'

interface ChoiceOptionProps {
  choice: ChoiceDef
  selected: boolean
  tabIndex: number
  onSelect: () => void
}

/**
 * O opțiune: textul răspunsului și indicatorul. Un rând, nimic de citit pe deasupra.
 *
 * O variantă `disabled` rămâne pe ecran, gri, cu eticheta ei („În curând") și cu explicația la
 * hover. Ascunsă, utilizatorul ar căuta o opțiune despre care i s-a spus că există.
 */
export function ChoiceOption({ choice, selected, tabIndex, onSelect }: ChoiceOptionProps) {
  const disabled = choice.disabled === true

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return
    if (event.key !== ' ' && event.key !== 'Enter') return
    event.preventDefault()
    onSelect()
  }

  return (
    <div
      role="radio"
      aria-checked={selected}
      aria-disabled={disabled}
      tabIndex={disabled ? -1 : tabIndex}
      onClick={disabled ? undefined : onSelect}
      onKeyDown={handleKeyDown}
      title={disabled && choice.disabledReason ? choice.disabledReason : undefined}
      className={['o-choice', selected && 'is-selected', disabled && 'is-disabled'].filter(Boolean).join(' ')}
    >
      <span className="o-choice__text">
        <span className="o-choice__title">{choice.title}</span>
        {choice.badge && <span className="o-choice__badge">{choice.badge}</span>}
      </span>
      {/* Indicatorul e decorativ: starea reală o comunică `aria-checked` pe container. */}
      <span aria-hidden className="o-choice__dot" />
    </div>
  )
}
