import { useCallback, useEffect, useState } from 'react'
import { LuEye, LuFileText, LuSend } from 'react-icons/lu'

import {
  parseMissingFields,
  rentalsService,
  toFieldKey,
  type FilledDocumentFields,
  type GeneratedDocument,
  type MissingField,
  type Rental,
  type RentalDocumentType,
} from '../../../services/rentals.service'
import { openDocument } from '../../common/documentViewerBus'
import { Button, Dialog, Field, Input, Note, Skeleton } from '../pfa-ui'
import { Panel, StatusChip } from '../ui'

/**
 * Documentele unei închirieri: ce s-a generat și ce se mai poate genera.
 *
 * Acțiunea principală e „+ Închiriere nouă", nu „creează contract" (spec §6.1) — contractul e un
 * rezultat al închirierii, nu punctul din care pornește. De aceea panoul stă pe închiriere și
 * generarea e un buton, nu un flux separat.
 */

const DOCUMENT_TYPES: { type: RentalDocumentType; label: string }[] = [
  { type: 'RentalContract', label: 'Contract de închiriere' },
  { type: 'HandoverProtocol', label: 'Proces-verbal de predare' },
  { type: 'ReturnProtocol', label: 'Proces-verbal de primire' },
]

const TYPE_LABELS: Record<RentalDocumentType, string> = {
  RentalContract: 'Contract de închiriere',
  HandoverProtocol: 'Proces-verbal de predare',
  ReturnProtocol: 'Proces-verbal de primire',
}

const STATUS_LABELS: Record<GeneratedDocument['status'], { label: string; tone: 'active' | 'neutral' }> = {
  Generated: { label: 'Generat', tone: 'neutral' },
  SentForSignature: { label: 'Trimis spre semnare', tone: 'neutral' },
  Signed: { label: 'Semnat', tone: 'active' },
  Cancelled: { label: 'Anulat', tone: 'neutral' },
}

/**
 * Titlul grupei de câmpuri. Spune unde ajunge valoarea, fiindcă se salvează la sursă: adresa
 * completată aici rămâne pe chiriaș și la închirierea următoare.
 */
const OWNER_TITLES: Record<MissingField['owner'], string> = {
  car: 'Mașina',
  company: 'Firma',
  tenant: 'Chiriașul',
  rental: 'Închirierea',
}

const formatDateTime = (iso: string): string =>
  new Date(iso).toLocaleString('ro-RO', { dateStyle: 'short', timeStyle: 'short' })

export function RentalDocumentsPanel({
  rental,
  only,
}: {
  rental: Rental
  /**
   * Ce se poate genera de aici. Lipsă = toate trei.
   *
   * Acțiunile rapide de pe mașină cer un document anume — „Generează contract" nu trebuie să
   * deschidă un ecran cu trei butoane, dintre care două nu sunt cele cerute. Lista documentelor
   * deja generate rămâne întreagă: acolo întrebarea e ce există, nu ce s-a cerut acum.
   */
  only?: RentalDocumentType[]
}) {
  const [documents, setDocuments] = useState<GeneratedDocument[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [generating, setGenerating] = useState<RentalDocumentType | null>(null)
  const [missing, setMissing] = useState<MissingField[] | null>(null)
  /** Ce document se aștepta să iasă. Se reia singur după ce câmpurile au fost completate. */
  const [missingFor, setMissingFor] = useState<RentalDocumentType | null>(null)
  /** Documentul pentru care se cere adresa de email. */
  const [sendingFor, setSendingFor] = useState<GeneratedDocument | null>(null)

  const load = useCallback(() => {
    rentalsService
      .getDocuments(rental.id)
      .then(setDocuments)
      .catch(() => setError('Nu am putut încărca documentele.'))
  }, [rental.id])

  useEffect(load, [load])

  const generate = async (type: RentalDocumentType) => {
    setGenerating(type)
    setError(null)
    try {
      await rentalsService.generateDocument(rental.id, type)
      load()
    } catch (cause) {
      // Câmpurile lipsă nu sunt o eroare de sistem: sunt o listă de completat. Se deschide
      // modalul cu exact ele, nu un mesaj roșu care nu spune ce e de făcut.
      const fields = parseMissingFields(cause)
      if (fields) {
        setMissing(fields)
        setMissingFor(type)
      } else {
        setError('Nu am putut genera documentul.')
      }
    } finally {
      setGenerating(null)
    }
  }

  return (
    <Panel title="Documente">
      {error && (
        <div style={{ marginBottom: 16 }}>
          <Note tone="neg">{error}</Note>
        </div>
      )}

      <div className="p-row p-row--wrap p-rentdocs__gen">
        {DOCUMENT_TYPES.filter((entry) => !only || only.includes(entry.type)).map((entry) => (
          <Button
            key={entry.type}
            icon={LuFileText}
            onClick={() => void generate(entry.type)}
            disabled={generating !== null}
            loading={generating === entry.type}
          >
            {generating === entry.type ? 'Se generează…' : `Generează ${entry.label.toLowerCase()}`}
          </Button>
        ))}
      </div>

      {documents === null && !error && <Skeleton h={80} r={10} />}

      {documents?.length === 0 && <p className="p-muted p-small" style={{ margin: 0 }}>Niciun document generat încă.</p>}

      {documents && documents.length > 0 && (
        <ul className="p-rentdocs">
          {documents.map((doc) => {
            const status = STATUS_LABELS[doc.status]
            const name = `${TYPE_LABELS[doc.type]} · v${doc.version}`

            return (
              <li key={doc.id} className="p-rentdocs__row">
                <div style={{ minWidth: 0 }}>
                  <div className="p-rentdocs__name">{name}</div>
                  <div className="p-xs p-muted">
                    {/* Statusul cu moment, ca în spec §7. */}
                    {status.label} · {formatDateTime(doc.signedAtUtc ?? doc.sentAtUtc ?? doc.generatedAtUtc)}
                  </div>
                </div>

                <div className="p-row" style={{ gap: 8, flexShrink: 0 }}>
                  <StatusChip tone={status.tone} label={status.label} />
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={LuEye}
                    onClick={() => openDocument(doc.signedDocumentId ?? doc.documentId, `${name}.pdf`)}
                  >
                    Vezi
                  </Button>
                  {/* Cele două căi din spec §7 sunt de rang egal: descarci și semnezi pe hârtie,
                      sau trimiți linkul. RIDElance n-o forțează pe niciuna. */}
                  {doc.status !== 'Signed' && (
                    <Button size="sm" variant="ghost" icon={LuSend} onClick={() => setSendingFor(doc)}>
                      {doc.status === 'SentForSignature' ? 'Retrimite' : 'Trimite'}
                    </Button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <MissingFieldsDialog
        rentalId={rental.id}
        missing={missing}
        onClose={() => setMissing(null)}
        onFilled={() => {
          const type = missingFor
          setMissing(null)
          setMissingFor(null)
          // Reia generarea de la sine: omul a cerut documentul, nu completarea formularului.
          if (type) void generate(type)
        }}
      />

      <SendForSignatureDialog
        document={sendingFor}
        defaultEmail={rental.tenant.email ?? ''}
        onClose={() => setSendingFor(null)}
        onSent={() => {
          setSendingFor(null)
          load()
        }}
      />
    </Panel>
  )
}

/**
 * Ce mai trebuie completat, exact.
 *
 * Spec §5 cere lista de câmpuri, nu o trimitere înapoi în formularul complet de editare. Grupate
 * după unde se completează: patru câmpuri împrăștiate în trei ecrane sunt trei drumuri, iar omul
 * trebuie să știe câte are de făcut înainte să înceapă.
 */
function MissingFieldsDialog({
  rentalId,
  missing,
  onClose,
  onFilled,
}: {
  rentalId: string
  missing: MissingField[] | null
  onClose: () => void
  onFilled: () => void
}) {
  const [values, setValues] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!missing) return null

  const owners = [...new Set(missing.map((m) => m.owner))]
  // Profilul firmei lipsește cu totul: are slug și vizibilități, adică decizii care se iau în
  // ecranul lui. Aici se spune atât, fără să pretindem că un câmp de text rezolvă.
  const needsProfile = missing.some((m) => m.field === 'company.profile')
  const editable = missing.filter((m) => m.field !== 'company.profile')
  const complete = editable.every((m) => (values[m.field] ?? '').trim().length > 0)

  const save = async () => {
    setSaving(true)
    setError(null)
    try {
      const payload: FilledDocumentFields = {}
      for (const field of editable) {
        const value = (values[field.field] ?? '').trim()
        if (!value) continue

        if (field.field === 'rental.startMileage') {
          payload.rentalStartMileage = Number(value)
        } else {
          // Cheile sunt fixe și verificate de tip; valoarea e mereu text.
          ;(payload as Record<string, string | number>)[toFieldKey(field.field)] = value
        }
      }

      await rentalsService.fillDocumentFields(rentalId, payload)
      onFilled()
    } catch {
      setError('Nu am putut salva. Verifică valorile și încearcă din nou.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Mai trebuie completate"
      width={440}
      onSubmit={() => void save()}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Renunț
          </Button>
          <Button variant="primary" type="submit" disabled={saving || !complete} loading={saving}>
            {saving ? 'Se salvează…' : 'Salvează și generează'}
          </Button>
        </>
      }
    >
      <div className="p-stack" style={{ gap: 20 }}>
        {needsProfile && <Note>Firma n-are încă profil. Completează-l în Profil firmă, apoi revino aici.</Note>}

        {owners.map((owner) => {
          const fields = editable.filter((m) => m.owner === owner)
          if (fields.length === 0) return null

          return (
            <div key={owner}>
              <div className="p-section-label">{OWNER_TITLES[owner]}</div>
              <div className="p-stack" style={{ gap: 12 }}>
                {fields.map((field) => (
                  <Field key={field.field} label={field.label}>
                    <Input
                      value={values[field.field] ?? ''}
                      onChange={(event) =>
                        setValues((current) => ({ ...current, [field.field]: event.target.value }))
                      }
                      inputMode={field.field === 'rental.startMileage' ? 'numeric' : undefined}
                    />
                  </Field>
                ))}
              </div>
            </div>
          )
        })}

        {error && <Note tone="neg">{error}</Note>}
      </div>
    </Dialog>
  )
}

/**
 * Un singur câmp: adresa. Precompletată de pe chiriaș, editabilă — spec §7 cere exact atât.
 */
function SendForSignatureDialog({
  document: target,
  defaultEmail,
  onClose,
  onSent,
}: {
  document: GeneratedDocument | null
  defaultEmail: string
  onClose: () => void
  onSent: () => void
}) {
  if (!target) return null

  return (
    <SendDialogBody
      key={target.id}
      document={target}
      defaultEmail={defaultEmail}
      onClose={onClose}
      onSent={onSent}
    />
  )
}

function SendDialogBody({
  document: target,
  defaultEmail,
  onClose,
  onSent,
}: {
  document: GeneratedDocument
  defaultEmail: string
  onClose: () => void
  onSent: () => void
}) {
  // Remontare per document, ca adresa să pornească de la chiriașul potrivit fără reset într-un efect.
  const [email, setEmail] = useState(target.sentToEmail ?? defaultEmail)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const send = async () => {
    setSending(true)
    setError(null)
    try {
      await rentalsService.sendForSignature(target.id, email.trim())
      onSent()
    } catch (cause) {
      const detail = (cause as { response?: { data?: { detail?: string } } })?.response?.data?.detail
      setError(detail ?? 'Nu am putut trimite documentul.')
    } finally {
      setSending(false)
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Trimite pentru semnare"
      width={440}
      onSubmit={() => void send()}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Anulează
          </Button>
          <Button variant="primary" type="submit" disabled={sending || !email.includes('@')} loading={sending}>
            {sending ? 'Se trimite…' : 'Trimite'}
          </Button>
        </>
      }
    >
      <div className="p-stack" style={{ gap: 14 }}>
        {error && <Note tone="neg">{error}</Note>}
        <Field label="Email" hint="Link valabil 7 zile, o singură folosire.">
          <Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoFocus />
        </Field>
      </div>
    </Dialog>
  )
}
