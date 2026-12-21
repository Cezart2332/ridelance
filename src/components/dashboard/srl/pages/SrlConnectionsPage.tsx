import { useCallback, useEffect, useState } from 'react'
import { LuCreditCard, LuLandmark, LuMail, LuReceipt } from 'react-icons/lu'

import { BankActivityPanel } from '../../../banking/BankActivityPanel'
import { BankConnectPanel } from '../../../banking/BankConnectPanel'
import { SRL_PATHS } from '../../../../config/srlNavigation'
import { bankService, type BankConnectionDto } from '../../../../services/bank.service'
import { Badge, Button, Card, Dialog, Field, Input, Note, Page, PageHeader, type Tone } from '../../pfa-ui'
import { IS_SAMPLE } from '../data/sampleMode'
import { Lines, PageError, PageLoading } from '../parts'
import {
  connectionsService,
  type Integration,
  type IntegrationProvider,
  type IntegrationStatus,
} from '../../../../services/connections.service'
import { usePendingBackend } from '../pendingBackendContext'

/**
 * Conexiunile SRL (spec §3.4): banca, ca grid de carduri.
 * eldrive a ieșit din conexiuni: pentru SRL e doar un beneficiu anunțat, în tabul Beneficii.
 *
 * Restul integrărilor din PFA (Bolt, Uber) nu apar aici. Nu sunt șterse din cod — pur și simplu
 * nu sunt în configul de mai jos, care e locul unde se adaugă înapoi când vor fi cerute.
 */

const PROVIDER_COPY: Record<
  IntegrationProvider,
  { name: string; purpose: string; connectLabel: string; fields: { name: string; label: string; type?: string }[] }
> = {
  Bank: {
    name: 'Bancă',
    purpose: 'Tranzacțiile se citesc automat, fără extras încărcat manual.',
    connectLabel: 'Conectează banca',
    fields: [{ name: 'iban', label: 'IBAN' }],
  },
  Eldrive: {
    name: 'eldrive',
    purpose: 'Sesiunile de încărcare intră în costurile flotei, iar stațiile apar pe hartă.',
    connectLabel: 'Conectează eldrive',
    fields: [
      { name: 'email', label: 'Email cont eldrive', type: 'email' },
      { name: 'cardId', label: 'Card / RFID' },
    ],
  },
}

/** Cele patru stări din §3.4, traduse în tonurile kitului. */
const STATUS_PRESENTATION: Record<IntegrationStatus, { label: string; tone: Tone }> = {
  disconnected: { label: 'Neconectat', tone: 'neutral' },
  connected: { label: 'Conectat', tone: 'pos' },
  expiring: { label: 'Expiră curând', tone: 'warn' },
  error: { label: 'Eroare', tone: 'neg' },
}

function formatDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('ro-RO', { day: '2-digit', month: 'short', year: 'numeric' })
}

function formatDateTime(iso: string | null): string {
  if (!iso) return 'niciodată'
  return new Date(iso).toLocaleString('ro-RO', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function SrlConnectionsPage() {
  const [data, setData] = useState<Integration[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [dialogFor, setDialogFor] = useState<IntegrationProvider | null>(null)

  useEffect(() => {
    let cancelled = false

    connectionsService
      .getAll()
      .then((integrations) => {
        if (!cancelled) setData(integrations)
      })
      .catch(() => {
        if (!cancelled) setError('Nu am putut încărca integrările.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  if (loading) return <PageLoading title="Conexiuni" />
  if (error || !data) return <PageError title="Conexiuni" message={error ?? 'Nu am putut încărca integrările.'} onRetry={() => window.location.reload()} />

  return (
    <Page>
      <PageHeader title="Conexiuni" />

      <div className="p-grid p-grid--2">
        {/* eldrive nu mai e conexiune: rămâne doar ca beneficiu „în curând", în tabul Beneficii. */}
        {data
          .filter((integration) => integration.provider === 'Bank')
          .map((integration) => (
            <IntegrationCard key={integration.provider} integration={integration} onConnect={() => setDialogFor(integration.provider)} />
          ))}
        {PLANNED.map((item) => (
          <PlannedCard key={item.name} item={item} />
        ))}
      </div>

      <ConnectDialog provider={dialogFor} onClose={() => setDialogFor(null)} />
    </Page>
  )
}

/** Conexiunile care au interfață, dar nu au încă server. Pe contul real spun „În curând”. */
const PLANNED = [
  { name: 'Plăți online', icon: LuCreditCard, path: SRL_PATHS.payments },
  { name: 'SPV și e-Factura', icon: LuReceipt, path: SRL_PATHS.spv },
  { name: 'Expediere facturi', icon: LuMail, path: SRL_PATHS.invoices },
] as const

function PlannedCard({ item }: { item: (typeof PLANNED)[number] }) {
  return (
    <Card title={item.name} icon={item.icon} aside={IS_SAMPLE ? <Badge tone="pos">Conectat</Badge> : <Badge>În curând</Badge>}>
      <div className="p-conn__foot">
        <Button to={item.path}>{IS_SAMPLE ? 'Gestionează' : 'Vezi'}</Button>
      </div>
    </Card>
  )
}

function IntegrationCard({ integration, onConnect }: { integration: Integration; onConnect: () => void }) {
  const copy = PROVIDER_COPY[integration.provider]
  const presentation = STATUS_PRESENTATION[integration.status]
  const isConnected = integration.status !== 'disconnected'

  return (
    <Card title={copy.name} icon={LuLandmark} aside={<Badge tone={presentation.tone}>{presentation.label}</Badge>}>
      <div className="p-stack" style={{ gap: 14 }}>
        {integration.errorMessage && <Note tone="neg">{integration.errorMessage}</Note>}

        {isConnected && (
          <Lines
            rows={[
              ...integration.details.map((detail) => [detail.label, detail.value] as const),
              integration.expiresAtUtc ? ['Consimțământ până la', formatDate(integration.expiresAtUtc)] : null,
              ['Ultima sincronizare', formatDateTime(integration.lastSyncAtUtc)],
            ]}
          />
        )}

        {!integration.available && <p className="p-small p-muted">Integrarea nu e disponibilă încă pentru conturile SRL.</p>}

        <div className="p-conn__foot">
          {!isConnected && integration.available && <Button variant="primary" onClick={onConnect}>{copy.connectLabel}</Button>}
          {isConnected && <Button to={SRL_PATHS.bankAccount}>Vezi contul</Button>}
          {integration.status === 'expiring' && (
            <Button variant="primary" onClick={onConnect}>Reînnoiește consimțământul</Button>
          )}
        </div>
      </div>
    </Card>
  )
}

function ConnectDialog({ provider, onClose }: { provider: IntegrationProvider | null; onClose: () => void }) {
  const notifyPending = usePendingBackend()
  const copy = provider ? PROVIDER_COPY[provider] : null
  const [connection, setConnection] = useState<BankConnectionDto | null>(null)

  const loadConnection = useCallback(async () => {
    const data = await bankService.getConnection()
    setConnection(data)
    return data
  }, [])

  useEffect(() => {
    if (provider !== 'Bank') return

    let cancelled = false

    bankService
      .getConnection()
      .then((data) => {
        if (!cancelled) setConnection(data)
      })
      .catch(() => {
        // Panoul de dedesubt oferă conectarea oricum; o citire eșuată nu blochează nimic.
      })

    return () => {
      cancelled = true
    }
  }, [provider])

  // Banca chiar se conectează, spre deosebire de restul integrărilor din pagina asta: dialogul ei
  // are formularul real, nu câmpuri de decor peste un „în curând".
  if (provider === 'Bank') {
    return (
      <Dialog
        open
        onClose={onClose}
        width={900}
        title="Conectează banca"
        footer={
          <Button variant="ghost" onClick={onClose}>
            Închide
          </Button>
        }
      >
        <BankConnectPanel connection={connection} onRefresh={loadConnection} />
        {/* Cu banca legată, dialogul nu mai e doar de conectat: aici se văd mișcările din cont,
            pe aceleași patru trepte de perioadă ca la PFA și la contabil. */}
        {connection?.status === 'Linked' && (
          <div style={{ marginTop: 24 }}>
            <BankActivityPanel />
          </div>
        )}
      </Dialog>
    )
  }

  return (
    <Dialog
      open={provider !== null && copy !== null}
      onClose={onClose}
      width={440}
      title={copy?.connectLabel}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Renunță
          </Button>
          <Button variant="primary"
            onClick={() => {
              notifyPending('Conectarea')
              onClose()
            }}
          >
            Conectează
          </Button>
        </>
      }
    >
      {copy && (
        <div className="p-stack" style={{ gap: 16 }}>
          <p className="p-small p-muted" style={{ margin: 0 }}>
            {copy.purpose}
          </p>
          {copy.fields.map((field) => (
            <Field key={field.name} label={field.label}>
              <Input type={field.type ?? 'text'} />
            </Field>
          ))}
        </div>
      )}
    </Dialog>
  )
}
