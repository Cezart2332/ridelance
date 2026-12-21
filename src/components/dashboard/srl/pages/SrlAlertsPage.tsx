import { useState } from 'react'

import { Card, Page, PageHeader, Segmented, Stat, Stats } from '../../pfa-ui'
import type { AttentionSeverity } from '../../../../services/srlHome.service'
import { AttentionList } from '../AttentionList'
import { useSrlHome } from '../data/useFleet'
import { PageError, PageLoading } from '../parts'

const TITLE = 'Alerte și expirări'
type Filter = 'all' | AttentionSeverity

/** Tot ce cere o acțiune: acte care expiră, returnări, service. Pragurile le decide serverul. */
export function SrlAlertsPage() {
  const { data, error, reload } = useSrlHome()
  const [filter, setFilter] = useState<Filter>('all')

  if (error && !data) return <PageError title={TITLE} message={error} onRetry={reload} />
  if (!data) return <PageLoading title={TITLE} />

  const count = (severity: AttentionSeverity) => data.attention.filter((item) => item.severity === severity).length
  const items = data.attention.filter((item) => filter === 'all' || item.severity === filter)

  return (
    <Page>
      <PageHeader title={TITLE} />
      <Stats cols={3}>
        <Stat label="Urgente" value={<span className={count('danger') > 0 ? 'p-neg' : undefined}>{count('danger')}</span>} />
        <Stat label="Documente care expiră" value={data.documentsExpiringSoon} />
        <Stat label="Service programat" value={data.scheduledMaintenance} />
      </Stats>
      <Card flush bare>
        <div className="p-tablebar p-tablebar--pad">
          <Segmented<Filter>
            label="Tip"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'Toate' },
              { value: 'danger', label: 'Urgente' },
              { value: 'warning', label: 'Curând' },
              { value: 'info', label: 'Informări' },
            ]}
          />
        </div>
        <AttentionList items={items} empty={filter === 'all' ? 'Flota e în regulă' : 'Nicio alertă aici'} />
      </Card>
    </Page>
  )
}
