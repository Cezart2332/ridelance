import { useRef, type ClipboardEvent, type KeyboardEvent } from 'react'

interface CodeInputProps {
  digits: string[]
  onChange: (digits: string[]) => void
  disabled?: boolean
  autoFocus?: boolean
  /** Prefixul numelui accesibil, ca două coduri pe același ecran să nu aibă aceleași etichete. */
  labelPrefix?: string
}

/**
 * Căsuțele pentru un cod de confirmare.
 *
 * Câte o căsuță pe cifră: codul vine din email sau SMS în cifre separate, iar lipirea lui
 * completează toate căsuțele deodată. Fiecare tastă mută focalizarea mai departe, `Backspace` pe
 * o căsuță goală o mută înapoi — altfel corectarea unei cifre cere mouse-ul.
 */
export function CodeInput({ digits, onChange, disabled, autoFocus, labelPrefix = 'Cifra' }: CodeInputProps) {
  const inputsRef = useRef<(HTMLInputElement | null)[]>([])
  const length = digits.length

  const setDigit = (index: number, value: string) => {
    const digit = value.replace(/\D/g, '').slice(-1)
    const updated = [...digits]
    updated[index] = digit
    onChange(updated)
    if (digit && index < length - 1) inputsRef.current[index + 1]?.focus()
  }

  const handleKeyDown = (index: number) => (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace' && !digits[index] && index > 0) {
      inputsRef.current[index - 1]?.focus()
    }
  }

  const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, length)
    if (!pasted) return

    event.preventDefault()
    const updated = Array<string>(length).fill('')
    for (let i = 0; i < pasted.length; i++) updated[i] = pasted[i]
    onChange(updated)
    inputsRef.current[Math.min(pasted.length, length - 1)]?.focus()
  }

  return (
    <div className="a-code">
      {digits.map((digit, index) => (
        <div key={index} className={disabled ? 'a-control is-disabled' : 'a-control'}>
          <input
            className="a-input"
            value={digit}
            onChange={(event) => setDigit(index, event.target.value)}
            onKeyDown={handleKeyDown(index)}
            onPaste={handlePaste}
            autoFocus={autoFocus && index === 0}
            disabled={disabled}
            ref={(element) => {
              inputsRef.current[index] = element
            }}
            inputMode="numeric"
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            aria-label={`${labelPrefix} ${index + 1} din ${length}`}
          />
        </div>
      ))}
    </div>
  )
}
