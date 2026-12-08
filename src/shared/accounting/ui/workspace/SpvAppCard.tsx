import { useState } from 'react'

import { Button, Dialog, Field, Input, Note } from '../../../../components/dashboard/pfa-ui'

import { accountingApi } from '../../api/accountingApi'
import { formatDateTime } from '../../format'
import { ErrorBlock, LoadingBlock } from '../components'
import { errorMessage, useApi } from '../useApi'
import { Panel, StatusPill } from './parts'
import type { Cell } from './status'

const STALE_DAYS = 7

/** Aplicația desktop RIDElance SPV, pentru admin: ultima sincronizare și cheile ei. */
export function SpvAppCard() {
  const state = useApi(() => accountingApi.spv.overview(), [])
  const [creating, setCreating] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Momentul deschiderii: „nesincronizat de 7 zile” nu trebuie să se schimbe la fiecare randare.
  const [openedAt] = useState(() => Date.now())

  if (state.error && !state.data) return <ErrorBlock message={state.error} onRetry={state.reload} />
  if (!state.data) return <LoadingBlock />
  const { keys, lastSuccessAtUtc, lastError, needsAttention } = state.data

  const stale = !lastSuccessAtUtc || openedAt - new Date(lastSuccessAtUtc).getTime() > STALE_DAYS * 86_400_000
  const cell: Cell = keys.length === 0 ? { tone: 'gray', label: 'Neconfigurată' } : stale ? { tone: 'red', label: 'Nesincronizat' } : { tone: 'green', label: 'Activă' }

  const revoke = async (keyId: string) => {
    setBusy(keyId)
    setError(null)
    try {
      await accountingApi.spv.revokeKey(keyId)
      state.reload()
    } catch (revokeError) {
      setError(errorMessage(revokeError))
    } finally {
      setBusy(null)
    }
  }

  return (
    <Panel style={{ padding: '16px 20px' }}>
      <div className="ac-row ac-row--between" style={{ marginBottom: 8 }}>
        <h2 className="ac-cardtitle">Aplicația SPV</h2>
        <StatusPill cell={cell} />
      </div>
      <div className="ac-kv">
        <span>Ultima sincronizare</span>
        <span>{lastSuccessAtUtc ? formatDateTime(lastSuccessAtUtc) : '—'}</span>
      </div>
      {needsAttention > 0 && (
        <div className="ac-kv">
          <span>Mesaje de verificat</span>
          <span style={{ fontWeight: 600 }}>{needsAttention}</span>
        </div>
      )}
      {lastError && <Note tone="warn">{lastError}</Note>}
      {error && <Note tone="neg">{error}</Note>}

      {keys.map((key) => (
        <div key={key.id} className="ac-keyrow">
          <div className="ac-grow">
            <span className="ac-name">{key.name}</span>
            <span className="ac-caption">
              {key.prefix}… · {key.lastUsedAtUtc ? formatDateTime(key.lastUsedAtUtc) : 'nefolosită'}
            </span>
          </div>
          <Button size="sm" variant="danger" disabled={busy !== null} onClick={() => void revoke(key.id)}>
            Revocă
          </Button>
        </div>
      ))}

      <div style={{ paddingTop: 12 }}>
        <Button onClick={() => setCreating(true)}>Cheie nouă</Button>
      </div>

      {creating && (
        <NewKeyDialog
          onClose={() => {
            setCreating(false)
            state.reload()
          }}
        />
      )}
    </Panel>
  )
}

function NewKeyDialog({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState('')
  const [secret, setSecret] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const create = async () => {
    setBusy(true)
    setError(null)
    try {
      setSecret((await accountingApi.spv.createKey(name.trim())).secret)
    } catch (createError) {
      setError(errorMessage(createError))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open
      onClose={busy ? () => undefined : onClose}
      title="Cheie nouă"
      width={600}
      footer={
        secret ? (
          <>
            <Button
              onClick={() => {
                void navigator.clipboard.writeText(secret).then(() => setCopied(true))
              }}
            >
              {copied ? 'Copiată' : 'Copiază'}
            </Button>
            <Button variant="ink" onClick={onClose}>
              Gata
            </Button>
          </>
        ) : (
          <>
            <Button onClick={onClose} disabled={busy}>
              Renunță
            </Button>
            <Button variant="ink" onClick={() => void create()} disabled={busy || !name.trim()}>
              {busy ? 'Se creează…' : 'Creează'}
            </Button>
          </>
        )
      }
    >
      <div className="ac-stack">
        {secret ? (
          <>
            <Note tone="accent">Cheia apare o singură dată. Copiaz-o în aplicația RIDElance SPV.</Note>
            <Input value={secret} readOnly aria-label="Cheia" className="ac-mono" style={{ width: '100%' }} />
          </>
        ) : (
          <Field label="Nume" htmlFor="spv-key-name">
            <Input id="spv-key-name" placeholder="Laptop birou" value={name} onChange={(event) => setName(event.target.value)} autoFocus style={{ width: '100%' }} />
          </Field>
        )}
        {error && <Note tone="neg">{error}</Note>}
      </div>
    </Dialog>
  )
}
