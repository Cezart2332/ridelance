export function normalizeDocumentStatus(status: string): 'pending' | 'verified' | 'rejected' {
  const s = status.toLowerCase()
  if (s === 'verified' || s === 'approved') return 'verified'
  if (s === 'rejected') return 'rejected'
  return 'pending'
}

export function documentStatusLabel(status: string): string {
  switch (normalizeDocumentStatus(status)) {
    case 'verified':
      return 'Verificat'
    case 'rejected':
      return 'Respins'
    default:
      return 'În verificare'
  }
}

/**
 * Aceleași trei tonuri ca statusurile din dashboard: verificat = albastru, respins = roșu,
 * în verificare = neutru. Din variabilele temei, ca să se citească și în tema închisă.
 */
export function documentStatusColors(status: string): { color: string; bg: string } {
  switch (normalizeDocumentStatus(status)) {
    case 'verified':
      return { color: 'var(--accent)', bg: 'var(--accent-wash)' }
    case 'rejected':
      return { color: 'var(--neg)', bg: 'var(--neg-wash)' }
    default:
      return { color: 'var(--ink-2)', bg: 'var(--surface-2)' }
  }
}
