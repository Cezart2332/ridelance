/**
 * Culoarea dată, cu transparență. Merge și pe variabile CSS (`var(--x)`), fiindcă amestecul îl
 * face browserul (`color-mix`), nu JavaScript-ul.
 */
export function alpha(color: string, amount: number): string {
  const percent = Math.round(Math.min(Math.max(amount, 0), 1) * 1000) / 10
  return `color-mix(in srgb, ${color} ${percent}%, transparent)`
}
