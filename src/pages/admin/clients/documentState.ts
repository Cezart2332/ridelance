import type { DocumentSummary } from '../../../services/document.service'

/**
 * Starea unui document pentru cine îl verifică: `linked` = justifică deja o cheltuială luată în calcul
 * în contabilitate, deci nu mai e de verificat.
 */
export function documentState(doc: DocumentSummary): string {
  const status = doc.status.toLowerCase()
  if (status === 'approved') return 'verified'
  return status === 'pending' && doc.expense?.settled ? 'linked' : status
}
