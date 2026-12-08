import { useId } from 'react'

import { Tip, cx } from '../dashboard/pfa-ui'
import { BCR_DISCOUNT_INFO, BCR_DISCOUNT_LABEL } from '../../data/bcrDiscount'

/**
 * Bifa pentru reducerea BCR, sub prețul fiecărui plan.
 *
 * Aceeași stare pe toate cardurile: reducerea nu ține de plan, e aceeași sumă oriunde. O bifă
 * separată per card ar fi sugerat că se poate cere doar pentru unul.
 */
interface BcrDiscountCheckboxProps {
  checked: boolean
  onChange: (checked: boolean) => void
  /** Cardurile din aplicație sunt ele însele apăsabile; bifa nu are voie să le schimbe selecția. */
  stopPropagation?: boolean
  align?: 'left' | 'center'
}

export function BcrDiscountCheckbox({ checked, onChange, stopPropagation = false, align = 'left' }: BcrDiscountCheckboxProps) {
  const checkboxId = useId()
  return (
    <div
      className={cx('s-bcr', align === 'center' && 's-bcr--center')}
      onClick={stopPropagation ? (event) => event.stopPropagation() : undefined}
    >
      <input id={checkboxId} type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} aria-label={BCR_DISCOUNT_LABEL} />
      <label htmlFor={checkboxId}>{BCR_DISCOUNT_LABEL}</label>
      <Tip label="Detalii despre reducerea BCR">{BCR_DISCOUNT_INFO}</Tip>
    </div>
  )
}
