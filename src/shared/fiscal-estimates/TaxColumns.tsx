import { Box, Typography } from '@mui/material'

import type { EstimatedTaxesColumn } from '../../services/estimatedTaxes.service'
import { formatLei, formatWholeLei } from './texts'

type AmountKey = Exclude<keyof EstimatedTaxesColumn, 'cassMinimumBase'>

const ROWS: { key: AmountKey; label: string; negative?: boolean; strong?: boolean }[] = [
  { key: 'income', label: 'Încasări brute' },
  { key: 'expenses', label: 'Comision și cheltuieli', negative: true },
  { key: 'net', label: 'Net', strong: true },
  { key: 'cass', label: 'CASS (sănătate)' },
  { key: 'cas', label: 'CAS (pensie)' },
  { key: 'incomeTax', label: 'Impozit pe venit' },
  { key: 'vat', label: 'TVA pe comision · lunar' },
  { key: 'nonResidentTax', label: 'Impozit nerezident Bolt' },
  { key: 'total', label: 'Total taxe', strong: true },
]

/**
 * De la încasări la taxe, pe două coloane: ce s-a încasat până azi și anul întreg, dacă PFA-ul lucrează
 * la fel până la 31 decembrie. Sumele vin gata calculate din backend.
 */
export function TaxColumns({ toDate, fullYear }: { toDate: EstimatedTaxesColumn; fullYear: EstimatedTaxesColumn }) {
  const cell = (column: EstimatedTaxesColumn, key: AmountKey, negative?: boolean) => {
    const value = column[key]
    if (value == null) return '—'
    return `${negative && value > 0 ? '−' : ''}${formatLei(value)}`
  }

  return (
    <Box sx={{ mt: 2 }}>
      <Box component="table" data-testid="tax-columns" sx={{ width: '100%', borderCollapse: 'collapse', '& th, & td': { py: 0.75, textAlign: 'right', fontSize: { xs: '0.8rem', sm: '0.875rem' }, fontVariantNumeric: 'tabular-nums' }, '& th:first-of-type': { textAlign: 'left', pr: 1 } }}>
        <thead>
          <tr>
            <Box component="th" aria-label="Componentă" />
            <Box component="th" scope="col" sx={{ color: 'text.secondary', fontWeight: 700 }}>Până azi</Box>
            <Box component="th" scope="col" sx={{ color: 'text.secondary', fontWeight: 700, pl: 1 }}>Tot anul, în același ritm</Box>
          </tr>
        </thead>
        <tbody>
          {ROWS.map(({ key, label, negative, strong }) => (
            <Box component="tr" key={key} data-row={key} sx={{ borderTop: '1px solid', borderColor: 'divider' }}>
              <Box component="th" scope="row" sx={{ color: strong ? 'text.primary' : 'text.secondary', fontWeight: strong ? 700 : 400 }}>{label}</Box>
              <Box component="td" sx={{ fontWeight: strong ? 800 : 600, whiteSpace: 'nowrap' }}>{cell(toDate, key, negative)}</Box>
              <Box component="td" sx={{ fontWeight: strong ? 800 : 600, whiteSpace: 'nowrap', pl: 1 }}>{cell(fullYear, key, negative)}</Box>
            </Box>
          ))}
        </tbody>
      </Box>
      {toDate.cassMinimumBase !== null && (
        <Typography variant="body2" sx={{ color: 'text.secondary', mt: 1 }}>
          CASS are un minim: 10% din {formatWholeLei(toDate.cassMinimumBase)} (6 salarii minime), oricât de puțin ai câștigat.
        </Typography>
      )}
    </Box>
  )
}
