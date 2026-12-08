import { useEffect, useRef, useState } from 'react'

import { getChatConnection, startChatConnection, stopChatConnection } from '../../../lib/signalr'
import { chatService, type ChatMessageDto } from '../../../services/chat.service'
import { useAppSelector } from '../../../store/hooks'
import { getBucharestBusinessHoursStatus } from '../../../utils/businessHours'
import { ChatAttachmentView } from '../../chat/ChatAttachmentView'
import { ChatAttachButton, PendingAttachment } from '../../chat/ChatAttachmentPicker'
import { useChatComposer } from '../../chat/useChatComposer'
import { Button, Dialog, Input, Note, Spinner } from '../../dashboard/pfa-ui'

interface SupportChatDialogProps {
  open: boolean
  onClose: () => void
  /** Când chatul e închis (în afara programului), omul are totuși unde scrie. */
  onEmail: () => void
  /** Pasul de la care s-a cerut ajutor — pus în câmp la primul mesaj, ca să nu mai fie întrebat. */
  stepLabel?: string
}

/**
 * Chatul cu suportul, din onboarding. Aceeași cameră ca în dashboard (`chat/support-room`): ce
 * scrie omul acum rămâne în conversația pe care o regăsește după ce intră în cont.
 */
export function SupportChatDialog({ open, onClose, onEmail, stepLabel }: SupportChatDialogProps) {
  return (
    <Dialog open={open} onClose={onClose} title="Scrie-ne pe chat" width={600}>
      {/* Conexiunea se deschide doar cât dialogul e deschis. */}
      {open && <SupportChat onEmail={onEmail} stepLabel={stepLabel} />}
    </Dialog>
  )
}

function SupportChat({ onEmail, stepLabel }: Pick<SupportChatDialogProps, 'onEmail' | 'stepLabel'>) {
  const [roomId, setRoomId] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessageDto[]>([])
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(true)
  const [unavailable, setUnavailable] = useState(false)
  const composer = useChatComposer(roomId, (sent) => setMessages((prev) => [...prev, sent]))
  const endRef = useRef<HTMLDivElement>(null)
  const myUserId = useAppSelector((s) => s.auth.userId) || ''
  const hours = getBucharestBusinessHoursStatus(10, 18)

  useEffect(() => {
    let joined: string | null = null
    let cancelled = false

    chatService
      .getSupportRoom()
      .then(async ({ roomId: id }) => {
        if (cancelled) return
        setRoomId(id)
        const history = await chatService.getMessages(id)
        if (cancelled) return
        setMessages(history.messages)
        // Prima întrebare pleacă cu pasul în ea; o conversație deja începută nu mai are nevoie.
        if (history.messages.length === 0 && stepLabel) setText(`Am o întrebare la pasul „${stepLabel}”: `)

        setLoading(false)

        // Fără conexiune în timp real, conversația rămâne vizibilă; trimiterea arată eroarea ei.
        const conn = getChatConnection()
        conn.off('ReceiveMessage')
        conn.on('ReceiveMessage', (msg: ChatMessageDto) => {
          setMessages((prev) => [...prev, msg])
        })
        try {
          await startChatConnection()
          await conn.invoke('JoinRoom', id)
          joined = id
        } catch {
          // Istoricul rămâne pe ecran; o trimitere eșuată își arată singură eroarea.
        }
      })
      .catch(() => {
        if (!cancelled) setUnavailable(true)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
      const conn = getChatConnection()
      conn.off('ReceiveMessage')
      if (joined) conn.invoke('LeaveRoom', joined).catch(() => {})
      void stopChatConnection()
    }
  }, [stepLabel])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Se poate scrie oricând; programul spune doar când vine răspunsul.
  const canSend = text.trim() !== '' || composer.pendingFile !== null

  const send = async () => {
    if (!canSend) return
    if (await composer.send(text)) setText('')
  }

  if (loading) {
    return (
      <div className="o-loading" style={{ padding: '32px 0' }}>
        <Spinner />
      </div>
    )
  }

  if (unavailable) {
    return (
      <div className="o-stack" style={{ gap: 16 }}>
        <p className="o-small">Chatul nu e disponibil acum. Scrie-ne pe email și îți răspundem în maximum 24 de ore.</p>
        <Button variant="primary" block onClick={onEmail}>
          Trimite un email
        </Button>
      </div>
    )
  }

  return (
    <div className="o-chat" data-testid="onboarding-support-chat">
      <p className="o-small">Program: {hours.label}</p>

      {!hours.isOpen && (
        <Note
          actions={
            <Button size="sm" onClick={onEmail}>
              Trimite email
            </Button>
          }
        >
          Acum ești în afara programului. Poți scrie oricând: îți răspundem în program.
        </Note>
      )}

      <div className="o-chat__log">
        {messages.length === 0 && <p className="o-chat__empty">Spune-ne unde te-ai blocat. Poți atașa și o poză cu documentul.</p>}
        {messages.map((message, index) => {
          const isMe = message.senderId.toLowerCase() === myUserId.toLowerCase()
          return (
            <div key={`${message.sentAtUtc}-${index}`} className={`o-msg${isMe ? ' is-me' : ''}`}>
              <div className="o-msg__head">
                <span className="o-msg__who">{isMe ? 'Tu' : message.senderName}</span>
                <span className="o-msg__at">{new Date(message.sentAtUtc).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' })}</span>
              </div>
              {message.attachment && <ChatAttachmentView messageId={message.id} attachment={message.attachment} />}
              {message.content && <p className="o-msg__text">{message.content}</p>}
            </div>
          )
        })}
        <div ref={endRef} />
      </div>

      {composer.pendingFile && <PendingAttachment file={composer.pendingFile} progress={composer.progress} onRemove={composer.clearFile} />}
      {composer.error && (
        <Note
          tone="neg"
          actions={
            <Button size="sm" variant="ghost" onClick={() => composer.setError(null)}>
              Închide
            </Button>
          }
        >
          {composer.error}
        </Note>
      )}

      <div className="o-chat__compose">
        <ChatAttachButton disabled={composer.sending} onPick={composer.pickFile} onError={composer.setError} />
        <Input
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              void send()
            }
          }}
          placeholder={composer.pendingFile ? 'Adaugă o descriere (opțional)...' : 'Scrie un mesaj...'}
          aria-label="Mesaj pentru suport"
        />
        <Button variant="primary" onClick={() => void send()} loading={composer.sending} disabled={!canSend}>
          Trimite
        </Button>
      </div>
    </div>
  )
}
