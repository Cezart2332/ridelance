import { useEffect, useRef, useState } from 'react'
import { LuFileUp, LuPhoneCall } from 'react-icons/lu'

import {
  onboardingService,
  type ArrFleetOfficialDocumentType,
  type ArrFleetState,
  type ArrFleetStatus,
} from '../../../../services/onboarding.service'
import { getErrorMessage } from '../../../../utils/errorHandler'
import { Badge, Button, Dialog, Field, Input, Note, Select, Spinner, Textarea } from '../../pfa-ui'
import { DateField } from '../../../common/DateField'

/** Statusurile procedurii, în ordine. „În completare” nu se setează de aici: e redeschiderea. */
const STATUSES: { value: ArrFleetStatus; label: string }[] = [
  { value: 'DocumentsSubmitted', label: 'Documente primite' },
  { value: 'InReview', label: 'În verificare' },
  { value: 'InProgress', label: 'În lucru (ARR / conturi flotă)' },
  { value: 'AuthorizationIssued', label: 'Autorizație obținută' },
  { value: 'CertifiedCopyIssued', label: 'Copie conformă obținută' },
  { value: 'BadgesIssued', label: 'Ecusoane gata' },
  { value: 'Completed', label: 'Finalizat' },
]

const STATUS_LABELS: Record<string, string> = {
  Draft: 'În completare',
  ...Object.fromEntries(STATUSES.map((s) => [s.value, s.label])),
}

const OWNERSHIP_LABELS: Record<string, string> = {
  Ownership: 'Proprietate',
  Loan: 'Comodat (autentificat la notariat)',
  Rental: 'Contract de închiriere',
  Leasing: 'Leasing',
}

const OFFICIAL_LABELS: Record<ArrFleetOfficialDocumentType, string> = {
  TransportAuthorization: 'Autorizație de transport',
  CertifiedCopy: 'Copie conformă',
  UberBadge: 'Ecuson Uber',
  BoltBadge: 'Ecuson Bolt',
}

const lei = (bani: number) => `${(bani / 100).toLocaleString('ro-RO')} lei`

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="p-kvrow">
      <span className="p-kvrow__label">{label}</span>
      <div className="p-kvrow__value">{children}</div>
    </div>
  )
}

/**
 * Pasul „ARR & Cont Flotă”, din admin: exact ce a introdus clientul (aceleași entități), statusul
 * procedurii cu jurnalul lui, documentele oficiale obținute și redeschiderea pasului cu motiv.
 */
export function ArrFleetReview({
  pfaId,
  refreshKey,
  onChanged,
  onSnackbar,
}: {
  pfaId: string
  refreshKey: number
  /** După o schimbare: reîncarcă documentele și starea pașilor. */
  onChanged: () => Promise<void> | void
  onSnackbar: (message: string, severity: 'success' | 'error') => void
}) {
  const [state, setState] = useState<ArrFleetState | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [status, setStatus] = useState<ArrFleetStatus | ''>('')
  const [reopenOpen, setReopenOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [docType, setDocType] = useState<ArrFleetOfficialDocumentType>('TransportAuthorization')
  const [docNumber, setDocNumber] = useState('')
  const [issuedAt, setIssuedAt] = useState('')
  const [expiresAt, setExpiresAt] = useState('')
  const fileRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    let cancelled = false
    onboardingService
      .getAdminArrFleet(pfaId)
      .then((loaded) => {
        if (cancelled) return
        setState(loaded)
        setStatus(loaded.status === 'Draft' ? '' : loaded.status)
        setLoadError(false)
      })
      .catch(() => !cancelled && setLoadError(true))
    return () => {
      cancelled = true
    }
  }, [pfaId, refreshKey])

  if (loadError) return <Note tone="warn">Nu am putut încărca pasul „ARR & Cont Flotă”.</Note>
  if (!state) return <Spinner size="sm" />

  const submitted = state.submittedAtUtc !== null
  const officialTypes: ArrFleetOfficialDocumentType[] = [
    'TransportAuthorization',
    'CertifiedCopy',
    ...(state.platforms.includes('Uber') ? (['UberBadge'] as const) : []),
    ...(state.platforms.includes('Bolt') ? (['BoltBadge'] as const) : []),
  ]

  const run = async (key: string, action: () => Promise<ArrFleetState>, success: string) => {
    setBusy(key)
    try {
      const next = await action()
      setState(next)
      setStatus(next.status === 'Draft' ? '' : next.status)
      onSnackbar(success, 'success')
      await onChanged()
      return true
    } catch (err) {
      onSnackbar(getErrorMessage(err, 'Nu am putut salva. Încearcă din nou.'), 'error')
      return false
    } finally {
      setBusy(null)
    }
  }

  const uploadOfficial = async (file: File | undefined) => {
    if (!file) return
    const ok = await run(
      'upload',
      () =>
        onboardingService.uploadArrFleetOfficialDocument(pfaId, {
          file,
          type: docType,
          documentNumber: docNumber.trim() || undefined,
          issuedAt: issuedAt || undefined,
          expiresAt: expiresAt || undefined,
        }),
      `„${OFFICIAL_LABELS[docType]}" a ajuns în dashboardul clientului, la Documente transport.`,
    )
    if (ok) {
      setDocNumber('')
      setIssuedAt('')
      setExpiresAt('')
    }
    if (fileRef.current) fileRef.current.value = ''
  }

  return (
    <div className="p-stack" style={{ gap: 24 }}>
      <div>
        <h3 className="p-secttl" style={{ marginBottom: 8 }}>Ce a completat clientul</h3>
        <Row label="Platforme">{state.platforms.length > 0 ? state.platforms.join(', ') : '—'}</Row>
        {state.driverAccounts.map((account) => (
          <Row key={account.platform} label={`Cont șofer ${account.platform}`}>
            {account.requiresPhoneCall ? (
              <Badge icon={LuPhoneCall}>Necesită apel telefonic — nu are cont</Badge>
            ) : account.hasAccount ? (
              [account.email, account.phone, account.fullName].filter(Boolean).join(' · ') || '—'
            ) : (
              'Fără răspuns'
            )}
          </Row>
        ))}
        <Row label="Deținerea mașinii">{state.vehicleOwnership ? OWNERSHIP_LABELS[state.vehicleOwnership] : '—'}</Row>
        <Row label="Agenția ARR">
          {state.agency
            ? `${state.agency.beneficiaryName} · CIF ${state.agency.fiscalCode} · ${state.agency.iban} · ${state.agency.treasury}`
            : (state.agencyError ?? '—')}
        </Row>
        <Row label="Plata">
          {lei(state.paymentAmountBani)} · {state.paymentProofUploaded ? 'dovadă încărcată' : 'fără dovadă'}
        </Row>
        {state.paymentProofOutdated && (
          <div style={{ marginTop: 8 }}>
            <Note tone="warn">Dovada plății e pentru o sumă veche: clientul a schimbat platformele după ce a încărcat-o.</Note>
          </div>
        )}
        <Row label="Trimis">{submitted ? new Date(state.submittedAtUtc!).toLocaleString('ro-RO') : 'Încă nu'}</Row>
        {!submitted && state.missing.length > 0 && <Row label="Mai lipsește">{state.missing.join(', ')}</Row>}
        {state.reopenedReason && <Row label="Redeschis cu motivul">{state.reopenedReason}</Row>}
      </div>

      <div>
        <h3 className="p-secttl" style={{ marginBottom: 8 }}>Statusul procedurii</h3>
        <div className="p-row p-row--wrap" style={{ gap: 12, alignItems: 'flex-end' }}>
          <div style={{ minWidth: 280 }}>
            <Field label="Status">
              <Select
                value={status}
                disabled={!submitted}
                onValueChange={(value) => setStatus(value as ArrFleetStatus)}
                options={STATUSES}
                placeholder="Alege statusul"
                aria-label="Status"
              />
            </Field>
          </div>
          <Button variant="primary"
            disabled={!submitted || status === '' || status === state.status || busy !== null}
            loading={busy === 'status'}
            onClick={() =>
              status !== '' && void run('status', () => onboardingService.changeArrFleetStatus(pfaId, status), 'Statusul a fost salvat.')
            }
          >
            Salvează statusul
          </Button>
          <Button variant="ghost" className="p-neg" disabled={!submitted || busy !== null} onClick={() => setReopenOpen(true)}>
            Redeschide pasul
          </Button>
        </div>
        {!submitted && (
          <p className="p-small p-muted" style={{ margin: '8px 0 0' }}>
            Statusul se setează după ce clientul trimite pasul.
          </p>
        )}
        {state.statusLog.length > 0 && (
          <div className="p-stack" style={{ gap: 4, marginTop: 12 }}>
            {state.statusLog.map((log) => (
              <div key={log.changedAtUtc + log.toStatus} className="p-small p-muted">
                {new Date(log.changedAtUtc).toLocaleString('ro-RO')} · {STATUS_LABELS[log.fromStatus] ?? log.fromStatus} →{' '}
                {STATUS_LABELS[log.toStatus] ?? log.toStatus}
                {log.changedBy ? ` · ${log.changedBy}` : ''}
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <h3 className="p-secttl" style={{ marginBottom: 8 }}>Documente oficiale obținute</h3>
        <div className="p-row p-row--wrap" style={{ gap: 12, alignItems: 'flex-end' }}>
          <div style={{ minWidth: 220 }}>
            <Field label="Document">
              <Select
                value={docType}
                onValueChange={(value) => setDocType(value as ArrFleetOfficialDocumentType)}
                options={officialTypes.map((type) => ({ value: type, label: OFFICIAL_LABELS[type] }))}
                aria-label="Document"
              />
            </Field>
          </div>
          <Field label="Număr (opțional)">
            <Input value={docNumber} onChange={(e) => setDocNumber(e.target.value)} />
          </Field>
          <DateField label="Emis la (opțional)" value={issuedAt} onChange={(value) => setIssuedAt(value)} />
          <DateField
            label="Expiră la (opțional)"
            value={expiresAt}
            onChange={(value) => setExpiresAt(value)}
            helperText={docType === 'TransportAuthorization' ? 'Implicit: 3 ani' : docType === 'CertifiedCopy' ? 'Implicit: 1 an' : undefined}
          />
          <label className={busy !== null ? 'p-btn p-btn--secondary is-disabled' : 'p-btn p-btn--secondary'} aria-disabled={busy !== null}>
            {busy === 'upload' ? <Spinner size="sm" /> : <LuFileUp aria-hidden />}
            Încarcă
            <input
              ref={fileRef}
              hidden
              type="file"
              disabled={busy !== null}
              accept="application/pdf,image/jpeg,image/png"
              onChange={(e) => void uploadOfficial(e.target.files?.[0])}
            />
          </label>
        </div>
      </div>

      <Dialog
        open={reopenOpen}
        onClose={() => setReopenOpen(false)}
        width={440}
        title="Redeschide pasul"
        footer={
          <>
            <Button variant="ghost" onClick={() => setReopenOpen(false)}>
              Anulează
            </Button>
            <Button
              variant="danger"
              disabled={!reason.trim() || busy !== null}
              loading={busy === 'reopen'}
              onClick={async () => {
                const ok = await run('reopen', () => onboardingService.reopenArrFleet(pfaId, reason.trim()), 'Pasul a fost redeschis clientului.')
                if (ok) {
                  setReopenOpen(false)
                  setReason('')
                }
              }}
            >
              Redeschide
            </Button>
          </>
        }
      >
        <Field label="Motivul" hint="Apare clientului pe pas.">
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} autoFocus />
        </Field>
      </Dialog>
    </div>
  )
}
