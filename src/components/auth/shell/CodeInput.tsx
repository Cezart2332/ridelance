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

  /** Mai multe cifre deodată (lipire, completarea automată din SMS sau email): se împart de la `start`. */
  const fill = (start: number, value: string) => {
    const incoming = value.replace(/\D/g, '').slice(0, length - start)
    const updated = [...digits]
    for (let i = 0; i < incoming.length; i++) updated[start + i] = incoming[i]
    onChange(updated)
    inputsRef.current[Math.min(start + incoming.length, length - 1)]?.focus()
  }

  const setDigit = (index: number, value: string) => {
    const typed = value.replace(/\D/g, '')
    // Telefonul pune tot codul primit prin SMS în prima căsuță („one-time-code”): păstrând doar
    // ultima cifră, codul se pierdea și trebuia tastat de mână.
    if (typed.length > 2) {
      fill(index, typed)
      return
    }
    // Două cifre: cea veche și cea tastată lângă ea, înainte sau după. Rămâne cea nouă.
    const digit = typed.length === 2 ? (typed[0] === digits[index] ? typed[1] : typed[0]) : typed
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

  const handlePaste = (index: number) => (event: ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '')
    if (!pasted) return

    event.preventDefault()
    // Codul întreg se pune de la prima căsuță, oriunde ar fi cursorul; o bucată, de la căsuța curentă.
    if (pasted.length >= length) {
      onChange(Array.from(pasted.slice(0, length)))
      inputsRef.current[length - 1]?.focus()
      return
    }
    fill(index, pasted)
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
            onPaste={handlePaste(index)}
            autoFocus={autoFocus && index === 0}
            disabled={disabled}
            ref={(element) => {
              inputsRef.current[index] = element
            }}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            enterKeyHint={index === length - 1 ? 'done' : 'next'}
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            onFocus={(event) => event.currentTarget.select()}
            aria-label={`${labelPrefix} ${index + 1} din ${length}`}
          />
        </div>
      ))}
    </div>
  )
}
