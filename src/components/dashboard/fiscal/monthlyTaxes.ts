import type { ClientDeclarationState } from '../../../services/clientDeclarations.service'
import type { MonthlyTaxAmount } from '../../../services/estimatedTaxes.service'

/** Aceleași cuvinte ca în tabelul „Declarații”. */
const STATE: Record<ClientDeclarationState, { text: string; tone: 'pos' | 'accent' | 'warn' | 'muted' }> = {
  CONFIRMED_BY_ANAF: { text: 'Confirmată ANAF', tone: 'pos' },
  SUBMITTED: { text: 'Depusă', tone: 'accent' },
  IN_PREPARATION: { text: 'Declarație în pregătire', tone: 'muted' },
  WITH_ACCOUNTANT: { text: 'La contabil', tone: 'warn' },
}

/** Suma vine din declarația sau rapoartele lunii, nu din estimare. */
export function isRealTax(tax: MonthlyTaxAmount): boolean {
  return tax.source === 'DECLARATION' || tax.source === 'REPORT'
}

/** Eticheta de sub sumă: de unde vine. `null` = nu există sumă. */
export function monthlyTaxLabel(tax: MonthlyTaxAmount) {
  switch (tax.source) {
    case 'DECLARATION':
      return STATE[tax.state ?? 'IN_PREPARATION']
    case 'REPORT':
      return { text: 'Din rapoarte', tone: 'muted' as const }
    case 'ESTIMATE':
      return { text: 'Estimat', tone: 'subtle' as const }
    default:
      return null
  }
}
