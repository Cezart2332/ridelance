import { useEffect, useState } from 'react'

import { clientAnnualService } from '../../../../../services/clientAnnual.service'
import type { ClientAnnual } from '../../../../../shared/accounting/api/types'
import { getErrorMessage } from '../../../../../utils/errorHandler'
import { Badge, Card, Money, Note, Segmented } from '../../../pfa-ui'

const dateLabel = (value: string) => value.split('-').reverse().join('.')

/**
 * Anul fiscal încheiat (spec declarații F53): „Ai avut alte venituri…?” cu Da/Nu.
 * După generarea D212, sumele anuale și termenul.
 */
export function AnnualQuestion() {
  const year = new Date().getFullYear() - 1
  const [data, setData] = useState<ClientAnnual | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    clientAnnualService.get(year).then(
      (value) => !cancelled && setData(value),
      () => !cancelled && setData(null),
    )
    return () => {
      cancelled = true
    }
  }, [year])

  if (!data) return null

  const answer = async (value: boolean) => {
    setSaving(true)
    setError(null)
    try {
      await clientAnnualService.answerExternalIncome(year, value)
      setData(await clientAnnualService.get(year))
    } catch (failure) {
      setError(getErrorMessage(failure))
    } finally {
      setSaving(false)
    }
  }

  const total = (data.incomeTaxDue ?? 0) + (data.casDue ?? 0) + (data.cassDue ?? 0)
  const current = data.hasExternalIncome === null ? 'none' : data.hasExternalIncome ? 'yes' : 'no'

  return (
    <Card title={`Anul fiscal ${year}`} aside={data.hasExternalIncome === null ? <Badge tone="warn">Răspuns necesar</Badge> : undefined}>
      <div className="p-stack p-stack--sm">
        <div className="p-small">Ai avut alte venituri sau contribuții care nu apar în RIDElance?</div>
        <div style={{ opacity: saving ? 0.6 : 1 }}>
          <Segmented
            label="Alte venituri"
            value={current as 'yes' | 'no' | 'none'}
            options={[
              { value: 'yes', label: 'Da' },
              { value: 'no', label: 'Nu' },
            ]}
            onChange={(value) => !saving && void answer(value === 'yes')}
          />
        </div>
        {error && <Note tone="neg">{error}</Note>}
        {data.hasExternalIncome === true && !data.supplementCompleted && <div className="p-xs p-muted">Contabilul te contactează pentru detalii.</div>}
        {data.d212Status && (
          <div className="p-lines" style={{ marginTop: 6 }}>
            <div>
              <span className="p-muted">Impozit pe venit</span>
              <Money value={data.incomeTaxDue ?? 0} />
            </div>
            <div>
              <span className="p-muted">CAS</span>
              <Money value={data.casDue ?? 0} />
            </div>
            <div>
              <span className="p-muted">CASS</span>
              <Money value={data.cassDue ?? 0} />
            </div>
            <div className="p-lines__total">
              <span>Total{data.dueDate ? ` · până la ${dateLabel(data.dueDate)}` : ''}</span>
              <Money value={total} />
            </div>
          </div>
        )}
      </div>
    </Card>
  )
}
