import { useState } from 'react'

import { Button, Dialog } from '../../../../components/dashboard/pfa-ui'

import { accountingApi } from '../../api/accountingApi'
import type { MonthReconciliation, PfaAccountingSummary, ReconciliationControl, ReconciliationControlResult } from '../../api/types'
import { EXPLAINABLE_CONTROLS } from '../../api/types'
import { EMPTY, formatDate, formatMoney, formatPeriod } from '../../format'
import { LEDGER_SOURCE_LABEL, RECONCILIATION_CONTROL_LABEL, RECONCILIATION_STATUS_LABEL } from '../../statusLabels'
import { ConfirmDialog, ErrorBlock, LoadingBlock, ReasonDialog } from '../components'
import { useAccountingNav } from '../navigation'
import { useNotify } from '../notify'
import { useApi } from '../useApi'
import { Panel, StatusPill } from './parts'
import type { Cell } from './status'

function controlCell(control: ReconciliationControlResult): Cell {
  if (!control.applicable) return { tone: 'gray', label: 'Nu e cazul' }
  return control.passed ? { tone: 'green', label: 'OK' } : { tone: 'red', label: 'De rezolvat' }
}

/**
 * Reconcilierea lunii (spec flux contabil §8): controalele surselor, payout-urile cu descompunerea lor,
 * „Închide luna” doar cu toate controalele trecute, și redeschiderea (doar ADMIN, cu motiv).
 */
export function ReconciliationPanel({ summary, period, onChanged }: { summary: PfaAccountingSummary; period: string; onChanged: () => void }) {
  const nav = useAccountingNav()
  const notify = useNotify()
  const reconciliation = useApi(() => accountingApi.periods.reconciliation(summary.id, period), [summary.id, period])
  const [closing, setClosing] = useState(false)
  const [reopening, setReopening] = useState(false)
  const [explaining, setExplaining] = useState<ReconciliationControl | null>(null)
  const [showPayouts, setShowPayouts] = useState(false)
  const [showAll, setShowAll] = useState(false)

  const changed = (message: string) => {
    notify(message, 'success')
    reconciliation.reload()
    onChanged()
  }

  if (reconciliation.error && !reconciliation.data) return <ErrorBlock message={reconciliation.error} onRetry={reconciliation.reload} />
  if (!reconciliation.data) return <LoadingBlock />

  const month: MonthReconciliation = reconciliation.data
  const closed = month.status === 'CLOSED'
  const open = month.controls.filter((control) => control.applicable && !control.passed)
  const visible = showAll ? month.controls : open
  const okCount = month.controls.filter((control) => control.applicable && control.passed).length

  return (
    <Panel>
      <div className="ac-panelbar">
        <h2>Închiderea lunii</h2>
        {month.payouts.length > 0 && (
          <Button size="sm" variant="ghost" onClick={() => setShowPayouts(true)}>
            Payout-uri ({month.payouts.length})
          </Button>
        )}
        {closed ? (
          <>
            <StatusPill cell={{ tone: 'gray', label: 'Închisă' }} />
            {nav.role === 'Admin' && !summary.readOnly && (
              <Button size="sm" variant="ghost" onClick={() => setReopening(true)}>
                Redeschide
              </Button>
            )}
          </>
        ) : (
          !summary.readOnly && (
            <Button size="sm" variant="ink" disabled={!month.canClose} onClick={() => setClosing(true)}>
              Închide luna
            </Button>
          )
        )}
      </div>

      <div>
        {visible.map((control) => (
          <div key={control.control} className="ac-ctl">
            <div className="ac-grow">
              <div className="ac-ctl__label">{RECONCILIATION_CONTROL_LABEL[control.control]}</div>
              {control.applicable && !control.passed && control.detail && <div className="ac-ctl__detail">{control.detail}</div>}
            </div>
            <div className="ac-ctl__aside">
              {!closed && !control.passed && !summary.readOnly && EXPLAINABLE_CONTROLS.includes(control.control) && (
                <Button size="sm" variant="ghost" onClick={() => setExplaining(control.control)}>
                  Explică
                </Button>
              )}
              <StatusPill cell={controlCell(control)} />
            </div>
          </div>
        ))}
        <div className="ac-ctl">
          <span className="ac-grow ac-muted" style={{ fontSize: 13 }}>
            {open.length === 0 ? 'Toate controalele sunt OK' : `${okCount} controale OK`}
          </span>
          <Button size="sm" variant="ghost" onClick={() => setShowAll((value) => !value)}>
            {showAll ? 'Doar problemele' : 'Toate'}
          </Button>
        </div>
      </div>

      <Dialog open={showPayouts} onClose={() => setShowPayouts(false)} title={`Payout-uri ${formatPeriod(period)}`} width={900}>
        <div className="ac-tablewrap">
          <table className="p-table ac-table--dense">
            <thead>
              <tr>
                <th>Payout</th>
                <th className="p-r">Virat</th>
                <th className="p-r">Venit brut</th>
                <th className="p-r">Comision</th>
                <th className="p-r">Diferență</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {month.payouts.map((payout) => (
                <tr key={payout.bankTransactionId}>
                  <td className="ac-nowrap">
                    {LEDGER_SOURCE_LABEL[payout.platform]} · {formatDate(payout.date)}
                  </td>
                  <td className="p-r ac-num">{formatMoney(payout.payout, 'RON')}</td>
                  <td className="p-r ac-num">{payout.gross === null ? EMPTY : formatMoney(payout.gross, 'RON')}</td>
                  <td className="p-r ac-num">{payout.commission === null ? EMPTY : formatMoney(payout.commission, 'RON')}</td>
                  <td className="p-r ac-num">{payout.difference === null ? EMPTY : formatMoney(payout.difference, 'RON')}</td>
                  <td className="ac-nowrap">{RECONCILIATION_STATUS_LABEL[payout.status]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Dialog>

      <ConfirmDialog
        open={closing}
        title={`Închide ${formatPeriod(period)}`}
        message="Tranzacțiile lunii se blochează și se salvează registrele lunii (RJIP și REF). O lună închisă o poate redeschide doar un administrator, cu motiv."
        confirmLabel="Închide luna"
        onClose={() => setClosing(false)}
        onConfirm={async () => {
          await accountingApi.periods.close(summary.id, period)
          changed(`${formatPeriod(period)} a fost închisă.`)
        }}
      />
      <ReasonDialog
        open={explaining !== null}
        title={explaining ? RECONCILIATION_CONTROL_LABEL[explaining] : ''}
        reasonLabel="Explicație"
        onClose={() => setExplaining(null)}
        onSubmit={async (note) => {
          if (!explaining) return
          await accountingApi.periods.explain(summary.id, period, explaining, note)
          changed('Explicația a fost salvată.')
        }}
      />
      <ReasonDialog
        open={reopening}
        title={`Redeschide ${formatPeriod(period)}`}
        reasonLabel="Motivul redeschiderii"
        confirmLabel="Redeschide"
        destructive
        onClose={() => setReopening(false)}
        onSubmit={async (reason) => {
          await accountingApi.periods.reopen(summary.id, period, reason)
          changed(`${formatPeriod(period)} a fost redeschisă.`)
        }}
      />
    </Panel>
  )
}
