import { useEffect, useState } from 'react'
import { LuRefreshCw } from 'react-icons/lu'

import { boltService, type BoltIntegrationDto } from '../../../../services/bolt.service'
import { getErrorMessage } from '../../../../utils/errorHandler'
import { Button, Card, Field, Input, Note, Skeleton, Status } from '../../pfa-ui'
import { PlatformAccounts } from './PlatformAccounts'

/**
 * Bolt: conexiunea API (Client ID și Secret din Bolt Fleet), sincronizarea și conturile.
 * Câmpurile de credențiale pornesc goale: masca primită de la server nu se trimite înapoi.
 */
export function BoltTab() {
  const [integration, setIntegration] = useState<BoltIntegrationDto | null>(null)
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false)
  const [clientId, setClientId] = useState('')
  const [clientSecret, setClientSecret] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = () =>
    boltService
      .getIntegration()
      .then(setIntegration)
      .catch(() => setError('Nu s-au putut încărca datele Bolt.'))
      .finally(() => setLoading(false))

  useEffect(() => {
    void load()
  }, [])

  const connect = async () => {
    if (!clientId || !clientSecret) {
      setError('Introdu Client ID și Client Secret.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await boltService.configureIntegration(clientId, clientSecret)
      await load()
      setEditing(false)
      setClientId('')
      setClientSecret('')
    } catch (err) {
      setError(getErrorMessage(err, 'Autentificarea cu Bolt nu a reușit. Verifică datele.'))
    } finally {
      setBusy(false)
    }
  }

  const sync = async () => {
    setBusy(true)
    setError(null)
    try {
      await boltService.syncOrders()
      await load()
    } catch {
      setError('Sincronizarea Bolt nu a reușit.')
    } finally {
      setBusy(false)
    }
  }

  const connected = integration?.isConnected ?? false
  const showForm = !integration || !connected || editing || Boolean(integration.errorMessage)
  const status = !integration ? { label: 'Neconectat', tone: 'neutral' as const } : connected && !integration.errorMessage ? { label: 'Conectat', tone: 'pos' as const } : { label: 'Reconectează', tone: 'warn' as const }

  return (
    <>
      {loading ? (
        <Skeleton h={120} r={14} />
      ) : (
        <Card
          title="Bolt Fleet API"
          meta={
            integration?.lastFetchedAtUtc
              ? `Sincronizat ${new Date(integration.lastFetchedAtUtc).toLocaleString('ro-RO', { dateStyle: 'medium', timeStyle: 'short' })}`
              : integration
                ? 'Prima sincronizare urmează'
                : undefined
          }
          aside={
            <div className="p-row" style={{ gap: 8 }}>
              <Status tone={status.tone}>{status.label}</Status>
              {connected && !showForm && (
                <>
                  <Button size="sm" icon={LuRefreshCw} loading={busy} onClick={() => void sync()}>
                    Sincronizează
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
                    Schimbă cheile
                  </Button>
                </>
              )}
            </div>
          }
        >
          {(error || integration?.errorMessage) && (
            <div style={{ marginBottom: showForm ? 14 : 0 }}>
              <Note tone={error ? 'neg' : 'warn'}>{error ?? 'Sincronizarea Bolt a raportat o eroare. Reconectează contul.'}</Note>
            </div>
          )}
          {showForm ? (
            <form
              className="p-stack p-stack--sm"
              style={{ maxWidth: 560 }}
              onSubmit={(event) => {
                event.preventDefault()
                void connect()
              }}
            >
              <div className="p-fields">
                <Field label="Client ID" hint={integration ? `Salvat: ${integration.clientIdMasked}` : undefined}>
                  <Input value={clientId} autoComplete="off" onChange={(e) => setClientId(e.target.value)} />
                </Field>
                <Field label="Client Secret">
                  <Input type="password" value={clientSecret} autoComplete="new-password" onChange={(e) => setClientSecret(e.target.value)} />
                </Field>
              </div>
              <div className="p-row" style={{ gap: 8 }}>
                <Button type="submit" variant="primary" loading={busy}>
                  {integration ? 'Reconectează' : 'Conectează Bolt'}
                </Button>
                {editing && (
                  <Button variant="ghost" onClick={() => setEditing(false)}>
                    Renunță
                  </Button>
                )}
              </div>
            </form>
          ) : (
            integration?.companyName && <div className="p-small p-muted">{integration.companyName}</div>
          )}
        </Card>
      )}
      <PlatformAccounts provider="Bolt" />
    </>
  )
}
