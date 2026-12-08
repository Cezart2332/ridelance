import { useState } from 'react'

import { Button, Note } from '../../../../components/dashboard/pfa-ui'

import { accountingApi } from '../../api/accountingApi'
import { formatDate } from '../../format'
import { ConfirmDialog, ErrorBlock, LoadingBlock } from '../components'
import { errorMessage, useApi } from '../useApi'
import { startAnafAuthorization, useAnafReturnNotice } from './anafReturn'
import { PageTitle, Panel, StatusPill } from './parts'
import { SpvAppCard } from './SpvAppCard'
import type { Cell } from './status'

/**
 * „ANAF” (doar admin): conexiunile globale, nu ale unui client. Contul ANAF pentru e-Factura
 * (OAuth cu certificatul împuternicitului) și aplicația desktop SPV cu cheile ei.
 */
export function AnafAdminView() {
  useAnafReturnNotice()

  return (
    <div className="ac-stack ac-stack--lg">
      <PageTitle>ANAF</PageTitle>
      <div className="ac-split">
        <AnafAccountCard />
        <SpvAppCard />
      </div>
    </div>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="ac-kv">
      <span>{label}</span>
      <span>{children}</span>
    </div>
  )
}

/** Contul ANAF pentru e-Factura: unul singur, folosit pentru toți clienții. */
function AnafAccountCard() {
  const state = useApi(() => accountingApi.anaf.connection(), [])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [disconnecting, setDisconnecting] = useState(false)

  if (state.error && !state.data) return <ErrorBlock message={state.error} onRetry={state.reload} />
  if (!state.data) return <LoadingBlock />
  const connection = state.data
  const active = connection.status === 'ACTIVE'
  const cell: Cell = active
    ? { tone: 'green', label: 'Conectat' }
    : connection.status === 'EXPIRED'
      ? { tone: 'red', label: 'Expirat' }
      : { tone: 'gray', label: 'Neconectat' }

  const connect = async () => {
    setBusy(true)
    setError(null)
    try {
      await startAnafAuthorization(accountingApi.anaf.start)
    } catch (connectError) {
      setError(errorMessage(connectError))
      setBusy(false)
    }
  }

  return (
    <Panel style={{ padding: '16px 20px' }}>
      <div className="ac-row ac-row--between" style={{ marginBottom: 8 }}>
        <h2 className="ac-cardtitle">Cont ANAF · e-Factura</h2>
        <StatusPill cell={cell} />
      </div>
      {!connection.configured && <Note tone="warn">Conexiunea ANAF nu e configurată pe server.</Note>}
      {connection.connectedBy && <Row label="Conectat de">{connection.connectedBy}</Row>}
      {active && <Row label="Valabil până la">{formatDate(connection.refreshExpiresAtUtc)}</Row>}
      {connection.lastError && <Note tone="warn">{connection.lastError}</Note>}
      {error && <Note tone="neg">{error}</Note>}
      {connection.configured && (
        <div className="ac-row" style={{ paddingTop: 12 }}>
          {active ? (
            <Button onClick={() => setDisconnecting(true)}>Deconectează</Button>
          ) : (
            <Button variant="ink" disabled={busy} onClick={() => void connect()}>
              {busy ? 'Se deschide ANAF…' : connection.status === 'EXPIRED' ? 'Reconectează' : 'Conectează contul ANAF'}
            </Button>
          )}
        </div>
      )}

      <ConfirmDialog
        open={disconnecting}
        title="Deconectează contul ANAF"
        message="Sincronizarea e-Factura se oprește pentru toți clienții până la o nouă conectare."
        confirmLabel="Deconectează"
        onClose={() => setDisconnecting(false)}
        onConfirm={async () => {
          await accountingApi.anaf.disconnect()
          state.reload()
        }}
      />
    </Panel>
  )
}
