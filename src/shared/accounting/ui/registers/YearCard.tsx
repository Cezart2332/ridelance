import { useState } from 'react'

import { Button } from '../../../../components/dashboard/pfa-ui'

import { accountingApi } from '../../api/accountingApi'
import { formatDateTime } from '../../format'
import { AccountingBadge, ErrorBlock, LoadingBlock, ReasonDialog } from '../components'
import { useAction } from '../notify'
import type { DossierTabProps } from '../pfa/PfaDossierView'
import { downloadBlob, useApi } from '../useApi'

/** Registre §7: „Închide anul”, redeschiderea (Admin, cu motiv) și pachetul anual. */
export function YearCard({ summary, year, onChanged }: DossierTabProps & { year: number; onChanged: () => void }) {
  const { busy, run } = useAction()
  const state = useApi(() => accountingApi.years.get(summary.id, year), [summary.id, year])
  const [reopening, setReopening] = useState(false)
  const data = state.data
  const closed = data?.status === 'CLOSED'

  return (
    <section className="ac-card">
      <div className="ac-stack">
        <div className="ac-row ac-row--between ac-row--lg">
          <div className="ac-row">
            <h2 className="ac-title">Anul {year}</h2>
            {data && <AccountingBadge descriptor={closed ? { label: 'Închis', tone: 'success' } : { label: 'Deschis', tone: 'neutral' }} />}
          </div>
          <div className="ac-row">
            {data && !closed && !summary.readOnly && (
              <Button
                size="sm"
                variant="primary"
                disabled={busy !== null || data.missing.length > 0}
                onClick={() =>
                  run(
                    'close',
                    async () => {
                      await accountingApi.years.close(summary.id, year)
                      state.reload()
                      onChanged()
                    },
                    `Anul ${year} e închis.`,
                  )
                }
              >
                Închide anul
              </Button>
            )}
            {closed && data.hasPackage && (
              <Button
                size="sm"
                disabled={busy !== null}
                onClick={() => run('package', async () => downloadBlob(await accountingApi.years.package(summary.id, year), `RIDElance_Registre_${summary.cui}_${year}.zip`))}
              >
                Pachetul anual
              </Button>
            )}
            {closed && !summary.readOnly && (
              <Button size="sm" variant="ghost" onClick={() => setReopening(true)}>
                Redeschide
              </Button>
            )}
          </div>
        </div>
        {state.error && <ErrorBlock message={state.error} onRetry={state.reload} />}
        {!data && !state.error && <LoadingBlock />}
        {data && !closed && data.missing.length > 0 && (
          <ul className="ac-list">
            {data.missing.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        )}
        {closed && data.closedAt && (
          <p className="ac-text">
            Închis {formatDateTime(data.closedAt)}
            {data.closedBy ? ` · ${data.closedBy.name}` : ''}
          </p>
        )}
      </div>

      <ReasonDialog
        open={reopening}
        title={`Redeschide anul ${year}`}
        reasonLabel="Motivul redeschiderii"
        destructive
        onClose={() => setReopening(false)}
        onSubmit={async (reason) => {
          await accountingApi.years.reopen(summary.id, year, reason)
          state.reload()
          onChanged()
        }}
      />
    </section>
  )
}
