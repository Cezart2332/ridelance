import { useState } from 'react'

import { Button, Note, Spinner } from '../../../../components/dashboard/pfa-ui'

import { accountingApi } from '../../api/accountingApi'
import type { VatRegistration, VatRegistrationFileKind } from '../../api/types'
import { formatDate, formatPeriod } from '../../format'
import { FilePick, ReasonDialog, TextInput } from '../components'
import { downloadBlob, errorMessage, openBlob, useApi } from '../useApi'
import { StatusPill } from './parts'
import { VAT_STATUS_CELL } from './status'
import { DateField } from '../../../../components/common/DateField'

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="ac-kv">
      <span>{label}</span>
      <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{children}</span>
    </div>
  )
}

/**
 * Cererea D700 a unui client: datele, fișierele și pasul următor. Același card în secțiunea
 * „Cod TVA” a contabilului și în profilul de onboarding din admin.
 */
export function VatRegistrationCard({ request, onChanged }: { request: VatRegistration; onChanged: (next: VatRegistration) => void }) {
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [rejecting, setRejecting] = useState(false)
  const [registering, setRegistering] = useState(false)

  const run = async (key: string, action: () => Promise<VatRegistration | void>) => {
    setBusy(key)
    setError(null)
    try {
      const next = await action()
      if (next) onChanged(next)
    } catch (actionError) {
      setError(errorMessage(actionError))
    } finally {
      setBusy(null)
    }
  }

  const file = (kind: VatRegistrationFileKind) =>
    run(kind, async () => {
      const blob = await accountingApi.vatRegistrations.getFile(request.id, kind)
      if (kind === 'xml') downloadBlob(blob, `D700_${request.cui ?? ''}_${request.period}.xml`)
      else openBlob(blob)
    })

  const button = (key: string, label: string, action: () => Promise<VatRegistration | void>, primary = false) => (
    <Button key={key} variant={primary ? 'ink' : 'secondary'} disabled={busy !== null} onClick={() => void run(key, action)}>
      {busy === key ? 'Se lucrează…' : label}
    </Button>
  )

  const regenerate = () => accountingApi.vatRegistrations.generate(request.pfaId)
  const actions: React.ReactNode[] = []
  switch (request.status) {
    case 'WAITING_FOR_DATA':
    case 'REJECTED':
      actions.push(button('generate', 'Generează din nou', regenerate, true))
      break
    case 'GENERATED':
      actions.push(button('validate', 'Verifică la ANAF', () => accountingApi.vatRegistrations.validate(request.id), true))
      break
    case 'VALIDATION_FAILED':
      actions.push(button('validate', 'Verifică din nou', () => accountingApi.vatRegistrations.validate(request.id), true))
      actions.push(button('generate', 'Generează din nou', regenerate))
      break
    case 'READY_FOR_REVIEW':
      actions.push(button('approve', 'Aprobă', () => accountingApi.vatRegistrations.transition(request.id, 'APPROVED'), true))
      actions.push(
        <Button key="reject" variant="danger" disabled={busy !== null} onClick={() => setRejecting(true)}>
          Respinge
        </Button>,
      )
      break
    case 'APPROVED':
      actions.push(button('submit', 'Marchează depusă', () => accountingApi.vatRegistrations.transition(request.id, 'SUBMITTED'), true))
      actions.push(
        <Button key="reject" variant="danger" disabled={busy !== null} onClick={() => setRejecting(true)}>
          Respinge
        </Button>,
      )
      break
    case 'SUBMITTED':
      actions.push(
        <Button key="code" variant="ink" disabled={busy !== null} onClick={() => setRegistering(true)}>
          Cod primit
        </Button>,
      )
      break
    default:
      break
  }

  return (
    <div className="ac-stack">
      <div className="ac-row ac-row--between">
        <h3 className="ac-cardtitle">D700 · cod TVA art. 317</h3>
        <StatusPill cell={VAT_STATUS_CELL[request.status]} />
      </div>

      {request.missingData && <Note tone="warn">{request.missingData}</Note>}
      {request.status === 'VALIDATION_FAILED' && request.errors.length > 0 && (
        <Note tone="neg">
          {request.errors.map((message) => (
            <div key={message}>{message}</div>
          ))}
        </Note>
      )}
      {request.status === 'REJECTED' && request.rejectionReason && <Note tone="neg">{request.rejectionReason}</Note>}

      <div>
        <Row label="Client">{request.clientName}</Row>
        <Row label="CUI">{request.cui ?? '—'}</Row>
        <Row label="Luna cererii">{formatPeriod(request.period)}</Row>
        {request.vatCode && (
          <Row label="Cod TVA">
            {request.vatCode}
            {request.vatCodeValidFrom && `, din ${formatDate(request.vatCodeValidFrom)}`}
          </Row>
        )}
      </div>

      {(request.hasPdf || request.hasXml || request.hasCertificate) && (
        <div className="ac-row">
          {request.hasPdf && (
            <Button variant="ghost" disabled={busy !== null} onClick={() => void file('pdf')}>
              {busy === 'pdf' ? 'Se deschide…' : 'PDF'}
            </Button>
          )}
          {request.hasXml && (
            <Button variant="ghost" disabled={busy !== null} onClick={() => void file('xml')}>
              XML
            </Button>
          )}
          {request.hasCertificate && (
            <Button variant="ghost" disabled={busy !== null} onClick={() => void file('certificate')}>
              Certificat
            </Button>
          )}
        </div>
      )}

      {error && <Note tone="neg">{error}</Note>}
      {actions.length > 0 && <div className="ac-row">{actions}</div>}

      <ReasonDialog
        open={rejecting}
        title="Respinge D700"
        reasonLabel="Motivul"
        confirmLabel="Respinge"
        destructive
        onClose={() => setRejecting(false)}
        onSubmit={async (reason) => onChanged(await accountingApi.vatRegistrations.transition(request.id, 'REJECTED', reason))}
      />
      {registering && <VatCodeDialog request={request} onClose={() => setRegistering(false)} onSaved={onChanged} />}
    </div>
  )
}

/** Codul primit de la ANAF: ajunge în setările contabile și în profilul fiscal. */
function VatCodeDialog({ request, onClose, onSaved }: { request: VatRegistration; onClose: () => void; onSaved: (next: VatRegistration) => void }) {
  const [vatCode, setVatCode] = useState(request.cui ? `RO${request.cui}` : 'RO')
  const [validFrom, setValidFrom] = useState(new Date().toISOString().slice(0, 10))
  const [certificate, setCertificate] = useState<File | null>(null)

  return (
    <ReasonDialog
      open
      title="Cod primit"
      confirmLabel="Salvează"
      requireReason={false}
      showReason={false}
      canSubmit={vatCode.trim().length > 2 && validFrom.length === 10}
      onClose={onClose}
      onSubmit={async () =>
        onSaved(await accountingApi.vatRegistrations.registerCode(request.id, { vatCode: vatCode.trim(), validFrom, file: certificate ?? undefined }))
      }
    >
      <TextInput label="Cod TVA" value={vatCode} onChange={setVatCode} />
      <DateField label="Valabil de la" value={validFrom} onChange={(value) => setValidFrom(value)} fullWidth />
      <FilePick label="Certificat (PDF)" file={certificate} accept="application/pdf,image/*" onPick={setCertificate} />
    </ReasonDialog>
  )
}

/**
 * D700 în profilul de onboarding al unui client care a răspuns „Nu” la TVA intracomunitar:
 * cererea generată automat sau, dacă lipsește, butonul care o generează.
 */
export function VatRegistrationBlock({ pfaId }: { pfaId: string }) {
  const loaded = useApi(() => accountingApi.vatRegistrations.forPfa(pfaId), [pfaId])
  const [current, setCurrent] = useState<VatRegistration | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (loaded.error && loaded.data === null) return <Note tone="warn">{loaded.error}</Note>
  if (loaded.loading && !current) return <Spinner />
  const request = current ?? loaded.data

  if (!request) {
    return (
      <div className="ac-stack" style={{ gap: 12, alignItems: 'flex-start' }}>
        <span style={{ fontSize: 14, color: 'var(--ink)' }}>D700 negenerată</span>
        {error && <Note tone="neg">{error}</Note>}
        <Button
          variant="ink"
          disabled={busy}
          onClick={() => {
            setBusy(true)
            setError(null)
            accountingApi.vatRegistrations
              .generate(pfaId)
              .then(setCurrent)
              .catch((generateError: unknown) => setError(errorMessage(generateError)))
              .finally(() => setBusy(false))
          }}
        >
          {busy ? 'Se generează…' : 'Generează D700'}
        </Button>
      </div>
    )
  }

  return <VatRegistrationCard request={request} onChanged={setCurrent} />
}
