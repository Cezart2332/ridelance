import { useCallback, useEffect, useRef, useState } from 'react'
import { LuCalendarDays, LuMail, LuMessagesSquare } from 'react-icons/lu'

import { PFA_DASHBOARD_FAQ } from '../../../../data/faq'
import { chatService } from '../../../../services/chat.service'
import { userService, type UserProfile } from '../../../../services/user.service'
import { displayName } from '../../../../utils/displayName'
import { OfficeBookingCalendar } from '../../../office/OfficeBookingCalendar'
import { useQuickActionIntent } from '../../layout/useQuickActionIntent'
import { ChatThread } from '../../pfa-chat/ChatThread'
import { Button, Card, Dialog, Page, PageHeader } from '../../pfa-ui'

/**
 * Suport RIDElance: chatul cu echipa, întrebările frecvente și programarea la birou. Problemele
 * contabile au canalul lor (Chat contabil), ca firele să nu se amestece.
 */
export function SupportPage({ accountantChatPath }: { accountantChatPath?: string }) {
  const { intent, clearIntent } = useQuickActionIntent()
  const input = useRef<HTMLTextAreaElement>(null)
  const [visit, setVisit] = useState(false)
  const [profile, setProfile] = useState<UserProfile | null>(null)

  useEffect(() => {
    userService.getProfile().then(setProfile).catch(() => {})
  }, [])

  // „Cerere de asistență” din „Adaugă”: cursorul ajunge în câmpul de mesaj după încărcare.
  const onReady = useCallback(() => {
    if (intent !== 'asistenta') return
    input.current?.focus()
    clearIntent()
  }, [intent, clearIntent])

  return (
    <Page>
      <PageHeader
        title="Suport"
        actions={
          <Button variant="ghost" icon={LuMail} href="mailto:contact@ridelance.ro">
            contact@ridelance.ro
          </Button>
        }
      />
      <div className="p-grid p-grid--main">
        <ChatThread getRoom={chatService.getSupportRoom} title="Echipa RIDElance" hours={[10, 18]} noAgentText="Chatul se deschide când cineva din echipă preia conversația." inputRef={input} onReady={onReady} />
        <div className="p-stack">
          {accountantChatPath && (
            <Card variant="muted">
              <div className="p-row" style={{ gap: 12 }}>
                <span className="p-item__icon p-item__icon--accent">
                  <LuMessagesSquare aria-hidden />
                </span>
                <div className="p-small" style={{ flex: 1 }}>
                  Taxe, declarații, documente: <strong>contabilul tău</strong>.
                </div>
                <Button size="sm" to={accountantChatPath}>
                  Deschide
                </Button>
              </div>
            </Card>
          )}
          <Card title="Întrebări frecvente">
            <div className="p-faq">
              {PFA_DASHBOARD_FAQ.map((item) => (
                <details key={item.q}>
                  <summary>{item.q}</summary>
                  <div>{item.a}</div>
                </details>
              ))}
            </div>
          </Card>
          <Card>
            <div className="p-row" style={{ gap: 12 }}>
              <span className="p-item__icon">
                <LuCalendarDays aria-hidden />
              </span>
              <div className="p-small p-strong" style={{ flex: 1 }}>
                Vizită la birou
              </div>
              <Button size="sm" onClick={() => setVisit(true)}>
                Programează
              </Button>
            </div>
          </Card>
        </div>
      </div>

      <Dialog open={visit} onClose={() => setVisit(false)} width={720} title="Programează o vizită la birou">
        <OfficeBookingCalendar
          compact
          defaultName={profile ? displayName(profile) : ''}
          defaultEmail={profile?.email ?? ''}
          defaultPhone={profile?.phoneNumber ?? ''}
          key={profile ? 'with-profile' : 'no-profile'}
        />
      </Dialog>
    </Page>
  )
}
