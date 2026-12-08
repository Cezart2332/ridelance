import type { CSSProperties } from 'react'

import { NUMERIC_TEXT, tabularNums } from './numeric'

export type AmountSize = 'hero' | 'kpi' | 'card' | 'row' | 'axis'

/** Treptele din spec §4.3 — dimensiunea părții întregi, în px. */
const SIZE_PX: Record<AmountSize, number> = {
  hero: 36,
  kpi: 30,
  card: 22,
  row: 14,
  axis: 11,
}

interface AmountProps {
  value: number
  /** `lei`, `h`, `km`, `lei/h`. Lipsește pe numere pure (curse, procente). */
  unit?: string
  size?: AmountSize
  /** Implicit 2. Orele și kilometrii cer 1; numerele întregi, 0. */
  decimals?: number
  /** Culoarea părții întregi. Zecimalele și unitatea rămân mereu secundare. */
  color?: string
  weight?: number
  style?: CSSProperties
}

/**
 * Orice sumă afișată pe dashboard trece pe aici (spec §4.3): formatare ro-RO, aliniere pe grilă
 * și ierarhie. Zecimalele la 60% din partea întreagă, unitatea la 50%, ambele secundare.
 *
 * Partea vizibilă e `aria-hidden`, iar textul complet stă alături, ascuns — altfel un screen
 * reader ar citi cifrele bucată cu bucată.
 */
export function Amount({
  value,
  unit,
  size = 'row',
  decimals = 2,
  color = NUMERIC_TEXT.primary,
  weight = 600,
  style,
}: AmountProps) {
  const px = SIZE_PX[size]

  // Rotunjirea se face înaintea semnului: altfel un −0,001 ar afișa „−0,00".
  const rounded = Number(value.toFixed(decimals))
  const negative = rounded < 0

  const parts = new Intl.NumberFormat('ro-RO', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).formatToParts(Math.abs(rounded))

  const decimalIndex = parts.findIndex((part) => part.type === 'decimal')
  const join = (from: number, to?: number) =>
    parts
      .slice(from, to)
      .map((part) => part.value)
      .join('')

  const integer = decimalIndex === -1 ? join(0) : join(0, decimalIndex)
  const fraction = decimalIndex === -1 ? '' : join(decimalIndex)

  // Minusul tipografic (U+2212) are lățimea unei cifre, deci coloana rămâne aliniată.
  const sign = negative ? '−' : ''
  const spoken = `${sign}${integer}${fraction}${unit ? ` ${unit}` : ''}`

  return (
    <span className="p-d-amount" style={style}>
      <span
        aria-hidden
        style={{
          ...tabularNums,
          fontSize: px,
          fontWeight: weight,
          lineHeight: 1.15,
          color,
          // Cifrele mari au nevoie de strângere; sub 24px aceeași valoare le-ar lipi.
          letterSpacing: px >= 24 ? '-0.02em' : undefined,
        }}
      >
        {sign}
        {integer}
        {fraction && (
          <span style={{ fontSize: '0.6em', fontWeight: 500, color: NUMERIC_TEXT.secondary }}>{fraction}</span>
        )}
      </span>

      {unit && (
        <span
          aria-hidden
          style={{
            ...tabularNums,
            marginLeft: 4,
            fontSize: px * 0.5,
            fontWeight: 500,
            color: NUMERIC_TEXT.secondary,
          }}
        >
          {unit}
        </span>
      )}

      <span className="p-sr">{spoken}</span>
    </span>
  )
}
