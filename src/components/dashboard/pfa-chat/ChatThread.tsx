import { useEffect, useRef, useState } from 'react'
import { LuDownload, LuFile, LuFileText, LuImageOff, LuPaperclip, LuSendHorizontal, LuX } from 'react-icons/lu'

import { CHAT_ATTACHMENT_ACCEPT, CHAT_ATTACHMENT_MAX_BYTES, chatService, type ChatAttachmentDto, type ChatMessageDto } from '../../../services/chat.service'
import { useAppSelector } from '../../../store/hooks'
import { getBucharestBusinessHoursStatus } from '../../../utils/businessHours'
import { groupMessagesByDate } from '../../../utils/chat'
import { formatFileSize } from '../../../utils/fileSize'
import { loadChatImage, PREVIEWABLE_IMAGES, saveBlob } from '../../chat/chatAttachments'
import { useChatComposer } from '../../chat/useChatComposer'
import { useChatRoom } from '../../chat/useChatRoom'
import { Dialog, Empty, FilePick, IconButton, Loading, Note, Spinner, Textarea, cx } from '../pfa-ui'

interface Props {
  getRoom: () => Promise<{ roomId: string; supportUserName?: string | null }>
  title: string
  /** Programul echipei, în ora României: [deschide, închide]. Lipsește la conversațiile echipei. */
  hours?: [number, number]
  noAgentText: string
  /** Primește referința câmpului, ca pagina să poată muta cursorul acolo. */
  inputRef?: React.RefObject<HTMLTextAreaElement | null>
  onReady?: () => void
}

/** Un fir de discuție: antet cu program, mesaje grupate pe zile, atașamente și câmpul de scris. */
export function ChatThread({ getRoom, title, hours, noAgentText, inputRef, onReady }: Props) {
  const room = useChatRoom(getRoom)
  const composer = useChatComposer(room.roomId, room.append)
  const [text, setText] = useState('')
  const [, setTick] = useState(0)
  const end = useRef<HTMLDivElement>(null)
  const ownInput = useRef<HTMLTextAreaElement>(null)
  const input = inputRef ?? ownInput
  const me = (useAppSelector((s) => s.auth.userId) || '').toLowerCase()
  const status = hours ? getBucharestBusinessHoursStatus(hours[0], hours[1]) : null

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' })
  }, [room.messages])
  useEffect(() => {
    const timer = window.setInterval(() => setTick((value) => value + 1), 60000)
    return () => window.clearInterval(timer)
  }, [])
  useEffect(() => {
    if (!room.loading) onReady?.()
  }, [room.loading, onReady])

  // Se poate scrie oricând: programul spune doar când vine răspunsul.
  const canSend = text.trim() !== '' || composer.pendingFile !== null
  const send = async () => {
    if (!canSend) return
    if (await composer.send(text)) setText('')
  }

  return (
    <section className="p-card p-chat">
      <header className="p-chat__head">
        <div style={{ minWidth: 0 }}>
          <h2 className="p-card__title">{room.agentName ? room.agentName : title}</h2>
          {status && (
            <div className="p-card__meta">
              <span className={cx('p-dot', status.isOpen ? 'p-dot--pos' : 'p-dot--idle')} /> {status.isOpen ? 'Online acum' : 'Răspundem în program'} · {status.label}
            </div>
          )}
        </div>
      </header>

      <div className="p-chat__body">
        {room.loading ? (
          <Loading />
        ) : room.noAgent ? (
          <Empty title={noAgentText} />
        ) : room.messages.length === 0 ? (
          <Empty title="Niciun mesaj încă" />
        ) : (
          groupMessagesByDate(room.messages).map((group) => (
            <div key={group.date} className="p-chat__day">
              <div className="p-chat__date">{group.date}</div>
              {group.messages.map((message, index) => (
                <Bubble key={`${message.sentAtUtc}-${index}`} message={message} mine={message.senderId.toLowerCase() === me} />
              ))}
            </div>
          ))
        )}
        <div ref={end} />
      </div>

      {!room.noAgent && !room.loading && (
        <footer className="p-chat__compose">
          {composer.error && (
            <Note tone="neg" actions={<IconButton size="sm" icon={LuX} label="Închide" onClick={() => composer.setError(null)} />}>
              {composer.error}
            </Note>
          )}
          {composer.pendingFile && (
            <div className="p-chat__pending">
              <LuPaperclip aria-hidden />
              <span className="p-ellipsis">
                {composer.pendingFile.name} · {formatFileSize(composer.pendingFile.size)}
              </span>
              {composer.progress != null ? <Spinner size="sm" /> : <IconButton size="sm" icon={LuX} label="Renunță la fișier" onClick={composer.clearFile} />}
            </div>
          )}
          <div className="p-chat__bar">
            <FilePick
              accept={CHAT_ATTACHMENT_ACCEPT}
              testId="chat-attachment-input"
              disabled={composer.sending}
              onFile={(file) => {
                const compressible = file.type.startsWith('image/') && file.type !== 'image/gif'
                if (!compressible && file.size > CHAT_ATTACHMENT_MAX_BYTES) composer.setError('Fișierul e prea mare. Limita e 25 MB.')
                else composer.pickFile(file)
              }}
            >
              {(open) => <IconButton icon={LuPaperclip} label="Atașează o poză sau un fișier" onClick={open} disabled={composer.sending} />}
            </FilePick>
            <Textarea
              ref={input}
              rows={1}
              value={text}
              aria-label="Mesaj"
              placeholder={composer.pendingFile ? 'Adaugă o descriere' : 'Scrie un mesaj'}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault()
                  void send()
                }
              }}
            />
            <button type="button" className="p-chat__send" aria-label="Trimite" disabled={composer.sending || !canSend} onClick={() => void send()}>
              {composer.sending ? <Spinner size="sm" /> : <LuSendHorizontal aria-hidden />}
            </button>
          </div>
        </footer>
      )}
    </section>
  )
}

function Bubble({ message, mine }: { message: ChatMessageDto; mine: boolean }) {
  return (
    <div className={cx('p-bubble', mine && 'p-bubble--mine')}>
      {!mine && <div className="p-bubble__who">{message.senderName}</div>}
      {message.attachment && <Attachment messageId={message.id} attachment={message.attachment} />}
      {message.content && <div className="p-bubble__text">{message.content}</div>}
      <div className="p-bubble__time">{new Date(message.sentAtUtc).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' })}</div>
    </div>
  )
}

function Attachment({ messageId, attachment }: { messageId: string; attachment: ChatAttachmentDto }) {
  const isImage = PREVIEWABLE_IMAGES.includes(attachment.contentType.toLowerCase())
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [open, setOpen] = useState(false)
  const [downloading, setDownloading] = useState(false)

  useEffect(() => {
    if (!isImage) return undefined
    let cancelled = false
    loadChatImage(messageId)
      .then((value) => !cancelled && setUrl(value))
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
        <button type="button" className="p-bubble__image" aria-label={`Deschide poza ${attachment.fileName}`} onClick={() => url && setOpen(true)}>
          {url ? <img src={url} alt={attachment.fileName} data-testid="chat-image" /> : <span className="p-skel" style={{ display: 'block', aspectRatio: '4 / 3' }} />}
        </button>
        <Dialog
          open={open}
          onClose={() => setOpen(false)}
          width={960}
          title={attachment.fileName}
          footer={
            <IconButton icon={LuDownload} label="Descarcă poza" disabled={downloading} onClick={() => void download()} />
          }
        >
          {url && <img src={url} alt={attachment.fileName} style={{ display: 'block', maxWidth: '100%', maxHeight: '70vh', margin: '0 auto', borderRadius: 8 }} />}
        </Dialog>
      </>
    )
  }

  const isPdf = attachment.contentType.toLowerCase() === 'application/pdf'
  const FileIcon = failed && isImage ? LuImageOff : isPdf ? LuFileText : LuFile
  return (
    <button type="button" className="p-bubble__file" aria-label={`Descarcă ${attachment.fileName}`} disabled={downloading} onClick={() => void download()}>
      <span className={cx('p-item__icon', isPdf ? 'p-item__icon--neg' : 'p-item__icon--accent')}>
        <FileIcon aria-hidden />
      </span>
      <span style={{ minWidth: 0, flex: 1 }}>
        <span className="p-ellipsis" style={{ display: 'block', fontWeight: 550 }}>
          {attachment.fileName}
        </span>
        <span className="p-xs p-subtle">{failed ? 'Nu am putut deschide fișierul' : formatFileSize(attachment.size)}</span>
      </span>
      {downloading ? <Spinner size="sm" /> : <LuDownload aria-hidden style={{ width: 16, height: 16, color: 'var(--ink-3)' }} />}
    </button>
  )
}
