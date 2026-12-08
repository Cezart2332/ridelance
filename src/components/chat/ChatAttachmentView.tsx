import { useEffect, useState } from 'react'
import { LuDownload, LuFile, LuFileText, LuImageOff, LuX } from 'react-icons/lu'

import { FullScreen, Skeleton, Spinner, cx } from '../dashboard/pfa-ui'

import { chatService, type ChatAttachmentDto } from '../../services/chat.service'
import { formatFileSize } from '../../utils/fileSize'

import { PREVIEWABLE_IMAGES, loadChatImage, saveBlob } from './chatAttachments'

/**
 * Fișierul dintr-un mesaj. Pozele se văd direct în conversație, ca pe WhatsApp: în bulă, cu
 * proporțiile lor, iar la click se deschid pe tot ecranul. Restul fișierelor apar ca un card cu
 * nume și mărime, descărcabil. Conținutul vine cu autentificarea utilizatorului.
 */
export function ChatAttachmentView({ messageId, attachment }: { messageId: string; attachment: ChatAttachmentDto }) {
  const isImage = PREVIEWABLE_IMAGES.includes(attachment.contentType.toLowerCase())
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [open, setOpen] = useState(false)
  const [downloading, setDownloading] = useState(false)

  useEffect(() => {
    if (!isImage) return undefined
    let cancelled = false
    loadChatImage(messageId)
      .then((url) => !cancelled && setImageUrl(url))
      .catch(() => !cancelled && setFailed(true))
    return () => {
      cancelled = true
    }
  }, [isImage, messageId])

  const download = async () => {
    setDownloading(true)
    try {
      saveBlob(await chatService.downloadAttachment(messageId), attachment.fileName)
    } catch {
      setFailed(true)
    } finally {
      setDownloading(false)
    }
  }

  if (isImage && !failed) {
    return (
      <>
        <button
          type="button"
          className="p-chatimg"
          onClick={() => imageUrl && setOpen(true)}
          aria-label={`Deschide poza ${attachment.fileName}`}
        >
          {imageUrl ? (
            <img src={imageUrl} alt={attachment.fileName} data-testid="chat-image" />
          ) : (
            <Skeleton h="auto" style={{ aspectRatio: '4 / 3' }} />
          )}
        </button>

        <FullScreen open={open} onClose={() => setOpen(false)} label={attachment.fileName} className="p-chatview">
          <div className="p-chatview__bar">
            <span className="p-ellipsis">{attachment.fileName}</span>
            <button type="button" onClick={() => void download()} disabled={downloading} aria-label="Descarcă poza" title="Descarcă">
              {downloading ? <Spinner size="sm" /> : <LuDownload aria-hidden />}
            </button>
            <button type="button" onClick={() => setOpen(false)} aria-label="Închide">
              <LuX aria-hidden />
            </button>
          </div>
          {/* Click pe fundal închide, ca pe telefon; pe poză nu. */}
          <div className="p-chatview__stage" onClick={() => setOpen(false)}>
            {imageUrl && <img src={imageUrl} alt={attachment.fileName} onClick={(e) => e.stopPropagation()} />}
          </div>
        </FullScreen>
      </>
    )
  }

  const isPdf = attachment.contentType.toLowerCase() === 'application/pdf'
  const Icon = failed && isImage ? LuImageOff : isPdf ? LuFileText : LuFile

  return (
    <button
      type="button"
      className="p-chatfile"
      onClick={() => void download()}
      disabled={downloading}
      aria-label={`Descarcă ${attachment.fileName}`}
    >
      <span className={cx('p-chatfile__icon', isPdf && 'p-chatfile__icon--pdf')}>
        <Icon aria-hidden />
      </span>
      <span className="p-chatfile__text">
        <strong className="p-ellipsis">{attachment.fileName}</strong>
        <small>{failed ? 'Nu am putut deschide fișierul. Încearcă din nou.' : formatFileSize(attachment.size)}</small>
      </span>
      {downloading ? <Spinner size="sm" /> : <LuDownload aria-hidden className="p-chatfile__dl" />}
    </button>
  )
}
