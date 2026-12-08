import { isDocumentRejected } from './documentVerdict'
import { LuCircleAlert, LuCircleCheck, LuRefreshCw } from 'react-icons/lu'
import { useMemo, useState } from 'react'

import { documentService, isAiPending, type DocumentSummary } from '../../services/document.service'
import { getErrorMessage } from '../../utils/errorHandler'
import { buildUploadFile } from '../../utils/imagesToPdf'
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_MB } from '../../utils/uploadValidation'
import { Badge, Button, Note } from '../dashboard/pfa-ui'
import { TwoSidedUpload } from './TwoSidedUpload'
import { UploadField } from './UploadField'

interface DocumentFirstUploadProps {
  category: string
  label: string
  /**
   * Categorii echivalente: un document încărcat în oricare dintre ele satisface cerința, exact
   * ca `AcceptedCategories` din `OnboardingSectionCatalog.cs`. Fără ele, un atestat urcat la
   * eligibilitate ar fi cerut din nou la ARR.
   */
  alsoAccepts?: string[]
  /** Numele pasului anterior de unde provine documentul, dacă nu e pasul curent. */
  fromStepLabel?: string
  /**
   * Documentul are informații pe ambele fețe (CIV): cerem două imagini, care se combină într-un
   * singur PDF. Un PDF încărcat direct se acceptă ca atare — nu-i putem număra paginile aici.
   */
  requireBothSides?: boolean
  documents: DocumentSummary[]
  pfaRegistrationId?: string | null
  /** Reîncarcă starea de onboarding după upload. */
  onUploaded?: () => void
  /**
   * Utilizatorul a cerut înlocuirea fișierului. Ecranul care avansează automat după un upload
   * reușit își anulează tranziția pe semnalul ăsta — altfel ar pleca de sub el fix când începe
   * o corectură (spec fix-uri §6).
   */
  onReplaceStarted?: () => void
  /** Documentul e singurul lucru de pe ecran: zonă de upload mare, cu instrucțiune. */
  spacious?: boolean
  /** Ce trebuie să se vadă în document. Apare în zona de upload, doar în modul `spacious`. */
  hint?: string
  /** Titlul e deja pe card (micro-pas de upload) — nu-l repetăm deasupra zonei de upload. */
  hideLabel?: boolean
}

const byNewest = (a: DocumentSummary, b: DocumentSummary) =>
  new Date(b.uploadedAtUtc).getTime() - new Date(a.uploadedAtUtc).getTime()

/**
 * Bloc „document-first": utilizatorul DOAR încarcă documentul. Datele se citesc automat pe backend
 * (OCR) și se completează singure în dosar — userul nu confirmă nimic și nu așteaptă rezultatul.
 *
 * Cele două așteptări sunt separate vizual: uploadul (progres real, din axios) și prevalidarea
 * automată (după ce fișierul a ajuns). Dacă documentul e respins, motivul apare AICI, lângă
 * documentul respins — nu într-un banner global unde nu se știe la care se referă.
 */
export function DocumentFirstUpload({
  category,
  label,
  alsoAccepts,
  fromStepLabel,
  requireBothSides = false,
  documents,
  pfaRegistrationId,
  onUploaded,
  onReplaceStarted,
  spacious = false,
  hint,
  hideLabel = false,
}: DocumentFirstUploadProps) {
  const accepted = useMemo(() => [category, ...(alsoAccepts ?? [])], [category, alsoAccepts])
  const current = useMemo(
    () => documents.filter((d) => accepted.includes(d.category)).sort(byNewest)[0] ?? null,
    [documents, accepted],
  )

  const [progress, setProgress] = useState<number | null>(null)
  const [replacing, setReplacing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const rejected =
    current !== null && isDocumentRejected(current)
  const verifying = current !== null && !rejected && isAiPending(current)
  const uploading = progress !== null

  // Documentul a trecut, dar ceva citit din el nu s-a verificat (ex. CAEN ≠ 4933). Nu blocăm
  // nimic — spunem doar că se uită un om peste el, ca să nu pară că totul e în regulă.
  const needsHumanCheck = current !== null && !rejected && !verifying && current.aiRequiresManualReview

  // Documentul vine dintr-un pas anterior: îl arătăm bifat, nu îl mai cerem o dată.
  const reused = current !== null && !rejected && fromStepLabel !== undefined

  /** Fișierul ales pleacă imediat: nu există pas de confirmare, deci nici buton de „Încarcă". */
  const upload = async (picked: File[]) => {
    if (picked.length === 0) return

    // Documentele cu două fețe nu mai trec pe aici incomplete: `TwoSidedUpload` cheamă `upload`
    // abia când are ambele fețe (sau un PDF care le conține). Verificarea de dinainte respingea
    // o singură poză cu „alege două poze deodată" — un mesaj care cerea o selecție multiplă pe
    // care mulți nu o pot face pe telefon.

    setProgress(0)
    setError(null)
    try {
      const file = await buildUploadFile(picked, label)
      if (file.size > MAX_UPLOAD_BYTES) {
        setError(`Documentul depășește ${MAX_UPLOAD_MB} MB. Încarcă mai puține imagini sau imagini mai mici.`)
        return
      }
      await documentService.upload(
        file,
        category,
        pfaRegistrationId ?? undefined,
        undefined,
        undefined,
        setProgress,
      )
      setReplacing(false)
      onUploaded?.()
    } catch (err) {
      setError(getErrorMessage(err, 'Nu am putut încărca documentul.'))
    } finally {
      setProgress(null)
    }
  }

  const showUpload = !current || replacing || rejected
  const statusChip = () => {
    if (!current) return null
    if (rejected) {
      return (
        <Badge tone="neg" icon={LuCircleAlert}>
          Respins — reîncarcă
        </Badge>
      )
    }
    if (verifying) {
      return (
        <Badge tone="neutral" icon={LuRefreshCw}>
          Se citește
        </Badge>
      )
    }
    return (
      <Badge tone="pos" icon={LuCircleCheck}>
        Încărcat
      </Badge>
    )
  }

  return (
    // Documentul respins își poartă singur semnalul, ca între trei documente să fie evident care.
    <div className={`o-doc${rejected ? ' is-flagged' : verifying ? ' is-reading' : ''}`}>
      <div className="o-doc__head">
        {!hideLabel && <p className="o-doc__label">{label}</p>}
        {statusChip()}
      </div>

      {error && <Note tone="neg">{error}</Note>}

      {rejected && <Note tone="neg">{current?.reviewNote ?? 'Document respins. Încarcă altul.'}</Note>}

      {/* Citirea automată e o stare separată de upload: fișierul a ajuns, acum se citește.
          Chip-ul „Se citește" o numește deja — aici rămâne doar bara. */}
      {verifying && <div className="o-progress" aria-hidden />}

      {needsHumanCheck && <Note tone="warn">{current?.aiSuspicionReasons?.[0] ?? 'Îl verificăm manual. Nu trebuie să faci nimic.'}</Note>}

      {current && !replacing && !rejected && (
        <div className="o-doc__file">
          <span className="o-doc__name">{reused ? `${current.originalFileName} · de la „${fromStepLabel}”` : current.originalFileName}</span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setReplacing(true)
              onReplaceStarted?.()
            }}
          >
            Înlocuiește fișierul
          </Button>
        </div>
      )}

      {showUpload && (
        <div className="o-stack" style={{ gap: 10 }}>
          {requireBothSides ? (
            <TwoSidedUpload label={label} hint={hint} disabled={uploading} onComplete={(picked) => void upload(picked)} />
          ) : (
            <UploadField
              label={current ? `Încarcă o versiune nouă: ${label}` : `Încarcă: ${label}`}
              hideLabel
              spacious={spacious}
              hint={hint}
              onPick={(picked) => void upload(picked)}
              disabled={uploading}
            />
          )}

          {uploading && (
            <div className="o-upbar" role="progressbar" aria-valuenow={progress ?? 0} aria-valuemin={0} aria-valuemax={100}>
              <div className="o-upbar__fill" style={{ width: `${progress ?? 0}%` }} />
            </div>
          )}

          {replacing && !uploading && (
            <div>
              <Button variant="ghost" onClick={() => setReplacing(false)}>
                Renunță
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
