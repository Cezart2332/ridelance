import { Button, Card, Input } from '../../dashboard/pfa-ui'
import { dashboardFaqItems } from '../dashboardData'
import type { ChatMessage } from '../types'

type SupportChatTabProps = {
  chatMessage: string
  chatMessages: ChatMessage[]
  onChatChange: (value: string) => void
  onSend: () => void
}

export function SupportChatTab({ chatMessage, chatMessages, onChatChange, onSend }: SupportChatTabProps) {
  return (
    <div className="p-stack" style={{ gap: 16 }}>
      <Card title="Întrebări frecvente">
        <div className="p-faq">
          {dashboardFaqItems.map((item) => (
            <details key={item.title}>
              <summary>{item.title}</summary>
              <div>{item.text}</div>
            </details>
          ))}
        </div>
        <div className="p-demo-contact">
          <span>Contact suport</span>
          <a href="mailto:contact@ridelance.ro">contact@ridelance.ro</a>
        </div>
      </Card>

      <Card title="Chat suport">
        <div className="p-demo-chat">
          {chatMessages.map((message, index) => (
            <div key={`${message.time}-${index}`} className={message.sender === 'Tu' ? 'p-bubble p-bubble--mine' : 'p-bubble'}>
              <div className="p-row p-row--between" style={{ gap: 12 }}>
                <span className="p-bubble__who">{message.sender}</span>
                <span className="p-subtle p-xs">{message.time}</span>
              </div>
              {message.text}
            </div>
          ))}
        </div>
        <form
          className="p-row"
          style={{ gap: 8, marginTop: 16 }}
          onSubmit={(event) => {
            event.preventDefault()
            onSend()
          }}
        >
          <Input
            value={chatMessage}
            onChange={(event) => onChatChange(event.target.value)}
            placeholder="Scrie un mesaj pentru echipă..."
            aria-label="Mesaj"
            style={{ flex: 1 }}
          />
          <Button type="submit" variant="primary">
            Trimite
          </Button>
        </form>
      </Card>
    </div>
  )
}
