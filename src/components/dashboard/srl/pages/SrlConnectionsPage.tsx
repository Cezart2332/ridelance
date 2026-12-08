import { useCallback, useEffect, useState } from 'react'

import { BankActivityPanel } from '../../../banking/BankActivityPanel'
import { BankConnectPanel } from '../../../banking/BankConnectPanel'
import { bankService, type BankConnectionDto } from '../../../../services/bank.service'
import { PARTNER_LOGO } from '../../../../data/partnerLogo'
import eldriveLogo from '../../../../assets/partners/eldrive.png'
import { Button, Dialog, Field, Input, Note, Skeleton } from '../../pfa-ui'
import { PageHeader, Panel, StatusChip } from '../../ui'
import type { StatusTone } from '../../ui'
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

/** Logo-urile providerilor, unde există. Cardul le arată în locul numelui scris. */
const PROVIDER_LOGO: Partial<Record<IntegrationProvider, string>> = {
  Eldrive: eldriveLogo,
}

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

/** Cele patru stări din §3.4, traduse în cele trei tonuri pe care le are `StatusChip`. */
const STATUS_PRESENTATION: Record<IntegrationStatus, { label: string; tone: StatusTone }> = {
  disconnected: { label: 'Neconectat', tone: 'neutral' },
  connected: { label: 'Conectat', tone: 'active' },
  expiring: { label: 'Expiră curând', tone: 'warning' },
  error: { label: 'Eroare', tone: 'error' },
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

  if (loading) {
    return (
      <div className="p-stack p-srlpage" style={{ gap: 20 }}>
        <Skeleton h={72} />
        <div className="p-srl-stats3">
          <Skeleton h={230} />
          <Skeleton h={230} />
          <Skeleton h={230} />
        </div>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="p-srlpage">
        <Note tone="neg">{error ?? 'Nu am putut încărca integrările.'}</Note>
      </div>
    )
  }

  return (
    <div className="p-stack p-srlpage" style={{ gap: 20 }}>
      <PageHeader title="Conexiuni" />

      <div className="p-srl-stats3">
        {/* eldrive nu mai e conexiune: rămâne doar ca beneficiu „în curând", în tabul Beneficii. */}
        {data
          .filter((integration) => integration.provider === 'Bank')
          .map((integration) => (
            <IntegrationCard key={integration.provider} integration={integration} onConnect={() => setDialogFor(integration.provider)} />
          ))}
      </div>

      <ConnectDialog provider={dialogFor} onClose={() => setDialogFor(null)} />
    </div>
  )
}

function IntegrationCard({ integration, onConnect }: { integration: Integration; onConnect: () => void }) {
  const notifyPending = usePendingBackend()
  const copy = PROVIDER_COPY[integration.provider]
  const presentation = STATUS_PRESENTATION[integration.status]
  const isConnected = integration.status !== 'disconnected'

  const logo = PROVIDER_LOGO[integration.provider]

  return (
    // `fill`: fără el corpul panoului nu e coloană flexibilă, iar spațiatorul de dinaintea
    // butoanelor le împingea în afara cardului.
    <Panel fill action={<StatusChip label={presentation.label} tone={presentation.tone} size="sm" outlined />}>
      {/* Identitatea providerului: logo unde există, altfel numele scris. Nu amândouă — ar fi
          aceeași informație de două ori pe un card mic. */}
      {logo ? (
        <img src={logo} alt={copy.name} style={{ ...PARTNER_LOGO.tab, width: 'auto', objectFit: 'contain', display: 'block', marginBottom: 8 }} />
      ) : (
        <div style={{ fontWeight: 800, fontSize: 16, color: 'var(--ink)' }}>{copy.name}</div>
      )}

      <p className="p-small p-muted" style={{ margin: '0 0 14px', lineHeight: 1.5 }}>
        {copy.purpose}
      </p>
      {/* `flex: 1`, nu `height: 100%`: are frați deasupra (logo, descriere), iar 100% din corp
          ar fi însemnat înălțimea întregului card pe lângă ei. */}
      <div className="p-stack" style={{ gap: 13, flex: 1, minHeight: 0 }}>
        {integration.errorMessage && (
          <p className="p-small p-neg" style={{ margin: 0, fontWeight: 600 }}>
            {integration.errorMessage}
          </p>
        )}

        {isConnected && (
          <div className="p-stack" style={{ gap: 7 }}>
            {integration.details.map((detail) => (
              <DetailRow key={detail.label} label={detail.label} value={detail.value} />
            ))}
            {integration.expiresAtUtc && <DetailRow label="Consimțământ până la" value={formatDate(integration.expiresAtUtc)} />}
            <DetailRow label="Ultima sincronizare" value={formatDateTime(integration.lastSyncAtUtc)} />
          </div>
        )}

        <div style={{ flexGrow: 1 }} />

        {!integration.available && <p className="p-xs p-muted" style={{ margin: 0 }}>Integrarea nu e disponibilă încă pentru conturile SRL.</p>}

        <div className="p-row p-row--wrap" style={{ gap: 8 }}>
          {!isConnected && integration.available && <Button variant="primary" onClick={onConnect}>{copy.connectLabel}</Button>}

          {integration.status === 'expiring' && (
            <Button variant="primary" onClick={() => notifyPending('Reînnoirea consimțământului')}>Reînnoiește consimțământul</Button>
          )}

          {isConnected && (
            <Button variant="ghost" onClick={() => notifyPending('Deconectarea')}>
              Deconectează
            </Button>
          )}
        </div>
      </div>
    </Panel>
  )
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="p-row p-row--between" style={{ gap: 12, alignItems: 'baseline' }}>
      <span className="p-xs p-muted" style={{ flexShrink: 0 }}>
        {label}
      </span>
      <span className="p-small" style={{ fontWeight: 700, textAlign: 'right', minWidth: 0 }}>
        {value}
      </span>
    </div>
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
