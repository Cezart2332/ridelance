import { LuCheck, LuStar } from 'react-icons/lu'
import type { ReactNode } from 'react'

import { Button, cx } from '../dashboard/pfa-ui'

/**
 * Cardul de plan din alegerea abonamentului.
 *
 * Trăiește separat fiindcă îl folosesc două fluxuri — alegerea planului PFA și pasul de abonament
 * din înrolarea de flotă. Flota își desena propriul card: alt titlu, alt preț, altă listă, deci
 * același pas arăta diferit în funcție de tipul de cont.
 *
 * Ce diferă între fluxuri intră prin sloturi: prețul (PFA are trei planuri cu reduceri care se
 * compun, flota are un plan cu două cicluri) și blocul de sub el (bifa BCR la PFA, starea
 * eligibilității la flotă). Restul e identic prin construcție.
 */
export interface PlanCardProps {
  title: string
  /** Blocul de preț. De obicei `PlanPrice`. */
  price: ReactNode
  /** Nota italică de sub preț: „Facturat lunar", „Primul an inclus". */
  priceNote?: string
  /** Bifa BCR, alertele de eligibilitate — ce ține de reducere, nu de plan. */
  belowPrice?: ReactNode
  summary?: string
  /** Rândul de deasupra listei: „Include tot ce ai în Start, plus:". */
  intro?: string
  features: string[]
  footnote?: string
  cta: string
  selected: boolean
  /** Cardul recomandat primește insigna „Cel mai popular" și o bordură accentuată. */
  highlighted?: boolean
  onSelect: () => void
  disabled?: boolean
}

export function PlanCard({
  title,
  price,
  priceNote,
  belowPrice,
  summary,
  intro,
  features,
  footnote,
  cta,
  selected,
  highlighted = false,
  onSelect,
  disabled = false,
}: PlanCardProps) {
  return (
    <div
      onClick={disabled ? undefined : onSelect}
      className={cx('p-pick', selected && 'is-selected', highlighted && 'is-highlighted', disabled && 'is-disabled')}
    >
      {highlighted && (
        <span className="p-pick__flag">
          <LuStar aria-hidden />
          Cel mai popular
        </span>
      )}
      {selected && (
        <span className="p-pick__tick" aria-hidden>
          <LuCheck />
        </span>
      )}

      <div>
        <div className="p-pick__title">{title}</div>
        {price}
        {priceNote && <p className="p-pick__note">{priceNote}</p>}
        {belowPrice}
      </div>

      {summary && <p className="p-pick__summary">{summary}</p>}
      {intro && <p className="p-pick__intro">{intro}</p>}

      <ul className="p-pick__features">
        {features.map((point) => (
          <li key={point}>
            <LuCheck aria-hidden />
            <span>{point}</span>
          </li>
        ))}
      </ul>

      {footnote && <p className="p-pick__note">{footnote}</p>}

      <Button
        variant={selected ? 'primary' : 'secondary'}
        size="lg"
        block
        disabled={disabled}
        onClick={(e) => {
          e.stopPropagation()
          onSelect()
        }}
      >
        {selected ? '✓ Selectat' : cta}
      </Button>
    </div>
  )
}
