import { useEffect, useState } from 'react'

import { chatService, type ChatMessageDto } from '../../services/chat.service'
import { getChatConnection, startChatConnection, stopChatConnection } from '../../lib/signalr'

/**
 * O conversație: camera, istoricul și mesajele noi prin SignalR. `noAgent` când serverul răspunde
 * 404 (încă nu a preluat nimeni contul).
 */
export function useChatRoom(getRoom: () => Promise<{ roomId: string; supportUserName?: string | null }>) {
  const [roomId, setRoomId] = useState<string | null>(null)
  const [agentName, setAgentName] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessageDto[]>([])
  const [loading, setLoading] = useState(true)
  const [noAgent, setNoAgent] = useState(false)

  useEffect(() => {
    let currentRoomId: string | null = null
    let cancelled = false
    getRoom()
      .then(async ({ roomId: id, supportUserName }) => {
        if (cancelled) return
        currentRoomId = id
        setRoomId(id)
        setAgentName(supportUserName ?? null)
        const history = await chatService.getMessages(id)
        if (cancelled) return
        setMessages(history.messages)
        const conn = getChatConnection()
        conn.off('ReceiveMessage')
        conn.on('ReceiveMessage', (msg: ChatMessageDto) => setMessages((prev) => [...prev, msg]))
        await startChatConnection()
        await conn.invoke('JoinRoom', id)
      })
      .catch((err) => {
        if (err?.response?.status === 404) setNoAgent(true)
        else console.error(err)
      })
      .finally(() => !cancelled && setLoading(false))

    return () => {
      cancelled = true
      const conn = getChatConnection()
      if (currentRoomId) conn.invoke('LeaveRoom', currentRoomId).catch(() => {})
      stopChatConnection()
    }
    // Camera se cere o singură dată, la montare.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const append = (message: ChatMessageDto) => setMessages((prev) => [...prev, message])

  return { roomId, agentName, messages, loading, noAgent, append }
}
