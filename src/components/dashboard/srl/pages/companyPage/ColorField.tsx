import { useId } from 'react'

import { Field, Input } from '../../../pfa-ui'
import { isHex } from '../../../../company/companyTheme'

/**
 * O culoare din tema mini-site-ului: pastilă de ales + hex scris de mână. `<input type="color">`
 * nativ: selectorul sistemului are pipetă pe majoritatea platformelor; câmpul hex e pentru codul
 * culorii de brand lipit direct.
 */
interface ColorFieldProps {
  label: string
  hint?: string
  value: string
  onChange: (value: string) => void
  /** Avertismentul de contrast, când culoarea asta face textul greu de citit. */
  warning?: string | null
}

export function ColorField({ label, hint, value, onChange, warning }: ColorFieldProps) {
  const valid = isHex(value)
  const id = useId()

  return (
    <div>
      <Field label={label} htmlFor={id} hint={valid ? hint : undefined} error={!valid ? 'Scrie un cod de forma #RRGGBB.' : undefined}>
        <div className="p-row" style={{ gap: 10 }}>
          <input
            type="color"
            className="p-color"
            aria-label={label}
            value={valid ? value : '#FFFFFF'}
            onChange={(event) => onChange(event.target.value.toUpperCase())}
          />
          <Input id={id} value={value} onChange={(event) => onChange(event.target.value.toUpperCase())} aria-invalid={!valid} style={{ flex: 1 }} />
        </div>
      </Field>
      {warning && (
        <p role="status" className="p-color__warn">
          {warning}
        </p>
      )}
    </div>
  )
}
