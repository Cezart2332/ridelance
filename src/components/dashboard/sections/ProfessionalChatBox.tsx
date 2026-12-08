import { useState, useEffect, useRef } from 'react'
import { LuInbox, LuSendHorizontal } from 'react-icons/lu'

import { Card, Empty, IconButton, Input, Loading, Note } from '../pfa-ui'
import { chatService, type ChatMessageDto } from '../../../services/chat.service'
import { getChatConnection, startChatConnection } from '../../../lib/signalr'
import { useAppSelector } from '../../../store/hooks'
import { groupMessagesByDate } from '../../../utils/chat'
import { ChatAttachmentView } from '../../chat/ChatAttachmentView'
import { ChatAttachButton, PendingAttachment } from '../../chat/ChatAttachmentPicker'
import { useChatComposer } from '../../chat/useChatComposer'

interface ProfessionalChatBoxProps {
  clientUserId: string
  clientName: string
}

export function ProfessionalChatBox({ clientUserId, clientName }: ProfessionalChatBoxProps) {
  const [roomId, setRoomId] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessageDto[]>([])
  const [chatMessage, setChatMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const composer = useChatComposer(roomId, (sent) => setMessages((prev) => [...prev, sent]))
  const sending = composer.sending
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const myUserId = useAppSelector((s) => s.auth.userId) || ''
  const myRole = useAppSelector((s) => s.auth.role) || ''

  useEffect(() => {
    let currentRoomId: string | null = null
    let disposed = false
    let joined = false
    const conn = getChatConnection()
    const onMessage = (msg: ChatMessageDto) => {
      if (disposed || (myRole === 'Contabil' && msg.senderRole === 'Admin')) return
      setMessages((prev) => [...prev, msg])
    }

    const loadChat = async () => {
      setLoading(true)
      setLoadError(null)
      try {
        const id = await chatService.getOrCreateRoom(clientUserId)
        if (disposed) return
        currentRoomId = id
        setRoomId(id)

        const history = await chatService.getMessages(id)
        if (disposed) return
        setMessages(history.messages)

        conn.on('ReceiveMessage', onMessage)
        await startChatConnection()
        if (disposed) return
        await conn.invoke('JoinRoom', id)
        joined = true
      } catch (err) {
        if (disposed) return
        console.error('Eroare la încărcarea chat-ului', err)
        setLoadError('Conversația nu a putut fi încărcată complet. Redeschide fila Mesaje pentru a reîncerca.')
      } finally {
        if (!disposed) setLoading(false)
      }
    }

    loadChat()

    return () => {
      disposed = true
      conn.off('ReceiveMessage', onMessage)
      if (currentRoomId && joined) {
        conn.invoke('LeaveRoom', currentRoomId).catch(() => {})
      }
    }
  }, [clientUserId, myRole])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const canSend = chatMessage.trim() !== '' || composer.pendingFile !== null

  const handleSend = async () => {
    if (!canSend) return
    if (await composer.send(chatMessage)) setChatMessage('')
  }

  return (
    <Card title={`Mesaje · ${clientName}`} className="p-pchat">
      <div className="p-pchat__list">
        {loading ? (
          <Loading />
        ) : messages.length === 0 ? (
          <div className="p-pchat__empty">
            <Empty icon={LuInbox} title="Niciun mesaj încă." />
          </div>
        ) : (
          <div className="p-stack" style={{ gap: 12 }}>
            {groupMessagesByDate(messages).map((group) => (
              <div key={group.date}>
                <div className="p-pchat__day">
                  <span>{group.date}</span>
                </div>
                <div className="p-stack" style={{ gap: 12 }}>
                  {group.messages.map((message, index) => {
                    const isMe = message.senderId.toLowerCase() === myUserId.toLowerCase()
                    return (
                      <div key={`${message.sentAtUtc}-${index}`} className={isMe ? 'p-pchat__line is-mine' : 'p-pchat__line'}>
                        <div className={isMe ? 'p-bubble p-bubble--mine' : 'p-bubble'}>
                          {message.attachment && <ChatAttachmentView messageId={message.id} attachment={message.attachment} />}
                          {message.content && (
                            <div className="p-pchat__text" style={message.attachment ? { marginTop: 6 } : undefined}>
                              {message.content}
                            </div>
                          )}
                          <div className="p-pchat__time">
                            {new Date(message.sentAtUtc).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' })}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {loadError && (
        <div style={{ marginBottom: 12 }}>
          <Note tone="neg">{loadError}</Note>
        </div>
      )}
      {composer.pendingFile && (
        <div style={{ marginBottom: 12 }}>
          <PendingAttachment file={composer.pendingFile} progress={composer.progress} onRemove={composer.clearFile} />
        </div>
      )}
      {composer.error && (
        <div style={{ marginBottom: 12 }}>
          <Note tone="neg" actions={<button type="button" className="p-btn p-btn--ghost p-btn--sm" onClick={() => composer.setError(null)}>Închide</button>}>
            {composer.error}
          </Note>
        </div>
      )}

      <div className="p-row" style={{ gap: 8 }}>
        <ChatAttachButton disabled={!roomId || sending} onPick={composer.pickFile} onError={composer.setError} />
        <Input
          aria-label={`Mesaj pentru ${clientName}`}
          style={{ flex: 1 }}
          placeholder={composer.pendingFile ? 'Adaugă o descriere (opțional)...' : 'Scrie un mesaj...'}
          value={chatMessage}
          onChange={(e) => setChatMessage(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              handleSend()
            }
          }}
        />
        <IconButton
          icon={LuSendHorizontal}
          label="Trimite mesaj"
          className="p-pchat__send"
          onClick={handleSend}
          disabled={!roomId || !canSend || sending}
        />
      </div>
    </Card>
  )
}
