import type { CompanyPageReviewStatus } from '../../../../../services/company.service'
import { Badge } from '../../../pfa-ui'

/**
 * Verdictul unei pagini, ca etichetă. Într-un singur loc, fiindcă îl citesc și lista, și panoul
 * de verificare: două tabele de culori pentru aceleași patru stări ar ajunge să nu mai coincidă.
 */
const STATUS_STYLE: Record<CompanyPageReviewStatus, { label: string; tone: 'warn' | 'pos' | 'neg' | 'neutral' }> = {
  Pending: { label: 'De verificat', tone: 'warn' },
  Approved: { label: 'Publicată', tone: 'pos' },
  Rejected: { label: 'Refuzată', tone: 'neg' },
  Draft: { label: 'Ciornă goală', tone: 'neutral' },
}

export function statusChip(status: CompanyPageReviewStatus) {
  const style = STATUS_STYLE[status] ?? STATUS_STYLE.Draft
  return <Badge tone={style.tone}>{style.label}</Badge>
}
