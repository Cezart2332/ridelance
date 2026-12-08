import { useState } from 'react'
import { LuLock } from 'react-icons/lu'

import { Button } from '../../../../components/dashboard/pfa-ui'

import { accountingApi } from '../../api/accountingApi'
import type { AccountingPeriod, PfaAccountingSummary } from '../../api/types'
import { EMPTY, formatDateTime, formatPeriod } from '../../format'
import { ACCOUNTING_PERIOD_STATUS } from '../../statusLabels'
import { AccountingBadge, ConfirmDialog, ErrorBlock, LoadingBlock } from '../components'
import { useNotify } from '../notify'
import { useApi } from '../useApi'

/** F6: perioadele contabile lunare, cu „Închide luna” (confirmare). O lună închisă blochează rândurile. */
export function PeriodsPanel({ summary, onChanged }: { summary: PfaAccountingSummary; onChanged: () => void }) {
  const notify = useNotify()
  const periods = useApi(() => accountingApi.periods.list(summary.id), [summary.id])
  const [closing, setClosing] = useState<AccountingPeriod | null>(null)

  const closePeriod = async (target: AccountingPeriod | null) => {
    if (!target) return
    await accountingApi.periods.close(summary.id, target.period)
    notify(`${formatPeriod(target.period)} a fost închisă.`, 'success')
    periods.reload()
    onChanged()
  }

  return (
    <section className="ac-card">
      <div className="ac-card__head">
        <h2 className="ac-title">Perioade contabile</h2>
      </div>
      {periods.error && <ErrorBlock message={periods.error} onRetry={periods.reload} />}
      {!periods.data && !periods.error && <LoadingBlock />}
      {periods.data && (
        <div className="ac-tablewrap ac-tablewrap--flat" style={{ maxHeight: 360 }}>
          <table className="p-table ac-table--dense ac-sticky">
            <thead>
              <tr>
                <th>Luna</th>
                <th>Status</th>
                <th>Închisă</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {periods.data.map((period) => (
                <tr key={period.period}>
                  <td>
                    <span className="ac-lockcell">
                      {period.status === 'CLOSED' && <LuLock aria-hidden />}
                      {formatPeriod(period.period)}
                    </span>
                  </td>
                  <td>
                    <AccountingBadge descriptor={ACCOUNTING_PERIOD_STATUS[period.status]} />
                  </td>
                  <td>{period.closedAt ? `${formatDateTime(period.closedAt)} · ${period.closedBy?.name ?? ''}` : EMPTY}</td>
                  <td className="p-r">
                    {period.status === 'OPEN' && !summary.readOnly && (
                      <span title={period.canClose ? undefined : (period.blockers ?? []).join(' ')}>
                        <Button size="sm" variant="ghost" disabled={!period.canClose} onClick={() => setClosing(period)}>
                          Închide luna
                        </Button>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ConfirmDialog
        open={closing !== null}
        title={closing ? `Închide ${formatPeriod(closing.period)}` : ''}
        message="Luna se închide doar cu toate controalele reconcilierii trecute. Tranzacțiile ei devin blocate, iar importurile care ar cădea în ea intră la verificare. O lună închisă o poate redeschide doar un administrator, cu motiv."
        confirmLabel="Închide luna"
        onClose={() => setClosing(null)}
        onConfirm={() => closePeriod(closing)}
      />
    </section>
  )
}
