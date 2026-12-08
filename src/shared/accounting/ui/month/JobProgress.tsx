import { useState } from 'react'

import { Button, Note } from '../../../../components/dashboard/pfa-ui'

import type { Job } from '../../api/types'
import { JOB_STATUS, JOB_TYPE_LABEL } from '../../statusLabels'
import { AccountingBadge } from '../components'

/** Progresul unui job și rezumatul de la final, cu detaliile pe PFA la cerere. */
export function JobProgress({ job, onClose }: { job: Job; onClose: () => void }) {
  const [details, setDetails] = useState(false)
  const done = job.status === 'COMPLETED' || job.status === 'FAILED'
  const percent = job.progress.total ? (job.progress.done / job.progress.total) * 100 : 100
  const items = [...job.errors.map((item) => ({ ...item, error: true })), ...job.results.map((item) => ({ ...item, error: false }))]

  return (
    <div className="ac-stack ac-stack--sm" role="status">
      <div className="ac-row">
        <strong className="ac-subtitle" style={{ fontSize: 13.5 }}>{JOB_TYPE_LABEL[job.type]}</strong>
        <AccountingBadge descriptor={JOB_STATUS[job.status]} />
        <span className="ac-muted ac-num">
          {job.progress.done} / {job.progress.total}
        </span>
      </div>
      {!done && (
        <div className="ac-bar">
          <div className="ac-bar__fill" style={{ width: `${percent}%` }} />
        </div>
      )}
      {done && (
        <Note
          tone={job.errors.length > 0 ? 'warn' : 'pos'}
          actions={
            <>
              {items.length > 0 && (
                <Button size="sm" variant="ghost" onClick={() => setDetails((current) => !current)}>
                  {details ? 'Ascunde' : 'Detalii'}
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={onClose}>
                Închide
              </Button>
            </>
          }
        >
          {job.progress.total === 0
            ? 'Nu era nimic de făcut.'
            : `${job.results.length} ${job.results.length === 1 ? 'reușit' : 'reușite'}${job.errors.length ? `, ${job.errors.length} cu probleme` : ''}.`}
        </Note>
      )}
      {done && details && (
        <div style={{ maxHeight: 240, overflowY: 'auto', padding: '0 8px' }}>
          {items.map((item, index) => (
            <p key={`${item.pfaId}-${index}`} className={`ac-text${item.error ? ' ac-neg' : ''}`}>
              <strong>{item.pfaName ?? 'Job'}</strong>: {item.message}
            </p>
          ))}
        </div>
      )}
    </div>
  )
}
