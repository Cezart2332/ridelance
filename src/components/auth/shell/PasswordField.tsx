import { useState } from 'react'
import { LuEye, LuEyeOff } from 'react-icons/lu'
import { AuthInput } from './authUi'
import { passwordStrength } from '../authValidation'

interface PasswordFieldProps {
  /** Numele accesibil al câmpului. Designul nu are etichete vizibile, doar placeholder. */
  label: string
  placeholder: string
  value: string
  onChange: (value: string) => void
  onBlur: () => void
  error?: string | null
  disabled?: boolean
  /** `current-password` la login, `new-password` la înregistrare. */
  autoComplete: 'current-password' | 'new-password'
  /** Indicatorul de putere stă sub câmp, în locul erorii. */
  showStrength?: boolean
}

export function PasswordField({
  label,
  placeholder,
  value,
  onChange,
  onBlur,
  error,
  disabled,
  autoComplete,
  showStrength = false,
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false)
  const strength = passwordStrength(value)

  return (
    <AuthInput
      placeholder={placeholder}
      type={visible ? 'text' : 'password'}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      onBlur={onBlur}
      disabled={disabled}
      autoComplete={autoComplete}
      aria-label={label}
      aria-required
      error={error}
      end={
        <button
          type="button"
          className="a-iconbtn"
          // Sărit din ordinea de tab: e o comoditate, nu un pas al formularului.
          tabIndex={-1}
          disabled={disabled}
          aria-label={visible ? 'Ascunde parola' : 'Arată parola'}
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? <LuEyeOff aria-hidden /> : <LuEye aria-hidden />}
        </button>
      }
      help={
        showStrength && value ? (
          <div className="a-strength">
            <div className={`a-strength__bar a-strength__bar--${strength.tone}`}>
              <span style={{ width: `${strength.score * 25}%` }} />
            </div>
            <span className="a-strength__label">{strength.label}</span>
          </div>
        ) : null
      }
    />
  )
}
