import { useId, type CSSProperties, type ReactNode } from 'react'

import { Field, MonthInput } from '../dashboard/pfa-ui'

/** Câmpul de lună al formularelor. Valoarea e cea a inputului nativ: `aaaa-ll`. */
export interface MonthFieldProps {
  value: string
  onChange: (value: string) => void
  label?: string
  helperText?: ReactNode
  disabled?: boolean
  fullWidth?: boolean
  min?: string
  max?: string
  ariaLabel?: string
  style?: CSSProperties
  className?: string
}

export function MonthField({ value, onChange, label, helperText, disabled, fullWidth, min, max, ariaLabel, style, className }: MonthFieldProps) {
  const id = useId()
  const input = (
    <MonthInput
      id={id}
      value={value}
      onChange={onChange}
      min={min}
      max={max}
      disabled={disabled}
      aria-label={ariaLabel ?? label}
      style={fullWidth ? { width: '100%' } : undefined}
    />
  )

  return (
    <div className={className} style={{ minWidth: 0, ...(fullWidth ? { width: '100%' } : null), ...style }}>
      {label || helperText ? (
        <Field label={label} htmlFor={id} hint={helperText}>
          {input}
        </Field>
      ) : (
        input
      )}
    </div>
  )
}
