import type { EFacturaImport } from './api/types'

/** Ce s-a întâmplat cu facturile încărcate, într-o propoziție. */
export function importSummary({ added, duplicates, rejected }: EFacturaImport): string {
  const parts = [`Adăugate: ${added}`]
  if (duplicates) parts.push(`deja în listă: ${duplicates}`)
  if (rejected) parts.push(`respinse (alt furnizor sau fișier greșit): ${rejected}`)
  return `${parts.join(' · ')}.`
}
