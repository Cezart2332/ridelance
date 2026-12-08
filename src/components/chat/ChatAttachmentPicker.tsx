import { useRef, useState } from 'react'
import { LuPaperclip, LuX } from 'react-icons/lu'

import { IconButton } from '../dashboard/pfa-ui'

import { CHAT_ATTACHMENT_ACCEPT, CHAT_ATTACHMENT_MAX_BYTES } from '../../services/chat.service'
import { formatFileSize } from '../../utils/fileSize'

/** Butonul de atașare: alege un fișier, îl verifică și îl ține până la „Trimite”. */
export function ChatAttachButton({
  disabled,
  onPick,
  onError,
}: {
  disabled?: boolean
  onPick: (file: File) => void
  onError: (message: string) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        hidden
        accept={CHAT_ATTACHMENT_ACCEPT}
        data-testid="chat-attachment-input"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (!file) return
          // Pozele (în afară de GIF) se micșorează înainte de upload; restul trebuie să intre în limită.
          const compressible = file.type.startsWith('image/') && file.type !== 'image/gif'
          if (!compressible && file.size > CHAT_ATTACHMENT_MAX_BYTES) {
            onError('Fișierul e prea mare. Limita e 25 MB.')
            return
          }
          onPick(file)
        }}
      />
      <IconButton
        icon={LuPaperclip}
        label="Atașează o poză sau un fișier"
        title="Atașează o poză sau un fișier"
        onClick={() => inputRef.current?.click()}
        disabled={disabled}
      />
    </>
  )
}

/**
 * Fișierul ales, încă netrimis, deasupra câmpului de mesaj. O poză apare ca miniatură (dacă
 * browserul o poate afișa), restul ca un chip cu nume și mărime.
 */
export function PendingAttachment(props: { file: File; progress: number | null; onRemove: () => void }) {
  // Alt fișier ales = altă miniatură: componenta se montează din nou.
  const { file } = props
  return <PendingAttachmentView key={`${file.name}-${file.size}-${file.lastModified}`} {...props} />
}

function PendingAttachmentView({
  file,
  progress,
  onRemove,
}: {
  file: File
  progress: number | null
  onRemove: () => void
}) {
  // Nu se eliberează la demontare: în StrictMode componenta se demontează o dată imediat și
  // miniatura ar rămâne goală. Câteva URL-uri de poze alese într-o sesiune nu contează.
  const [previewUrl] = useState(() => (file.type.startsWith('image/') ? URL.createObjectURL(file) : null))
  const [previewFailed, setPreviewFailed] = useState(false)

  const uploading = progress != null

  return (
    <div className="p-chatpend">
      {previewUrl && !previewFailed ? (
        <div className="p-chatpend__row">
          <div className="p-chatpend__thumb">
            <img
              src={previewUrl}
              alt={file.name}
              data-testid="chat-pending-preview"
              onError={() => setPreviewFailed(true)}
              style={{ opacity: uploading ? 0.6 : 1 }}
            />
            {!uploading && (
              <button type="button" className="p-chatpend__remove" onClick={onRemove} aria-label="Renunță la poză">
                <LuX aria-hidden />
              </button>
            )}
          </div>
          <span className="p-chatpend__caption p-ellipsis">
            {uploading ? 'Se trimite poza…' : 'Poză gata de trimis. Poți adăuga o descriere.'}
          </span>
        </div>
      ) : (
        <span className="p-chatpend__chip">
          <LuPaperclip aria-hidden />
          <span className="p-ellipsis">{`${file.name} · ${formatFileSize(file.size)}`}</span>
          {!uploading && (
            <button type="button" onClick={onRemove} aria-label="Renunță la fișier">
              <LuX aria-hidden />
            </button>
          )}
        </span>
      )}
      {uploading && (
        <div className="p-chatpend__progress" role="progressbar" aria-label="Se încarcă fișierul" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
          <span style={{ width: `${progress}%` }} />
        </div>
      )}
    </div>
  )
}
