import { useState } from 'react'

import { Button, Dialog, Field, Input, Note, Select } from '../../../../components/dashboard/pfa-ui'

import { accountingApi } from '../../api/accountingApi'
import type { SpvMessage } from '../../api/types'
import { formatDate, formatDateTime } from '../../format'
import { EmptyText, ErrorBlock, LoadingBlock } from '../components'
import { useNotify } from '../notify'
import { errorMessage, openBlob, useApi } from '../useApi'
import { Panel, StatusPill } from './parts'
import { SPV_FIELD_LABEL, SPV_MESSAGE_CELL, SPV_REQUEST_CELL, SPV_REQUEST_TYPES, spvTypeLabel } from './spv'

/** Mesajele SPV ale clientului (aduse de aplicația desktop) și cererile către SPV. */
export function SpvSection({ pfaId }: { pfaId: string }) {
  const state = useApi(() => accountingApi.spv.forPfa(pfaId), [pfaId])
  const [asking, setAsking] = useState(false)
  const [opening, setOpening] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  if (state.error && !state.data) return <ErrorBlock message={state.error} onRetry={state.reload} />
  if (!state.data) return <LoadingBlock />
  const { messages, requests, lastSyncAtUtc } = state.data

  const open = async (message: SpvMessage) => {
    setOpening(message.id)
    setError(null)
    try {
      openBlob(await accountingApi.spv.getFile(message.id))
      if (!message.read) {
        await accountingApi.spv.markRead(message.id)
        state.reload()
      }
    } catch (openError) {
      setError(errorMessage(openError))
    } finally {
      setOpening(null)
    }
  }

  return (
    <div className="ac-stack" style={{ gap: 12 }}>
      <div className="ac-spvhead">
        <div>
          <h2 className="ac-cardtitle">SPV</h2>
          <span className="ac-muted" style={{ fontSize: 13 }}>
            {lastSyncAtUtc ? formatDateTime(lastSyncAtUtc) : 'nesincronizat'}
          </span>
        </div>
        <Button variant="ink" onClick={() => setAsking(true)}>
          Cere document
        </Button>
      </div>

      {error && <Note tone="neg">{error}</Note>}

      <Panel>
        {messages.length === 0 ? (
          <div style={{ padding: '4px 20px' }}>
            <EmptyText>Niciun mesaj SPV.</EmptyText>
          </div>
        ) : (
          <div className="ac-tablewrap ac-tablewrap--flat">
            <table className="p-table">
              <thead>
                <tr>
                  <th>Mesaj</th>
                  <th className="ac-hide-sm">Data</th>
                  <th>Stare</th>
                  <th className="p-r" />
                </tr>
              </thead>
              <tbody>
                {messages.map((message) => (
                  <tr key={message.id}>
                    <td>
                      <span className="ac-name" style={{ fontWeight: message.read ? 500 : 700 }}>
                        {message.requestType ? spvTypeLabel(message.requestType) : spvTypeLabel(message.type)}
                      </span>
                      <span className="ac-caption" style={{ fontSize: 13, overflowWrap: 'anywhere' }}>
                        {message.note ?? message.details}
                      </span>
                    </td>
                    <td className="ac-hide-sm ac-nowrap">{formatDate(message.createdAtUtc)}</td>
                    <td>
                      <StatusPill cell={SPV_MESSAGE_CELL[message.status]} />
                    </td>
                    <td className="p-r">
                      {message.hasDocument && (
                        <Button size="sm" variant="ghost" disabled={opening !== null} onClick={() => void open(message)}>
                          PDF
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {requests.length > 0 && (
        <Panel>
          {requests.map((request) => (
            <div key={request.id} className="ac-reqrow">
              <div className="ac-grow">
                <span className="ac-name">
                  {spvTypeLabel(request.type)}
                  {Object.values(request.parameters).length > 0 && ` · ${Object.values(request.parameters).join(' ')}`}
                </span>
                <span className="ac-caption" style={{ fontSize: 13 }}>
                  {formatDateTime(request.createdAtUtc)}
                </span>
              </div>
              <StatusPill cell={{ ...SPV_REQUEST_CELL[request.status], title: request.error ?? undefined }} />
            </div>
          ))}
        </Panel>
      )}

      {asking && (
        <RequestDialog
          onClose={() => setAsking(false)}
          onQueued={() => {
            setAsking(false)
            state.reload()
          }}
          pfaId={pfaId}
        />
      )}
    </div>
  )
}

function RequestDialog({ pfaId, onClose, onQueued }: { pfaId: string; onClose: () => void; onQueued: () => void }) {
  const notify = useNotify()
  const now = new Date()
  const [type, setType] = useState(SPV_REQUEST_TYPES[0].type)
  const [values, setValues] = useState<Record<string, string>>({ an: String(now.getFullYear()), luna: String(now.getMonth() || 12) })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fields = SPV_REQUEST_TYPES.find((item) => item.type === type)?.fields ?? []

  const submit = async () => {
    setBusy(true)
    setError(null)
    try {
      await accountingApi.spv.queueRequest(pfaId, type, Object.fromEntries(fields.map((field) => [field, values[field] ?? ''])))
      notify('Cererea pleacă la următoarea trimitere a aplicației SPV.', 'success')
      onQueued()
    } catch (submitError) {
      setError(errorMessage(submitError))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open
      onClose={busy ? () => undefined : onClose}
      title="Cere document"
      width={440}
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>
            Renunță
          </Button>
          <Button variant="primary" onClick={() => void submit()} disabled={busy || fields.some((field) => !values[field]?.trim())}>
            {busy ? 'Se trimite…' : 'Cere'}
          </Button>
        </>
      }
    >
      <div className="ac-stack ac-full">
        <Field label="Document">
          <Select aria-label="Document" value={type} onValueChange={setType} options={SPV_REQUEST_TYPES.map((item) => ({ value: item.type, label: item.label }))} />
        </Field>
        {fields.map((field) => (
          <Field key={field} label={SPV_FIELD_LABEL[field]} htmlFor={`spv-${field}`}>
            <Input id={`spv-${field}`} value={values[field] ?? ''} onChange={(event) => setValues((current) => ({ ...current, [field]: event.target.value }))} />
          </Field>
        ))}
        {error && <Note tone="neg">{error}</Note>}
      </div>
    </Dialog>
  )
}
