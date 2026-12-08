import { StepAnswers } from './OnboardingAnswersPanel'
import { ADMIN_STEPS, ELIGIBILITY_KEY, PFA_UPLOAD_CATEGORIES, type AdminStep } from '../../../../constants/adminSteps'
import { LuCircleCheck, LuChevronDown, LuCircleX, LuUpload } from 'react-icons/lu'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

import { Button, Dialog, Field, Note, Spinner, Status, Textarea, cx, type Tone as KitTone } from '../../pfa-ui'
import AdminExtractedFields from './AdminExtractedFields'
import { ArrFleetReview } from './ArrFleetReview'
import { ClientMailboxCard } from './ClientMailboxCard'
import { VatRegistrationBlock } from '../../../../shared/accounting/ui/workspace/VatRegistrationCard'
import { DocumentRejectDialog } from './DocumentRejectDialog'
import { DocumentRow, SectionSkeleton } from '../../../admin'
import { documentService, type DocumentSummary } from '../../../../services/document.service'
import {
  onboardingService,
  type AdminFiscalReview,
  type OnboardingAnswerRecord,
  type OnboardingState,
  type OnboardingStep,
} from '../../../../services/onboarding.service'
import { formatDocumentCategory } from '../../../../utils/formatters'
import { getErrorMessage } from '../../../../utils/errorHandler'

/**
 * Verificarea dosarului de onboarding, din admin.
 *
 * Fiecare pas e un card al lui, cu aceleași trei părți: ce a completat clientul, documentele și
 * validarea. Starea pasului vine direct de pe server — aceeași pe care o vede clientul — nu se mai
 * recalculează aici din secțiuni, cum se întâmpla înainte, când adminul putea vedea pasul 3 „în
 * completare" cu pasul 2 încă blocat.
 *
 * De când fiecare pas se deschide doar pe validarea adminului, validarea e acțiunea principală a
 * paginii. Respingerea se face pe document, nu pe pas: un act greșit nu întoarce tot pasul.
 */

interface OnboardingSectionsPanelProps {
  pfaId: string
  pfaStatus: string
  /** Contul clientului: actele încărcate din admin ajung în dosarul lui. */
  clientUserId: string
  /** Fals cât clientul n-a ajuns la pasul 2: `pfaId` e atunci id-ul contului, nu al unui dosar. */
  hasRegistration?: boolean
  documents: DocumentSummary[]
  statusUpdatingDocId: string | null
  openingId: string | null
  downloadingId: string | null
  onUpdateDocStatus: (id: string, status: 'Verified' | 'Rejected', note?: string) => Promise<boolean>
  onOpenDocument: (doc: DocumentSummary) => void
  onDownload: (doc: DocumentSummary) => void
  onOpenPfaApproveDialog: () => void
  onSnackbar: (message: string, severity: 'success' | 'error') => void
  /** Cheamă reîncărcarea documentelor după un upload din admin. */
  onDocumentsChanged?: () => Promise<void> | void
  /** Incrementat de părinte după aprobarea PFA, ca panoul să-și reîncarce starea. */
  refreshKey?: number
  onStateChange?: (state: OnboardingState) => void
}


/* ── Starea pasului, cum o arată adminul ── */

type Tone = 'success' | 'warning' | 'error' | 'info' | 'neutral'

/** Tonurile panoului, pe tonurile kitului. */
const KIT_TONE: Record<Tone, KitTone> = {
  success: 'pos',
  warning: 'warn',
  error: 'neg',
  info: 'accent',
  neutral: 'neutral',
}

/**
 * Vocabularul serverului, tradus pentru admin. „pending_admin" e „De verificat", nu „În validare":
 * de acum e acțiunea adminului, iar eticheta trebuie s-o spună.
 */
const STATE_PRESENTATION: Record<string, { label: string; tone: Tone }> = {
  completed: { label: 'Validat', tone: 'success' },
  pending_admin: { label: 'De verificat', tone: 'warning' },
  rejected: { label: 'Respins', tone: 'error' },
  in_progress: { label: 'La client', tone: 'info' },
  available: { label: 'La client', tone: 'info' },
  locked: { label: 'Blocat', tone: 'neutral' },
}

function presentationOf(step: OnboardingStep | undefined) {
  return STATE_PRESENTATION[step?.state ?? 'locked'] ?? STATE_PRESENTATION.locked
}

function StatePill({ tone, label, title }: { tone: Tone; label: string; title?: string }) {
  return (
    <span className={cx('p-obpill', `p-obpill--${KIT_TONE[tone]}`)} title={title}>
      <span className="p-dot" aria-hidden />
      {label}
    </span>
  )
}

/** Titlul unei subsecțiuni din cardul pasului. */
function Subheading({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="p-obsub">
      <h3 className="p-section-label">{children}</h3>
      {action}
    </div>
  )
}

/** Un rând etichetă–valoare, pentru datele completate de client. */
function Fact({ label, value, emphasis }: { label: string; value: ReactNode; emphasis?: Tone }) {
  return (
    <div className="p-obfact">
      <span className="p-obfact__label">{label}</span>
      <div className={cx('p-obfact__value', emphasis && `p-obfact__value--${KIT_TONE[emphasis]}`)}>{value}</div>
    </div>
  )
}

/** „1 document e încă de verificat" / „3 documente sunt încă de verificat". */
function pendingDocsText(count: number): string {
  return count === 1 ? '1 document e încă de verificat.' : `${count} documente sunt încă de verificat.`
}

function docStatusLabel(status: string): string {
  const s = status.toLowerCase()
  if (s === 'verified' || s === 'approved') return 'Verificat'
  if (s === 'pending') return 'De verificat'
  return 'Respins'
}

/** Originea documentului, pentru rândurile pe care clientul nu le vede (RL-07). */
const ORIGIN_LABELS: Record<DocumentSummary['origin'], string> = {
  UserUpload: 'Încărcat de client',
  Prefilled: 'Precompletat',
  Inherited: 'Moștenit',
  SystemGenerated: 'Generat de sistem',
  AdminUpload: 'Încărcat de agent',
}

/**
 * Chip cu starea citirii automate (OCR) + tooltip cu ce s-a citit. Nu e un verdict: AI-ul doar
 * citește, documentul îl judecă adminul.
 */
function AiReadChip({ doc }: { doc: DocumentSummary }) {
  const config: Record<string, { label: string; tone: Tone }> = {
    Queued: { label: 'OCR: în curs', tone: 'info' },
    Processing: { label: 'OCR: în curs', tone: 'info' },
    Read: { label: 'OCR: citit', tone: 'neutral' },
    Error: { label: 'OCR: indisponibil', tone: 'neutral' },
  }
  const reasons = doc.aiSuspicionReasons ?? []
  // Citit, cu ceva de văzut: act expirat, PDF din Word, titular diferit de buletin.
  const entry =
    doc.aiStatus === 'Read' && reasons.length > 0
      ? { label: 'OCR: de văzut', tone: 'warning' as Tone }
      : config[doc.aiStatus]
  if (!entry) return null

  const details = [
    ...reasons,
    doc.aiSummary,
    doc.aiDetectedType ? `Detectat: ${doc.aiDetectedType}` : null,
    doc.aiExtractedExpiresAtUtc
      ? `Expirare citită din document: ${new Date(doc.aiExtractedExpiresAtUtc).toLocaleDateString('ro-RO')}`
      : null,
  ]
    .filter(Boolean)
    .join(' · ')

  return <StatePill tone={entry.tone} label={entry.label} title={details || undefined} />
}

/* ── Pasul 3: ce a completat clientul ── */

const VAT_LABELS: Record<string, string> = {
  Yes: 'Da, are certificat de TVA intracomunitar',
  No: 'Nu',
  DontKnow: 'Nu știe (răspuns vechi)',
}

const BANK_STATUS: Record<string, { label: string; tone: Tone }> = {
  Linked: { label: 'Conectată', tone: 'success' },
  Created: { label: 'Așteaptă autorizarea la bancă', tone: 'warning' },
  Pending: { label: 'Așteaptă autorizarea la bancă', tone: 'warning' },
  Expired: { label: 'Consimțământ expirat', tone: 'error' },
  Revoked: { label: 'Deconectată', tone: 'error' },
  Error: { label: 'Eroare la conectare', tone: 'error' },
}

/**
 * Pasul fiscal aproape n-are documente — TVA-ul „Nu" nu produce niciunul, banca vine prin open
 * banking, pachetul de semnături circulă pe email. Fără blocul ăsta, adminul vedea „niciun
 * document" și n-avea ce verifica înainte să valideze.
 */
function FiscalReview({ pfaId, refreshKey }: { pfaId: string; refreshKey: number }) {
  const [review, setReview] = useState<AdminFiscalReview | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    onboardingService
      .getFiscalReview(pfaId)
      .then((data) => {
        if (!cancelled) setReview(data)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [pfaId, refreshKey])

  if (failed) return <Note tone="warn" title="Nu am putut încărca datele pasului fiscal." />
  if (!review) return <Spinner />

  const { step2, bank, declaredIban } = review
  const bankStatus = bank ? (BANK_STATUS[bank.status] ?? { label: bank.status, tone: 'neutral' as Tone }) : null

  return (
    <div className="p-obfacts">
      <Fact
        label="TVA intracomunitar"
        value={step2.fiscal ? (VAT_LABELS[step2.fiscal.vatAnswer] ?? step2.fiscal.vatAnswer) : 'Fără răspuns'}
        emphasis={step2.fiscal ? undefined : 'warning'}
      />
      {/* „Nu”: codul îl obținem noi, cu D700 generat automat și verificat de contabil. */}
      {step2.fiscal?.vatAnswer === 'No' && (
        <div className="p-obinset">
          <VatRegistrationBlock pfaId={pfaId} />
        </div>
      )}
      <Fact
        label="Bancă (open banking)"
        value={
          bank && bankStatus ? (
            <span className="p-row p-row--wrap" style={{ gap: 8 }}>
              <span>{bank.institutionName ?? 'Bancă necunoscută'}</span>
              <StatePill tone={bankStatus.tone} label={bankStatus.label} />
            </span>
          ) : (
            'Neconectată'
          )
        }
        emphasis={bank ? undefined : 'warning'}
      />
      {bank?.accounts.map((account, index) => (
        <Fact
          key={`${account.iban ?? 'cont'}-${index}`}
          label={bank.accounts.length > 1 ? `Cont ${index + 1}` : 'Cont'}
          value={[account.iban, account.currency, account.ownerName].filter(Boolean).join(' · ') || '—'}
        />
      ))}
      {declaredIban && <Fact label="IBAN declarat" value={declaredIban} />}
    </div>
  )
}

/* ── Pasul 2: PFA și avansul ── */

const lei = (bani: number) => `${(bani / 100).toLocaleString('ro-RO', { maximumFractionDigits: 2 })} lei`

const PAYMENT_PRESENTATION: Record<OnboardingState['paymentStatus'], { label: string; tone: Tone }> = {
  PAID: { label: 'Plătit', tone: 'success' },
  FAILED: { label: 'Plata a eșuat', tone: 'error' },
  PENDING: { label: 'Neplătit încă', tone: 'warning' },
  NOT_REQUIRED: { label: 'Nu e cazul', tone: 'neutral' },
}

/**
 * Ramura aleasă la PFA și avansul. Adminul nu vedea dacă clientul plătise, dacă plata picase sau
 * dacă nici nu ajunsese la ea — deci nu știa dacă poate porni înființarea.
 */
function PfaReview({ state }: { state: OnboardingState }) {
  const payment = PAYMENT_PRESENTATION[state.paymentStatus] ?? { label: state.paymentStatus, tone: 'neutral' as Tone }
  const forming = state.companyFormationStatus !== null

  return (
    <div className="p-obfacts">
      <Fact label="Ramura aleasă" value={forming ? 'Nu are PFA — îl înființăm noi' : state.pfaRegistrationId ? 'Are deja PFA' : 'Fără răspuns'} />
      <Fact
        label="Avans Start"
        value={
          <span className="p-row p-row--wrap" style={{ gap: 8 }}>
            <span>
              {lei(state.onboardingAdvanceBani)}
              {state.onboardingAdvanceIsRefundable ? ' · returnabil' : ''}
            </span>
            <StatePill tone={payment.tone} label={payment.label} />
          </span>
        }
        emphasis={state.paymentStatus === 'FAILED' ? 'error' : undefined}
      />
      {state.paymentStatus === 'PENDING' && (
        <Fact label="Poate plăti?" value={state.canPay ? 'Da — dosarul e semnat' : 'Nu încă — dosarul nu e semnat'} />
      )}
      {forming && <Fact label="Dosar înființare" value={[state.companyFormationStatus, state.companyFormationStage].filter(Boolean).join(' · ')} />}
    </div>
  )
}

/* ── Pasul 3: pachetul de semnături ── */

/**
 * Pasul fiscal se închide pe pachetul de semnături, care circulă pe email. E singurul pas unde
 * respingerea rămâne la nivel de pas: n-are un document de respins.
 */
function SignaturePacketReview({
  pfaId,
  stepState,
  mandate,
  onDone,
  onMandateRegenerated,
  onSnackbar,
}: {
  pfaId: string
  stepState: string | undefined
  /** Împuternicirea ANAF generată la trimiterea pasului; nota ei spune ce date lipsesc. */
  mandate: DocumentSummary | undefined
  onDone: () => Promise<void>
  onMandateRegenerated: () => Promise<void>
  onSnackbar: (message: string, severity: 'success' | 'error') => void
}) {
  const [rejectOpen, setRejectOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)

  const complete = async () => {
    setSaving(true)
    try {
      await onboardingService.completeSignaturePacket(pfaId, {
        provider: 'EasyStreamTransSped',
        packageName: null,
        signatureCount: null,
        expiresAtUtc: null,
        adminNote: null,
      })
      onSnackbar('Pasul fiscal e validat. Pasul următor al clientului s-a deschis.', 'success')
      await onDone()
    } catch (err) {
      onSnackbar(getErrorMessage(err, 'Nu am putut valida pasul. Încearcă din nou.'), 'error')
    } finally {
      setSaving(false)
    }
  }

  const regenerate = async () => {
    setSaving(true)
    try {
      const result = await onboardingService.regenerateAnafMandate(pfaId)
      onSnackbar(
        result.missing.length === 0
          ? `Împuternicirea ${result.number} e completă.`
          : `Împuternicirea ${result.number}: lipsește ${result.missing.join(', ')}.`,
        result.missing.length === 0 ? 'success' : 'error',
      )
      await onMandateRegenerated()
    } catch (err) {
      onSnackbar(getErrorMessage(err, 'Nu am putut genera împuternicirea ANAF.'), 'error')
    } finally {
      setSaving(false)
    }
  }

  const reject = async () => {
    if (!reason.trim()) return
    setSaving(true)
    try {
      await onboardingService.rejectSignaturePacket(pfaId, reason.trim(), null)
      onSnackbar('Pasul a fost întors clientului, cu motivul scris.', 'success')
      setRejectOpen(false)
      setReason('')
      await onDone()
    } catch (err) {
      onSnackbar(getErrorMessage(err, 'Nu am putut întoarce pasul. Încearcă din nou.'), 'error')
    } finally {
      setSaving(false)
    }
  }

  if (stepState === 'completed' || stepState === 'locked') return null

  return (
    <>
      <ValidateBar
        warning={mandate?.reviewNote ? `Împuternicire ANAF — ${mandate.reviewNote}` : null}
        busy={saving}
        label="Validează pasul"
        onValidate={() => void complete()}
        secondary={
          <>
            <Button size="sm" disabled={saving} onClick={() => void regenerate()}>
              {mandate ? 'Regenerează împuternicirea' : 'Generează împuternicirea'}
            </Button>
            <Button size="sm" variant="danger" disabled={saving} icon={LuCircleX} onClick={() => setRejectOpen(true)}>
              Întoarce pachetul
            </Button>
          </>
        }
      />

      <Dialog
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="Întoarce pachetul de semnături"
        width={440}
        onSubmit={() => void reject()}
        footer={
          <>
            <Button variant="ghost" onClick={() => setRejectOpen(false)}>
              Anulează
            </Button>
            <Button type="submit" variant="danger" disabled={!reason.trim() || saving} loading={saving}>
              Întoarce pachetul
            </Button>
          </>
        }
      >
        <Field label="Motivul" htmlFor="ob-packet-reason">
          <Textarea id="ob-packet-reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} autoFocus />
        </Field>
      </Dialog>
    </>
  )
}

/* ── Pasul 2: actele PFA, încărcate din admin ── */

/**
 * Actele PFA-ului, încărcate de echipă în dosarul clientului — pe ramura „Nu am PFA" le primim de
 * la Consulto după înființare, iar clientul n-are de unde să le aibă. Ajung pe contul lui, deci le
 * vede și intră în dosarul ARR ca orice act încărcat de el.
 */
function PfaDocumentsUpload({
  pfaId,
  clientUserId,
  onUploaded,
  onSnackbar,
}: {
  pfaId: string
  clientUserId: string
  onUploaded: () => Promise<void> | void
  onSnackbar: (message: string, severity: 'success' | 'error') => void
}) {
  const [uploading, setUploading] = useState<string | null>(null)
  const inputs = useRef<Record<string, HTMLInputElement | null>>({})

  const upload = async (category: string, file: File | undefined) => {
    if (!file) return
    setUploading(category)
    try {
      await documentService.upload(file, category, pfaId, clientUserId)
      onSnackbar(`„${formatDocumentCategory(category)}" a fost adăugat în dosarul clientului.`, 'success')
      await onUploaded()
    } catch (err) {
      onSnackbar(getErrorMessage(err, 'Nu am putut încărca documentul.'), 'error')
    } finally {
      setUploading(null)
      const input = inputs.current[category]
      if (input) input.value = ''
    }
  }

  return (
    <div className="p-obupload">
      {PFA_UPLOAD_CATEGORIES.map((category) => (
        <div key={category}>
          <input
            ref={(el) => {
              inputs.current[category] = el
            }}
            type="file"
            accept="application/pdf,image/*"
            hidden
            onChange={(e) => void upload(category, e.target.files?.[0])}
          />
          <Button
            block
            disabled={uploading !== null}
            loading={uploading === category}
            icon={LuUpload}
            onClick={() => inputs.current[category]?.click()}
            className="p-obupload__btn"
          >
            {formatDocumentCategory(category)}
          </Button>
        </div>
      ))}
    </div>
  )
}

/* ── Bara de validare, aceeași pe fiecare pas ── */

function ValidateBar({
  warning,
  busy,
  label,
  onValidate,
  secondary,
}: {
  warning?: string | null
  busy: boolean
  label: string
  onValidate: () => void
  secondary?: ReactNode
}) {
  return (
    <div className="p-obvalidate">
      {warning && <Note tone="warn" title={warning} />}
      <div className="p-obvalidate__row">
        {secondary}
        <Button variant="primary" disabled={busy} loading={busy} icon={LuCircleCheck} onClick={onValidate} className="p-obvalidate__go">
          {label}
        </Button>
      </div>
    </div>
  )
}

/* ── Panoul ── */

export function OnboardingSectionsPanel({
  pfaId,
  pfaStatus,
  clientUserId,
  hasRegistration = true,
  documents,
  statusUpdatingDocId,
  openingId,
  downloadingId,
  onUpdateDocStatus,
  onOpenDocument,
  onDownload,
  onOpenPfaApproveDialog,
  onSnackbar,
  onDocumentsChanged,
  refreshKey = 0,
  onStateChange,
}: OnboardingSectionsPanelProps) {
  const [state, setState] = useState<OnboardingState | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const [actionBusy, setActionBusy] = useState<string | null>(null)
  /** Documentul pe care îl respingi acum — motivul ajunge la client lângă document. */
  const [docRejectTarget, setDocRejectTarget] = useState<DocumentSummary | null>(null)
  const [reviewTick, setReviewTick] = useState(0)
  /** Răspunsurile clientului, împărțite pe pași și arătate în cardul fiecăruia. */
  const [answers, setAnswers] = useState<OnboardingAnswerRecord[]>([])

  useEffect(() => {
    let cancelled = false
    onboardingService
      .getAnswersForRegistration(pfaId)
      .then((loaded) => !cancelled && setAnswers(loaded))
      .catch(() => !cancelled && setAnswers([]))
    return () => {
      cancelled = true
    }
  }, [pfaId, reviewTick])

  const loadState = useCallback(async () => {
    try {
      const next = await onboardingService.getForRegistration(pfaId)
      setState(next)
      onStateChange?.(next)
      setError(null)
      setReviewTick((tick) => tick + 1)
      // Se deschide implicit pasul la care adminul are ceva de făcut: întâi cel de verificat, apoi
      // cel la care e clientul.
      const current =
        next.steps.find((s) => s.state === 'pending_admin' || s.state === 'rejected') ??
        next.steps.find((s) => s.state === 'in_progress' || s.state === 'available')
      if (current) setExpanded((prev) => ({ ...prev, [current.key]: true }))
    } catch {
      setError('Nu am putut încărca starea de onboarding a acestui dosar.')
    } finally {
      setLoading(false)
    }
  }, [pfaId, onStateChange])

  useEffect(() => {
    let cancelled = false
    onboardingService
      .getForRegistration(pfaId)
      .then((next) => {
        if (cancelled) return
        setState(next)
        onStateChange?.(next)
        setError(null)
        // La reîmprospătare (manuală sau periodică) se reiau și răspunsurile și verificările pașilor.
        if (refreshKey > 0) setReviewTick((tick) => tick + 1)
        const current =
          next.steps.find((s) => s.state === 'pending_admin' || s.state === 'rejected') ??
          next.steps.find((s) => s.state === 'in_progress' || s.state === 'available')
        if (current) setExpanded((prev) => ({ ...prev, [current.key]: true }))
      })
      .catch(() => {
        if (!cancelled) setError('Nu am putut încărca starea de onboarding a acestui dosar.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [pfaId, refreshKey, onStateChange])

  // Documentele care nu aparțin niciunui pas (ex. rapoarte lunare, facturi comision).
  const stepCategories = useMemo(() => new Set(ADMIN_STEPS.flatMap((s) => s.categories)), [])
  const otherDocuments = documents.filter((d) => !stepCategories.has(d.category))

  const validated = state?.steps.filter((s) => s.state === 'completed').length ?? 0
  const total = state?.steps.length ?? ADMIN_STEPS.length

  /** Validează secțiunile unui pas; vehiculul are două, validate deodată. */
  const validateSections = async (group: AdminStep) => {
    setActionBusy(group.key)
    try {
      for (const section of group.sections ?? []) {
        if (section.key === ELIGIBILITY_KEY) await onboardingService.validateEligibility(pfaId)
        else await onboardingService.validateSection(pfaId, section.key)
      }
      onSnackbar(`Pasul „${group.label}" e validat. Pasul următor al clientului s-a deschis.`, 'success')
      await loadState()
    } catch (err) {
      onSnackbar(getErrorMessage(err, 'Nu am putut valida pasul. Încearcă din nou.'), 'error')
    } finally {
      setActionBusy(null)
    }
  }

  const renderDocRow = (doc: DocumentSummary) => {
    const docStatus = doc.status.toLowerCase()
    const approved = docStatus === 'verified' || docStatus === 'approved'
    const rejected = docStatus === 'rejected'
    return (
      <li key={doc.id}>
        <DocumentRow
          title={formatDocumentCategory(doc.category)}
          meta={[
            doc.originalFileName,
            doc.expiresAtUtc ? 'Expiră ' + new Date(doc.expiresAtUtc).toLocaleDateString('ro-RO') : null,
            !doc.isUserFacing ? (ORIGIN_LABELS[doc.origin] ?? doc.origin) + ' · ascuns clientului' : null,
            doc.origin === 'AdminUpload' ? ORIGIN_LABELS.AdminUpload : null,
            doc.documentNumber ? `Nr. ${doc.documentNumber}` : null,
            doc.isSuperseded ? 'Înlocuit' : null,
          ]
            .filter(Boolean)
            .join(' · ')}
          statusLabel={docStatusLabel(doc.status)}
          statusTone={rejected ? 'error' : approved ? 'success' : 'warning'}
          reviewNote={rejected ? doc.reviewNote : null}
          // Un act respins așteaptă reîncărcarea clientului: aprobarea lui ar valida fișierul greșit.
          onApprove={!approved && !rejected ? () => void onUpdateDocStatus(doc.id, 'Verified') : undefined}
          onReject={!rejected ? () => setDocRejectTarget(doc) : undefined}
          onOpen={() => onOpenDocument(doc)}
          onDownload={() => onDownload(doc)}
          updatingStatus={statusUpdatingDocId !== null}
          opening={openingId === doc.id}
          downloading={downloadingId === doc.id}
          extra={<AiReadChip doc={doc} />}
          details={doc.aiStatus === 'Read' ? <AdminExtractedFields documentId={doc.id} /> : undefined}
        />
      </li>
    )
  }

  if (loading) {
    return (
      <div className="p-card">
        <SectionSkeleton rows={4} />
      </div>
    )
  }

  return (
    <div className="p-obsteps">
      {/* Antet: unde e dosarul, dintr-o privire */}
      <section className="p-card p-obhead">
        <div className="p-row p-row--between p-row--wrap" style={{ gap: 12 }}>
          <h2 className="p-card__title">Verificarea dosarului</h2>
          <strong className="p-obhead__count">
            {validated} din {total} pași validați
          </strong>
        </div>

        <div className="p-obbar" style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}>
          {ADMIN_STEPS.map((group) => {
            const step = state?.steps.find((s) => s.key === group.key)
            const { tone, label } = presentationOf(step)
            return (
              <span
                key={group.key}
                title={`${group.order + 1}. ${group.label} — ${label}`}
                className={cx('p-obbar__seg', `p-obbar__seg--${KIT_TONE[tone]}`)}
              />
            )
          })}
        </div>
      </section>

      {error && <Note tone="warn" title={error} />}

      {ADMIN_STEPS.map((group) => {
        const step = state?.steps.find((s) => s.key === group.key)
        const { tone, label } = presentationOf(step)
        const groupDocs = documents.filter((d) => group.categories.includes(d.category))
        const pendingDocs = groupDocs.filter((d) => d.status.toLowerCase() === 'pending').length
        const isOpen = expanded[group.key] ?? false
        const isLocked = step?.state === 'locked'
        const canValidate = step?.state !== 'completed' && !isLocked

        const subtitle = isLocked
          ? step?.blockReason ?? 'Blocat până se validează pasul anterior.'
          : groupDocs.length > 0
            ? `${groupDocs.length} ${groupDocs.length === 1 ? 'document' : 'documente'}${pendingDocs > 0 ? ` · ${pendingDocs} de verificat` : ''}`
            : group.guidedNote
              ? 'Fără documente de încărcat'
              : 'Niciun document încărcat'

        return (
          <section
            key={group.key}
            className={cx('p-card p-card--flush p-obstep', step?.state === 'pending_admin' && 'is-due', isLocked && 'is-locked')}
          >
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={`step-${group.key}`}
              onClick={() => setExpanded((prev) => ({ ...prev, [group.key]: !isOpen }))}
              className="p-obstep__head"
            >
              <span className={cx('p-obstep__num', `p-obstep__num--${KIT_TONE[tone]}`)}>
                {tone === 'success' ? <LuCircleCheck aria-hidden /> : group.order + 1}
              </span>
              <span className="p-obstep__title">
                <strong>{group.label}</strong>
                <span className="p-ellipsis">{subtitle}</span>
              </span>
              <StatePill tone={tone} label={label} />
              <LuChevronDown aria-hidden className={cx('p-obstep__chev', isOpen && 'is-open')} />
            </button>

            <div id={`step-${group.key}`} className="p-obstep__body" hidden={!isOpen}>
              {step?.state === 'rejected' && step.checklist?.some((c) => c.state === 'rejected') && (
                <Note tone="neg" title="Clientul are documente respinse de refăcut la pasul ăsta." />
              )}

              {answers.some((a) => a.stepKey === group.key) && (
                <div>
                  <Subheading>Răspunsurile clientului</Subheading>
                  <StepAnswers answers={answers.filter((a) => a.stepKey === group.key)} />
                </div>
              )}

              {/* Ce a completat clientul — doar la pașii care au date, nu doar acte */}
              {group.key === 'fiscal' && (
                <div>
                  <Subheading>Ce a completat clientul</Subheading>
                  <FiscalReview pfaId={pfaId} refreshKey={reviewTick} />
                </div>
              )}

              {group.pfa && state && (
                <div>
                  <Subheading>Ce a ales clientul</Subheading>
                  <PfaReview state={state} />
                </div>
              )}

              {/* Agentul are nevoie de adresă când completează ARR și conturile de flotă. */}
              {group.key === 'arr_fleet' && hasRegistration && <ClientMailboxCard key={pfaId} pfaId={pfaId} onSnackbar={onSnackbar} />}

              {group.key === 'arr_fleet' && hasRegistration && (
                <ArrFleetReview
                  pfaId={pfaId}
                  refreshKey={reviewTick}
                  onChanged={async () => {
                    await onDocumentsChanged?.()
                    await loadState()
                  }}
                  onSnackbar={onSnackbar}
                />
              )}

              {/* Documente */}
              {(group.categories.length > 0 || group.pfa) && (
                <div>
                  <Subheading>Documente</Subheading>
                  {groupDocs.length === 0 ? (
                    <p className="p-muted p-small">Niciun document încărcat încă.</p>
                  ) : (
                    <ul className="p-obdocs">{groupDocs.map(renderDocRow)}</ul>
                  )}
                </div>
              )}

              {/* Pasul PFA: actele puse de echipă în dosar */}
              {group.pfa && hasRegistration && (
                <div>
                  <Subheading>Adaugă acte PFA în dosarul clientului</Subheading>
                  <PfaDocumentsUpload
                    pfaId={pfaId}
                    clientUserId={clientUserId}
                    onUploaded={async () => {
                      await onDocumentsChanged?.()
                      await loadState()
                    }}
                    onSnackbar={onSnackbar}
                  />
                </div>
              )}

              {/* Validarea — acțiunea principală a fiecărui pas */}
              {isLocked && (
                <p className="p-muted p-small">{step?.blockReason ?? 'Pasul se poate valida după ce e validat pasul anterior.'}</p>
              )}

              {group.pfa && canValidate && pfaStatus.toLowerCase() === 'pending' && (
                <ValidateBar
                  warning={pendingDocs > 0 ? pendingDocsText(pendingDocs) : null}
                  busy={false}
                  label="Validează PFA"
                  onValidate={onOpenPfaApproveDialog}
                />
              )}

              {group.key === 'fiscal' && (
                <SignaturePacketReview
                  pfaId={pfaId}
                  stepState={step?.state}
                  mandate={documents
                    .filter((d) => d.category === 'ImputernicireAnaf')
                    .sort((a, b) => b.uploadedAtUtc.localeCompare(a.uploadedAtUtc))[0]}
                  onDone={loadState}
                  onMandateRegenerated={async () => {
                    await onDocumentsChanged?.()
                    await loadState()
                  }}
                  onSnackbar={onSnackbar}
                />
              )}

              {group.sections && canValidate && (
                <ValidateBar
                  warning={pendingDocs > 0 ? `${pendingDocsText(pendingDocs)} Poți valida oricum.` : null}
                  busy={actionBusy === group.key}
                  label="Validează pasul"
                  onValidate={() => void validateSections(group)}
                />
              )}

              {step?.state === 'completed' && (
                <Status tone="pos">Pas validat</Status>
              )}
            </div>
          </section>
        )
      })}

      {/* Documente din afara pașilor de onboarding */}
      {otherDocuments.length > 0 && (
        <section className="p-card p-card--flush p-obstep">
          <div className="p-obstep__plainhead">
            <h2 className="p-card__title">Alte documente</h2>
          </div>
          <ul className="p-obdocs p-obdocs--flat">{otherDocuments.map(renderDocRow)}</ul>
        </section>
      )}

      {/* Respingere document cu motiv — singura respingere din pașii cu acte */}
      <DocumentRejectDialog
        key={docRejectTarget?.id ?? 'none'}
        document={docRejectTarget}
        onClose={() => setDocRejectTarget(null)}
        onConfirm={(doc, note) => onUpdateDocStatus(doc.id, 'Rejected', note)}
      />
    </div>
  )
}
