import { LuCamera, LuFileText, LuFileUp, LuX } from 'react-icons/lu'
import { useEffect, useId, useMemo, useRef, useState } from 'react'

import { ACCEPTED_TYPES } from '../../utils/uploadValidation'
import { IconButton, useMediaQuery } from '../dashboard/pfa-ui'
import { MAX_UPLOAD_MB } from '../../utils/uploadValidation'

const isPdf = (f: File) => f.type === 'application/pdf'

const formatSize = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`

/** Miniatura unei imagini selectate, cu opțiune de refacere înainte de trimitere. */
function FilePreview({
  file,
  index,
  total,
  onRemove,
  disabled,
}: {
  file: File
  index: number
  total: number
  onRemove: () => void
  disabled: boolean
}) {
  const url = useMemo(() => (isPdf(file) ? null : URL.createObjectURL(file)), [file])

  useEffect(() => {
    if (!url) return
    return () => URL.revokeObjectURL(url)
  }, [url])

  return (
    <div className="o-file">
      <div className="o-file__thumb">{url ? <img src={url} alt="" /> : <LuFileText aria-hidden />}</div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <p className="o-file__name">{file.name}</p>
        <p className="o-file__meta">
          {total > 1 ? `Pagina ${index + 1} · ` : ''}
          {formatSize(file.size)}
        </p>
      </div>

      {!disabled && <IconButton size="sm" icon={LuX} label={`Șterge ${file.name}`} onClick={onRemove} />}
    </div>
  )
}

/**
 * Zonă de upload pentru un document: drag & drop, alegere din fișiere sau poză făcută pe loc.
 * Acceptă un PDF ori una sau mai multe imagini (față/verso) — imaginile multiple sunt combinate
 * într-un singur PDF la trimitere (vezi utils/imagesToPdf).
 *
 * Calitatea pozei nu se judecă aici: fișierul pleacă la server, iar OCR-ul spune dacă nu se
 * poate citi.
 *
 * Are două moduri, după cine deține fișierul:
 * - **imediat** (`onPick`): fișierul pleacă spre server de îndată ce a fost ales. Fără listă de
 *   așteptare, fără buton — părintele arată progresul.
 * - **amânat** (`files` + `onFilesChange`): fișierul rămâne aici, cu previzualizare, până când
 *   formularul din jur e trimis (ex. certificatul PFA, care merge împreună cu numele și telefonul).
 */
export function UploadField({
  label,
  files,
  onFilesChange,
  onPick,
  hideLabel = false,
  disabled = false,
  spacious = false,
  hint,
}: {
  label: string
  files?: File[]
  onFilesChange?: (files: File[]) => void
  /** Fișierele valide, imediat ce au fost alese. Prezența lui înseamnă upload automat. */
  onPick?: (files: File[]) => void
  /** Eticheta rămâne doar pentru cititoarele de ecran, când deasupra există deja un titlu. */
  hideLabel?: boolean
  disabled?: boolean
  /**
   * Zona de upload e singurul lucru de pe ecran (un micro-pas de document): primește iconiță,
   * instrucțiune și spațiu. În listele cu mai multe documente rămâne varianta compactă.
   */
  spacious?: boolean
  /** Ce trebuie să se vadă în document — apare doar în modul `spacious`. */
  hint?: string
}) {
  const inputId = useId()
  const cameraRef = useRef<HTMLInputElement | null>(null)
  // Punctul grosier („deget", nu mouse") separă telefonul de desktop mai bine decât lățimea:
  // o fereastră îngustă pe laptop tot n-are cameră de fotografiat buletinul.
  // Ambele apeluri sunt necondiționate — `||` ar sări peste al doilea hook.
  const coarsePointer = useMediaQuery('(pointer: coarse)')
  const narrowScreen = useMediaQuery('(max-width: 600px)')
  const hasCamera = coarsePointer || narrowScreen
  const [dragging, setDragging] = useState(false)

  const selected = files ?? []

  const handlePick = (picked: File[]) => {
    if (picked.length === 0) return

    const pickedPdf = picked.find(isPdf)
    // Un PDF ține loc de document întreg — nu se combină cu altceva.
    const images = picked.filter((f) => !isPdf(f))

    if (onPick) {
      // Modul imediat nu acumulează: ce s-a ales acum e documentul care pleacă. Când părintele
      // ține și lista (`files`), tot el decide ce înseamnă alegerea — nu i-o rescriem noi de
      // aici, altfel cele două surse s-ar contrazice.
      onPick(pickedPdf ? [pickedPdf] : images)
      return
    }

    if (pickedPdf) {
      onFilesChange?.([pickedPdf])
      return
    }
    // Imaginile se adaugă la cele deja selectate (un PDF existent e înlocuit).
    onFilesChange?.([...selected.filter((f) => !isPdf(f)), ...images])
  }

  const hasFiles = selected.length > 0

  const zoneClass = [
    'o-up',
    spacious && 'o-up--spacious',
    dragging ? 'is-drag' : hasFiles && 'is-active',
    disabled && 'is-disabled',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div>
      <label htmlFor={inputId} className={hideLabel ? 'o-sr' : 'o-up__label'}>
        {label}
      </label>

      <div
        onDragOver={(e) => {
          if (disabled) return
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          if (disabled) return
          e.preventDefault()
          setDragging(false)
          handlePick(Array.from(e.dataTransfer.files))
        }}
        className={zoneClass}
      >
        {spacious && (
          <div className="o-up__intro">
            <div className="o-up__icon" aria-hidden>
              <LuFileUp />
            </div>
            {hint && <p className="o-up__hint">{hint}</p>}
            <p className="o-tiny">JPG, PNG sau PDF · maximum {MAX_UPLOAD_MB} MB</p>
          </div>
        )}

        <div className="o-up__btns">
          {/* Butonul de fișiere e un <label> peste un input real — rămâne accesibil din tastatură. */}
          <label className={`o-pick${disabled ? ' is-disabled' : ''}`}>
            <LuFileUp aria-hidden />
            Alege fișier
            <input
              id={inputId}
              type="file"
              multiple
              accept={ACCEPTED_TYPES.join(',')}
              disabled={disabled}
              onChange={(e) => {
                handlePick(Array.from(e.target.files ?? []))
                e.target.value = ''
              }}
            />
          </label>

          {/* „Fă poză" are sens doar unde există o cameră de fotografiat un act. Pe desktop
              `capture` e ignorat de browser și butonul deschide același selector de fișiere,
              deci nu ar face decât să dubleze butonul de alături. */}
          {hasCamera && (
            <>
              <button type="button" className={`o-pick${disabled ? ' is-disabled' : ''}`} onClick={() => cameraRef.current?.click()} disabled={disabled}>
                <LuCamera aria-hidden />
                Fă poză
              </button>
              <input
                ref={cameraRef}
                type="file"
                hidden
                accept="image/*"
                capture="environment"
                disabled={disabled}
                onChange={(e) => {
                  handlePick(Array.from(e.target.files ?? []))
                  e.target.value = ''
                }}
              />
            </>
          )}
        </div>
      </div>

      {hasFiles && (
        <div className="o-files">
          {selected.map((file, index) => (
            <FilePreview
              key={`${file.name}-${index}`}
              file={file}
              index={index}
              total={selected.length}
              disabled={disabled}
              onRemove={() => onFilesChange?.(selected.filter((_, i) => i !== index))}
            />
          ))}
        </div>
      )}
    </div>
  )
}
