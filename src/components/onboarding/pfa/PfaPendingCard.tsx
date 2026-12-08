import { useState } from 'react'
import { LuHourglass } from 'react-icons/lu'

import { documentService, type DocumentSummary } from '../../../services/document.service'
import { getErrorMessage } from '../../../utils/errorHandler'
import { buildUploadFile } from '../../../utils/imagesToPdf'
import { CertificateReadout } from '../CertificateReadout'
import { Note } from '../../dashboard/pfa-ui'
import { UploadField } from '../UploadField'

/**
 * Dosarul PFA e la admin: ce am citit din certificate și cât mai durează.
 *
 * Se randează prin slotul `pfaPending`, ca ultim ecran al pasului — nu ca pagină care înlocuiește
 * pasul. Cât timp înlocuia pagina, apărea din secunda în care dosarul exista, adică imediat după
 * numărul de telefon: certificatele și rezumatul rămâneau în rail, dar nu se mai putea ajunge la
 * ele. Butonul „mai departe" e al runnerului, ca la orice alt ecran.
 */

/**
 * Documentele pasului PFA care au fost respinse (AI sau admin) și trebuie reîncărcate.
 * Cartea de identitate nu e aici: se încarcă la Eligibilitate și se reia de acolo.
 */
const PFA_STEP_CATEGORIES: Record<string, string> = {
  AtestatSofer: 'Atestat șofer',
}

const byNewest = (a: DocumentSummary, b: DocumentSummary) =>
  new Date(b.uploadedAtUtc).getTime() - new Date(a.uploadedAtUtc).getTime()

function rejectedPfaDocs(documents: DocumentSummary[]): DocumentSummary[] {
  return Object.keys(PFA_STEP_CATEGORIES).flatMap((category) => {
    const newest = documents.filter((d) => d.category === category).sort(byNewest)[0]
    return newest && newest.status.toLowerCase() === 'rejected' ? [newest] : []
  })
}

function PfaDocReupload({
  doc,
  pfaRegistrationId,
  onUploaded,
}: {
  doc: DocumentSummary
  pfaRegistrationId?: string | null
  onUploaded: () => Promise<unknown>
}) {
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)

  const label = PFA_STEP_CATEGORIES[doc.category] ?? doc.category

  /** Documentul pleacă de îndată ce a fost ales — nu mai există un al doilea pas de confirmat. */
  const handleUpload = async (picked: File[]) => {
    if (picked.length === 0) return
    setUploading(true)
    setUploadError(null)
    try {
      const uploadFile = await buildUploadFile(picked, label)
      await documentService.upload(uploadFile, doc.category, pfaRegistrationId ?? undefined)
      await onUploaded()
    } catch (err) {
      setUploadError(getErrorMessage(err, 'Nu am putut încărca documentul. Încearcă din nou.'))
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="o-stack o-left" style={{ gap: 12 }}>
      <Note tone="neg">Documentul „{label}” a fost respins de echipa RIDElance. Încarcă o variantă corectă mai jos.</Note>
      {uploadError && <Note tone="neg">{uploadError}</Note>}
      <UploadField label={`Reîncarcă: ${label}`} onPick={(picked) => void handleUpload(picked)} disabled={uploading} />
      {uploading && <p className="o-status">Se încarcă…</p>}
    </div>
  )
}

export function PfaPendingCard({
  documents,
  pfaRegistrationId,
  onRefresh,
}: {
  documents: DocumentSummary[]
  pfaRegistrationId?: string | null
  onRefresh: () => Promise<unknown>
}) {
  const rejectedDocs = rejectedPfaDocs(documents)
  const newestOf = (category: string) =>
    documents.filter((d) => d.category === category).sort(byNewest)[0]

  const certificate = newestOf('CertificatInregistrare')
  const constatator = newestOf('CertificatConstatator')

  return (
    <section className="o-pending">
      <div className="o-done__icon" aria-hidden>
        <LuHourglass />
      </div>
      <h2 className="o-pending__title">Dosarul tău PFA este în validare</h2>
      <p className="o-small">Te anunțăm pe email și în aplicație imediat ce e gata.</p>

      {certificate && (
        <div className="o-left" style={{ marginTop: 24 }}>
          <CertificateReadout document={certificate} />
        </div>
      )}

      {constatator && (
        <div className="o-left" style={{ marginTop: 16 }}>
          <CertificateReadout document={constatator} title="Am citit din certificatul constatator" verifyWithAnaf={false} />
        </div>
      )}

      {rejectedDocs.length > 0 && (
        <div className="o-stack" style={{ gap: 24, marginTop: 24 }}>
          {rejectedDocs.map((doc) => (
            <PfaDocReupload key={doc.id} doc={doc} pfaRegistrationId={pfaRegistrationId} onUploaded={onRefresh} />
          ))}
        </div>
      )}
    </section>
  )
}
