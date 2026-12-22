import { useState } from 'react'

import type { EstimatedTaxesColumn, MonthlyTaxAmount, MonthlyTaxes } from '../../../services/estimatedTaxes.service'
import { Button, Money } from '../pfa-ui'
import { isRealTax, monthlyTaxLabel } from './monthlyTaxes'

const MONTHS = ['Ianuarie', 'Februarie', 'Martie', 'Aprilie', 'Mai', 'Iunie', 'Iulie', 'August', 'Septembrie', 'Octombrie', 'Noiembrie', 'Decembrie']
const COLLAPSED = 3

interface Props {
  taxes: MonthlyTaxes
  taxYear: number
  /** Estimarea pe tot anul, sub cumulat; `null` = nu se arată. */
  fullYear: EstimatedTaxesColumn | null
  /** Toate lunile de la început; altfel ultimele trei și butonul „Toate lunile”. */
  expanded: boolean
}

/** Taxele lunare, cea mai nouă lună sus: suma din declarație sau rapoarte pe lunile încheiate, estimarea pe restul. */
export function MonthlyTaxesTable({ taxes, taxYear, fullYear, expanded }: Props) {
  const [all, setAll] = useState(expanded)
  const months = [...taxes.months].reverse()
  const visible = all ? months : months.slice(0, COLLAPSED)

  return (
    <div data-testid="monthly-taxes">
      <div className="p-table-wrap" style={{ margin: '0 -16px' }}>
        <table className="p-table p-table--compact p-taxtable">
          <thead>
            <tr>
              <th className="p-taxtable__title">Lunare</th>
              <th className="p-r">TVA comision</th>
              <th className="p-r">Impozit nerezident</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={row.month} data-month={row.month}>
                <td className="p-muted">{MONTHS[row.month - 1]}</td>
                <td className="p-r" data-tax="vat">
                  <TaxCell tax={row.vat} />
                </td>
                <td className="p-r" data-tax="nonResidentTax">
                  <TaxCell tax={row.nonResidentTax} />
                </td>
              </tr>
            ))}
            <tr className="p-table__total" data-row="monthlyTotal">
              <td>Cumulat {taxYear}</td>
              <td className="p-r">
                <TotalCell total={taxes.vat} />
              </td>
              <td className="p-r">
                <TotalCell total={taxes.nonResidentTax} />
              </td>
            </tr>
            {fullYear && (
              <tr data-row="monthlyFullYear">
                <td className="p-muted">Tot anul, estimat</td>
                <td className="p-r p-muted">{fullYear.vat == null ? '—' : <Money value={fullYear.vat} />}</td>
                <td className="p-r p-muted">{fullYear.nonResidentTax == null ? '—' : <Money value={fullYear.nonResidentTax} />}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {!expanded && months.length > COLLAPSED && (
        <Button size="sm" variant="ghost" aria-expanded={all} onClick={() => setAll((open) => !open)} style={{ marginTop: 8 }}>
          {all ? 'Mai puține luni' : 'Toate lunile'}
        </Button>
      )}
    </div>
  )
}

function TaxCell({ tax }: { tax: MonthlyTaxAmount }) {
  const label = monthlyTaxLabel(tax)
  if (tax.amount == null || !label) return <span className="p-subtle">—</span>
  const real = isRealTax(tax)
  return (
    <>
      <span className={real ? 'p-strong' : 'p-muted'}>
        <Money value={tax.amount} />
      </span>
      <span className={`p-taxtable__source p-${label.tone}`} data-source={tax.source}>
        {label.text}
      </span>
    </>
  )
}

function TotalCell({ total }: { total: MonthlyTaxes['vat'] }) {
  return (
    <>
      <Money value={total.amount} />
      {total.estimated > 0 && (
        <span className="p-taxtable__source p-subtle">
          estimat <Money value={total.estimated} />
        </span>
      )}
    </>
  )
}
