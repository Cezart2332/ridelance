import type { EstimatedTaxesColumn } from '../../services/estimatedTaxes.service'
import { formatLei, formatWholeLei } from './texts'
import '../accounting/ui/accounting.css'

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
    <div>
      <table className="ac-taxcols" data-testid="tax-columns">
        <thead>
          <tr>
            <th aria-label="Componentă" />
            <th scope="col">Până azi</th>
            <th scope="col">Tot anul, în același ritm</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map(({ key, label, negative, strong }) => (
            <tr key={key} data-row={key} className={strong ? 'is-strong' : undefined}>
              <th scope="row">{label}</th>
              <td>{cell(toDate, key, negative)}</td>
              <td>{cell(fullYear, key, negative)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {toDate.cassMinimumBase !== null && (
        <p className="ac-text" style={{ marginTop: 8 }}>
          CASS are un minim: 10% din {formatWholeLei(toDate.cassMinimumBase)} (6 salarii minime), oricât de puțin ai câștigat.
        </p>
      )}
    </div>
  )
}
