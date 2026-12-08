import { useId, type CSSProperties, type ReactNode } from 'react'

import { DateInput, Field } from '../dashboard/pfa-ui'

/**
 * Câmpul de dată al formularelor: eticheta kitului deasupra, `DateInput` dedesubt.
 *
 * Format românesc fix (`zz.ll.aaaa`), tastare directă sau calendar. Valoarea rămâne ISO
 * (`aaaa-ll-zz`), aceeași cu a inputului nativ, ca să nu atingă niciun apel de API.
 */
export interface DateFieldProps {
  /** Data curentă, ISO `aaaa-ll-zz`. Șir gol = necompletat. */
  value: string
  /** Primește tot ISO, sau șir gol la ștergere. */
  onChange: (value: string) => void
  label?: string
  helperText?: ReactNode
  error?: boolean
  required?: boolean
  disabled?: boolean
  fullWidth?: boolean
  /** Limite inclusive, tot ISO. Zilele din afara lor nu se pot alege. */
  minDate?: string
  maxDate?: string
  /** Când câmpul n-are etichetă vizibilă (filtre inline). */
  ariaLabel?: string
  name?: string
  /** Rulează după ce câmpul își normalizează textul — pentru formularele care salvează la blur. */
  onBlur?: () => void
  style?: CSSProperties
  className?: string
}

export function DateField({
  value,
  onChange,
  label,
  helperText,
  error = false,
  required = false,
  disabled = false,
  fullWidth = false,
  minDate,
  maxDate,
  ariaLabel,
  onBlur,
  style,
  className,
}: DateFieldProps) {
  const id = useId()
  const input = (
    <DateInput
      id={id}
      value={value}
      onChange={onChange}
      min={minDate}
      max={maxDate}
      disabled={disabled}
      onBlur={onBlur}
      aria-label={ariaLabel ?? label}
      aria-invalid={error || undefined}
      style={fullWidth ? { width: '100%' } : undefined}
    />
  )

  if (!label && !helperText) {
    return (
      <div className={className} style={{ minWidth: 0, ...(fullWidth ? { width: '100%' } : null), ...style }}>
        {input}
      </div>
    )
  }

  return (
    <div className={className} style={{ minWidth: 0, ...(fullWidth ? { width: '100%' } : null), ...style }}>
      <Field
        label={label && `${label}${required ? ' *' : ''}`}
        htmlFor={id}
        hint={error ? undefined : helperText}
        error={error ? helperText || ' ' : undefined}
      >
        {input}
      </Field>
    </div>
  )
}
