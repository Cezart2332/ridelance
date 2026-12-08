import { Fragment, useState } from 'react'
import { LuChevronDown } from 'react-icons/lu'

import { Field, IconButton, Select } from '../../../../components/dashboard/pfa-ui'
import { accountingApi } from '../../api/accountingApi'
import { EMPTY, formatDateTime } from '../../format'
import { EmptyText, ErrorBlock, LoadingBlock } from '../components'
import { useApi } from '../useApi'
import { actionLabel, auditValue, changedFields, entityLabel } from './auditLabels'
import { DateField } from '../../../../components/common/DateField'

/** Tabul „Istoric”: jurnalul de audit al dosarului, cu filtre pe entitate și interval. */
export function AuditTab({ pfaId }: { pfaId: string }) {
  const [entity, setEntity] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const audit = useApi(
    () => accountingApi.pfas.getAudit(pfaId, { entity: entity || undefined, from: from || undefined, to: to || undefined }),
    [pfaId, entity, from, to],
  )
  const all = useApi(() => accountingApi.pfas.getAudit(pfaId), [pfaId])
  const entities = [...new Set((all.data ?? []).map((entry) => entry.entity))].sort()

  return (
    <section className="ac-surface">
      <div className="ac-toolbar">
        <Field label="Entitate">
          <Select
            aria-label="Entitate"
            value={entity}
            onValueChange={setEntity}
            options={[{ value: '', label: 'Toate' }, ...entities.map((item) => ({ value: item, label: entityLabel(item) }))]}
            style={{ width: 'auto', minWidth: 220 }}
          />
        </Field>
        <DateField label="De la" value={from} onChange={(value) => setFrom(value)} />
        <DateField label="Până la" value={to} onChange={(value) => setTo(value)} />
      </div>

      {audit.error && <ErrorBlock message={audit.error} onRetry={audit.reload} />}
      {!audit.data && !audit.error && <LoadingBlock />}
      {audit.data && audit.data.length === 0 && <EmptyText>Nicio modificare înregistrată în intervalul ales.</EmptyText>}
      {audit.data && audit.data.length > 0 && (
        <div className="ac-tablewrap ac-tablewrap--flat">
          <table className="p-table ac-table--dense">
            <thead>
              <tr>
                <th>Când</th>
                <th>Cine</th>
                <th>Ce</th>
                <th>Acțiune</th>
                <th>Motiv</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {audit.data.map((entry) => {
                const fields = changedFields(entry.before, entry.after)
                const expanded = open === entry.id
                return (
                  <Fragment key={entry.id}>
                    <tr>
                      <td className="ac-nowrap">{formatDateTime(entry.at)}</td>
                      <td>{entry.user.name}</td>
                      <td>{entityLabel(entry.entity)}</td>
                      <td>{actionLabel(entry.action)}</td>
                      <td>{entry.reason ?? EMPTY}</td>
                      <td className="p-r">
                        {fields.length > 0 && (
                          <span className="ac-expand" aria-expanded={expanded}>
                            <IconButton
                              size="sm"
                              icon={LuChevronDown}
                              label={expanded ? 'Ascunde detaliile' : 'Arată valorile vechi și noi'}
                              onClick={() => setOpen(expanded ? null : entry.id)}
                            />
                          </span>
                        )}
                      </td>
                    </tr>
                    {expanded && (
                      <tr className="ac-detailrow">
                        <td colSpan={6}>
                          <div className="ac-stack ac-stack--sm">
                            {fields.map((field) => (
                              <p key={field} className="ac-text" style={{ overflowWrap: 'anywhere' }}>
                                <strong>{field}</strong>: {auditValue(entry.before?.[field])} → {auditValue(entry.after?.[field])}
                              </p>
                            ))}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
