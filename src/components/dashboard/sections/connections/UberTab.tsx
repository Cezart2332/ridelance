import { useState } from 'react'

import { useDashboardSummary } from '../../home/useDashboardData'
import { Card, Note, Skeleton, Status } from '../../pfa-ui'
import { PlatformAccounts } from './PlatformAccounts'

function currentMonth() {
  const now = new Date()
  const iso = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  return { from: iso(new Date(now.getFullYear(), now.getMonth(), 1)), to: iso(new Date(now.getFullYear(), now.getMonth() + 1, 0)) }
}

const dateLabel = (value: string | null | undefined) => (value ? new Date(value).toLocaleDateString('ro-RO', { day: 'numeric', month: 'long', year: 'numeric' }) : '—')

/**
 * Uber nu are API ca Bolt: rapoartele CSV ajung la birou și echipa le importă. Aici se vede doar
 * ce a intrat ultima dată în calcule.
 */
export function UberTab() {
  const [range] = useState(currentMonth)
  const { data, isLoading, error } = useDashboardSummary({ from: range.from, to: range.to, platform: 'all', payment: 'all' })
  const uber = data?.sources.uber

  return (
    <>
      {isLoading ? (
        <Skeleton h={120} r={14} />
      ) : error ? (
        <Note tone="neg">{error}</Note>
      ) : (
        <Card title="Rapoarte Uber" aside={<Status tone={uber?.connected ? 'pos' : 'neutral'}>{uber?.connected ? 'Importate' : 'Fără import'}</Status>}>
          <dl className="p-kv">
            <dt>Ultimul import</dt>
            <dd>{dateLabel(uber?.lastReportAt)}</dd>
            <dt>Perioada acoperită</dt>
            <dd>{uber?.detectedRange ?? '—'}</dd>
          </dl>
        </Card>
      )}
      <PlatformAccounts provider="Uber" />
    </>
  )
}
