import { useState } from 'react'
import { Button, Check, Dialog, Field, Note, Textarea } from '../../../../components/dashboard/pfa-ui'
import { accountingApi } from '../../api/accountingApi'
import type { LedgerEntry } from '../../api/types'
import { formatLei } from '../../format'
import { ErrorBlock, LoadingBlock } from '../components'
import { useAction } from '../notify'
import { useApi } from '../useApi'
import { MonthField } from '../../../../components/common/MonthField'

export function D301PaymentDialog({ entry, onClose, onChanged }: { entry: LedgerEntry; onClose: () => void; onChanged: () => void }) {
  const [period, setPeriod] = useState(entry.accountingPeriod)
  const [confirmed, setConfirmed] = useState(false)
  const [reason, setReason] = useState('Plată D301 verificată în extrasul bancar; TVA nerecuperabil aferent comisioanelor activității.')
  const { busy, run } = useAction()
  // useApi retains previous data while loading; submission checks both the request state and period.
  const declarations = useApi(() => accountingApi.declarations.list(entry.pfaId, period), [entry.pfaId, period])
  const d301 = declarations.data?.find((item) => item.type === 'D301' && item.period === period && item.currentVersionId && item.status !== 'REJECTED')
  const blocked = busy !== null
  return (
    <Dialog
      open
      onClose={blocked ? () => undefined : onClose}
      title="Asociază plata cu D301"
      width={600}
      footer={
        <>
          <Button disabled={blocked} onClick={onClose}>
            Închide
          </Button>
          <Button
            variant="primary"
            disabled={blocked || declarations.loading || !!declarations.error || !d301 || !confirmed || !reason.trim()}
            onClick={() =>
              run(
                'associate',
                async () => {
                  await accountingApi.ledger.associateD301Payment(entry.pfaId, entry.id, { versionId: d301!.currentVersionId!, confirmNonRecoverable: confirmed, reason })
                  onChanged()
                  onClose()
                },
                'Plata D301 a fost asociată și inclusă în cheltuielile deductibile.',
              )
            }
          >
            Asociază plata
          </Button>
        </>
      }
    >
      <div className="ac-stack ac-full">
        <p className="ac-text">
          Plată bancară: {formatLei(Math.abs(entry.amount))}, la {entry.date}. Se păstrează data și suma din bancă.
        </p>
        <MonthField
          label="Luna declarației D301"
          value={period}
          disabled={blocked}
          onChange={(value) => {
            setPeriod(value)
            setConfirmed(false)
          }}
        />
        {declarations.loading ? (
          <LoadingBlock />
        ) : declarations.error ? (
          <ErrorBlock message={declarations.error} onRetry={declarations.reload} />
        ) : d301 ? (
          <p className="ac-text">
            D301 v{d301.currentVersionNo}: {formatLei(Math.round(d301.amount ?? 0))} de plată (rotunjit la leu).
          </p>
        ) : (
          <Note>Nu există o D301 generată pentru luna aleasă. Generează declarația în Fiscalitate, apoi revino.</Note>
        )}
        <Note>
          Declararea taxei nu înregistrează plata. Prin această asociere, plata existentă devine cheltuială deductibilă în anul plății. Impozitul pe
          venit, CAS, CASS și penalitățile se tratează separat. Pentru o plată care include mai multe taxe, verifică defalcarea înainte de asociere.
        </Note>
        <Check checked={confirmed} disabled={blocked} onChange={setConfirmed}>
          Confirm că întreaga plată reprezintă TVA nerecuperabil din D301, aferent comisioanelor deductibile ale activității.
        </Check>
        <Field label="Justificare" htmlFor="d301-reason">
          <Textarea id="d301-reason" rows={2} value={reason} disabled={blocked} onChange={(event) => setReason(event.target.value)} />
        </Field>
      </div>
    </Dialog>
  )
}
