import type { DuplicateOf } from '../../api/types'
import { formatDate, formatLei } from '../../format'

/** Documentul sau plata care există deja: „15.12.2026 · 150,08 lei · LUKOIL”. */
export const duplicateText = (original: DuplicateOf) =>
  [original.date && formatDate(original.date), original.amount !== null && formatLei(original.amount), original.supplier ?? original.fileName].filter(Boolean).join(' · ')
