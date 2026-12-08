import { useState } from 'react'
import type { CSSProperties } from 'react'

import { Dialog } from '../../../../components/dashboard/pfa-ui'

import { accountingApi } from '../../api/accountingApi'
import type { VatRegistration, VatRegistrationStatus } from '../../api/types'
import { formatDate } from '../../format'
import { EmptyText, ErrorBlock, LoadingBlock } from '../components'
import { useApi } from '../useApi'
import { Avatar, PageTitle, Panel, StatusPill } from './parts'
import { TONES, VAT_STATUS_CELL, type Tone } from './status'
import { VatRegistrationCard } from './VatRegistrationCard'

type Filter = 'ALL' | 'REVIEW' | 'BLOCKED' | 'TO_FILE' | 'FILED' | 'DONE'

const FILTERS: { value: Filter; label: string; tone: Tone | null; statuses: VatRegistrationStatus[] | null }[] = [
  { value: 'ALL', label: 'Toate', tone: null, statuses: null },
  { value: 'REVIEW', label: 'De verificat', tone: 'yellow', statuses: ['GENERATED', 'READY_FOR_REVIEW'] },
  { value: 'BLOCKED', label: 'Blocate', tone: 'red', statuses: ['WAITING_FOR_DATA', 'VALIDATION_FAILED', 'REJECTED'] },
  { value: 'TO_FILE', label: 'De depus', tone: 'blue', statuses: ['APPROVED'] },
  { value: 'FILED', label: 'Depuse', tone: 'blue', statuses: ['SUBMITTED'] },
  { value: 'DONE', label: 'Cod primit', tone: 'green', statuses: ['REGISTERED'] },
]

/** „Cod TVA”: cererile D700 generate din onboarding, verificate și aprobate de contabil. */
export function VatRegistrationsView() {
  const requests = useApi(() => accountingApi.vatRegistrations.list(), [])
  const [filter, setFilter] = useState<Filter>('ALL')
  const [openId, setOpenId] = useState<string | null>(null)
  // Răspunsul acțiunii din dialog, afișat până sosește lista reîncărcată.
  const [latest, setLatest] = useState<VatRegistration | null>(null)

  if (requests.error && !requests.data) return <ErrorBlock message={requests.error} onRetry={requests.reload} />
  if (!requests.data) return <LoadingBlock />

  const rows = requests.data
  const active = FILTERS.find((item) => item.value === filter)!
  const visible = rows.filter((row) => !active.statuses || active.statuses.includes(row.status))
  const opened = latest?.id === openId ? latest : (rows.find((row) => row.id === openId) ?? null)
  const open = (id: string | null) => {
    setLatest(null)
    setOpenId(id)
  }
  const changed = (next: VatRegistration) => {
    setLatest(next)
    requests.reload()
  }

  return (
    <div className="ac-stack ac-stack--lg">
      <PageTitle>Cod TVA</PageTitle>

      <div className="ac-row" role="group" aria-label="Filtru">
        {FILTERS.map((item) => {
          const tone = item.tone ? TONES[item.tone] : null
          const style = tone ? ({ '--f-border': tone.border, '--f-bg': tone.bg, '--f-text': tone.text } as CSSProperties) : undefined
          return (
            <button key={item.value} type="button" className="ac-filter" style={style} aria-pressed={item.value === filter} onClick={() => setFilter(item.value)}>
              {item.label} {rows.filter((row) => !item.statuses || item.statuses.includes(row.status)).length}
            </button>
          )
        })}
      </div>

      <Panel>
        {visible.length === 0 ? (
          <div style={{ padding: '4px 20px' }}>
            <EmptyText>Nicio cerere D700.</EmptyText>
          </div>
        ) : (
          <div className="ac-tablewrap ac-tablewrap--flat">
            <table className="p-table">
              <thead>
                <tr>
                  <th>Client</th>
                  <th className="ac-hide-xs">CUI</th>
                  <th>Stare</th>
                  <th className="ac-hide-sm">Actualizată</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => (
                  <tr
                    key={row.id}
                    className="ac-tr-link"
                    role="link"
                    tabIndex={0}
                    aria-label={`Deschide D700 ${row.clientName}`}
                    onClick={() => open(row.id)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') open(row.id)
                    }}
                  >
                    <td>
                      <span className="ac-person">
                        <Avatar name={row.clientName} size={36} />
                        {row.clientName}
                      </span>
                    </td>
                    <td className="ac-hide-xs">{row.cui ?? '—'}</td>
                    <td>
                      <StatusPill cell={{ ...VAT_STATUS_CELL[row.status], title: row.missingData ?? row.rejectionReason ?? undefined }} />
                    </td>
                    <td className="ac-hide-sm">{formatDate(row.updatedAtUtc)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Dialog open={opened !== null} onClose={() => open(null)} title={opened ? `D700 · ${opened.clientName}` : 'D700'} width={600}>
        {opened && <VatRegistrationCard key={opened.id} request={opened} onChanged={changed} />}
      </Dialog>
    </div>
  )
}
