import { useEffect, useRef, useState } from 'react'
import { LuSendHorizontal } from 'react-icons/lu'

import { FaqAccordion } from '../../home/FaqSection'
import type { FaqItem } from '../../../data/faq'
import { Button, Card, Input, Loading, Note } from '../pfa-ui'
import { chatService, type ChatMessageDto } from '../../../services/chat.service'
import { getChatConnection, startChatConnection, stopChatConnection } from '../../../lib/signalr'
import { useAppSelector } from '../../../store/hooks'
import { groupMessagesByDate } from '../../../utils/chat'
import { getBucharestBusinessHoursStatus } from '../../../utils/businessHours'
import { OfficeBookingCalendar } from '../../office/OfficeBookingCalendar'
import { userService, type UserProfile } from '../../../services/user.service'
import { displayName } from '../../../utils/displayName'
import { useQuickActionIntent } from '../layout/useQuickActionIntent'
import { ChatAttachmentView } from '../../chat/ChatAttachmentView'
import { ChatAttachButton, PendingAttachment } from '../../chat/ChatAttachmentPicker'
import { useChatComposer } from '../../chat/useChatComposer'

interface SupportChatTabProps {
  /**
   * Ruta chatului cu contabilul. Lipsește la conturile care nu au contabil în platformă
   * (SRL, azi), iar atunci trimiterea către el nu se mai afișează — spec §3.5 cere aceeași
   * pagină, nu o promisiune care duce într-o rută inexistentă.
   */
  accountantChatPath?: string
  /** Întrebările frecvente ale dashboardului: altele la PFA, altele la SRL. */
  faq?: FaqItem[]
}

export function SupportChatTab({ accountantChatPath, faq = [] }: SupportChatTabProps) {
  const [roomId, setRoomId] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessageDto[]>([])
  const [chatMessage, setChatMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [noAgent, setNoAgent] = useState(false)
  const composer = useChatComposer(roomId, (sent) => setMessages((prev) => [...prev, sent]))
  const sending = composer.sending
  const [, setClockTick] = useState(0)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const messageInputRef = useRef<HTMLInputElement>(null)
  const { intent, clearIntent } = useQuickActionIntent()
  const myUserId = useAppSelector((s) => s.auth.userId) || ''
  const supportHours = getBucharestBusinessHoursStatus(10, 18)
  const [profile, setProfile] = useState<UserProfile | null>(null)

  // „Solicită asistență” din meniul „+”: cursorul ajunge direct în câmpul de mesaj, după ce
  // conversația s-a încărcat — înainte câmpul nici nu există.
  useEffect(() => {
    if (intent !== 'asistenta' || loading) return
    messageInputRef.current?.focus()
    messageInputRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    clearIntent()
  }, [intent, loading, clearIntent])

  useEffect(() => {
    userService.getProfile().then(setProfile).catch(() => {})
  }, [])

  // Bootstrap: get support room, load history, connect to hub. Rulează o dată, la montare, când
  // starea e deja cea inițială (se încarcă, fără cameră, fără mesaje).
  useEffect(() => {
    let currentRoomId: string

    chatService.getSupportRoom()
      .then(async ({ roomId: id }) => {
        currentRoomId = id;
        setRoomId(id)

        // Load message history
        const history = await chatService.getMessages(id)
        setMessages(history.messages)

        // Connect to SignalR
        const conn = getChatConnection()
        conn.off('ReceiveMessage') // Clear previous listeners
        conn.on('ReceiveMessage', (msg: ChatMessageDto) => {
          setMessages((prev) => [...prev, msg])
        })
        await startChatConnection()
        await conn.invoke('JoinRoom', id)
      })
      .catch((err) => {
        // 404 means no support agent is available yet
        if (err?.response?.status === 404) {
          setNoAgent(true)
        } else {
          console.error(err)
        }
      })
      .finally(() => setLoading(false))

    return () => {
      const conn = getChatConnection()
      if (currentRoomId) {
        conn.invoke('LeaveRoom', currentRoomId).catch(() => {})
      }
      stopChatConnection()
    }
  }, [])

  // Auto scroll to bottom when messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  useEffect(() => {
    const timer = window.setInterval(() => setClockTick((value) => value + 1), 60000)
    return () => window.clearInterval(timer)
  }, [])

  // Se poate scrie oricând: programul spune doar când vine răspunsul. Blocat în afara orelor, chatul
  // părea stricat — iar serverul oricum nu impune programul.
  const canSend = chatMessage.trim() !== '' || composer.pendingFile !== null

  const handleSend = async () => {
    if (!canSend) return
    if (await composer.send(chatMessage)) setChatMessage('')
  }

  return (
    <div className="p-stack" style={{ gap: 16 }}>
      <Card>
        {faq.length > 0 && (
          <>
            <h2 className="p-card__title" style={{ marginBottom: 16 }}>Întrebări frecvente</h2>
            <FaqAccordion items={faq} dense idPrefix="support-faq" />
            <hr className="p-hr" />
          </>
        )}

        <div className="p-small p-muted">Contact support</div>
        <a href="mailto:contact@ridelance.ro" className="p-link" style={{ display: 'inline-block', marginTop: 5, fontWeight: 800 }}>
          contact@ridelance.ro
        </a>
      </Card>

      {/* Suportul e exclusiv despre relația cu RIDElance. Problemele contabile au propriul
          canal, sub Contabilitate — altfel cele două fire de discuție se amestecă. */}
      {accountantChatPath && (
        <Note
          actions={
            <Button to={accountantChatPath} size="sm" variant="secondary">
              Deschide chat contabil
            </Button>
          }
        >
          Întrebările despre taxe, declarații sau documente se discută cu contabilul tău.
        </Note>
      )}

      <Card title="Chat suport" meta={`Program: ${supportHours.label}`}>
        {!supportHours.isOpen && (
          <div style={{ marginBottom: 16 }}>
            <Note>Acum ești în afara programului. Echipa îți răspunde în program.</Note>
          </div>
        )}

        {loading ? (
          <Loading />
        ) : noAgent ? (
          <p className="p-small p-muted" style={{ margin: 0 }}>
            Chat-ul va fi disponibil imediat ce un membru al echipei de suport preia conversația.
          </p>
        ) : (
          <>
            <div className="p-supchat">
              {groupMessagesByDate(messages).map((group) => (
                <div key={group.date}>
                  <div className="p-pchat__day">
                    <span>{group.date}</span>
                  </div>
                  <div className="p-stack" style={{ gap: 10 }}>
                    {group.messages.map((message, index) => {
                      const isMe = message.senderId.toLowerCase() === myUserId.toLowerCase()
                      return (
                        <div key={`${message.sentAtUtc}-${index}`} className={isMe ? 'p-bubble p-bubble--mine' : 'p-bubble'} style={{ alignSelf: isMe ? 'flex-end' : 'flex-start', maxWidth: '85%', minWidth: 0 }}>
                          <div className="p-row p-row--between" style={{ gap: 12 }}>
                            <span className="p-bubble__who">{isMe ? 'Tu' : message.senderName}</span>
                            <span className="p-pchat__time">
                              {new Date(message.sentAtUtc).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          {message.attachment && <ChatAttachmentView messageId={message.id} attachment={message.attachment} />}
                          {message.content && (
                            <div className="p-pchat__text" style={{ marginTop: 5 }}>
                              {message.content}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            {composer.pendingFile && <PendingAttachment file={composer.pendingFile} progress={composer.progress} onRemove={composer.clearFile} />}
            {composer.error && (
              <div style={{ marginTop: 12 }}>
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
              </div>
            )}

            <div className="p-row" style={{ gap: 8, marginTop: 16 }}>
              <ChatAttachButton disabled={sending} onPick={composer.pickFile} onError={composer.setError} />
              <Input
                ref={messageInputRef}
                style={{ flex: 1, minWidth: 0 }}
                value={chatMessage}
                onChange={(e) => setChatMessage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleSend()
                  }
                }}
                placeholder={composer.pendingFile ? 'Adaugă o descriere (opțional)...' : 'Scrie un mesaj pentru echipă...'}
                aria-label="Mesaj pentru echipă"
              />
              {/* Pe telefon, doar iconița: textul lua câmpului de mesaj jumătate din rând. */}
              <Button variant="primary" onClick={handleSend} loading={sending} disabled={sending || !canSend} aria-label="Trimite" className="p-supchat__send" icon={LuSendHorizontal}>
                <span className="p-supchat__sendlabel">Trimite</span>
              </Button>
            </div>
          </>
        )}
      </Card>

      {/* ── Programare vizită la birou ── */}
      <div>
        <h2 className="p-card__title" style={{ marginBottom: 12 }}>Programează o vizită la birou</h2>
        <OfficeBookingCalendar
          compact
          defaultName={profile ? displayName(profile) : ''}
          defaultEmail={profile?.email ?? ''}
          defaultPhone={profile?.phoneNumber ?? ''}
          key={profile ? 'with-profile' : 'no-profile'}
        />
      </div>
    </div>
  )
}
