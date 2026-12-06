import { useCallback, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { LuArrowRight, LuMessagesSquare } from 'react-icons/lu'

import { ChatThread } from '../../components/dashboard/pfa-chat/ChatThread'
import { Button, Card, Empty, Page, PageHeader, Search } from '../../components/dashboard/pfa-ui'
import { chatService } from '../../services/chat.service'
import { clientName, initials, matchesSearch, relativeTime, type ClientSummary } from './clients/clientModel'
import { useClients } from './clients/clientsStore'
import { useIsDesktop } from './useIsDesktop'

function Thread({ client, onOpenClient }: { client: ClientSummary; onOpenClient: () => void }) {
  const getRoom = useCallback(async () => ({ roomId: await chatService.getOrCreateRoom(client.userId) }), [client.userId])
  return (
    <div className="a-chat a-chat--inbox">
      <div className="a-chat__bar">
        <span className="p-strong p-ellipsis">{clientName(client)}</span>
        <Button variant="link" size="sm" iconRight={LuArrowRight} onClick={onOpenClient}>
          Fișa clientului
        </Button>
      </div>
      <ChatThread key={client.userId} getRoom={getRoom} title={clientName(client)} noAgentText="Conversația nu a putut fi deschisă." />
    </div>
  )
}

/** Conversațiile de suport cu clienții: lista în stânga, firul în dreapta. */
export function MessagesPage({ onOpenClient }: { onOpenClient: (client: ClientSummary) => void }) {
  const { clients } = useClients()
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const desktop = useIsDesktop()
  const selected = clients.find((client) => client.userId === params.get('user')) ?? null

  const list = useMemo(
    () =>
      clients
        .filter((client) => !client.deletedAtUtc && matchesSearch(client, search))
        .sort((a, b) => (b.lastActivityAtUtc ?? '').localeCompare(a.lastActivityAtUtc ?? '')),
    [clients, search],
  )

  const select = (client: ClientSummary | null) => {
    const next = new URLSearchParams(params)
    next.set('tab', 'chat')
    if (client) next.set('user', client.userId)
    else next.delete('user')
    setParams(next)
  }

  const showList = desktop || !selected
  return (
    <Page>
      {showList && <PageHeader title="Mesaje" />}
      <div className="a-inbox">
        {showList && (
          <Card bare className="a-inbox__list">
            <div style={{ padding: 10 }}>
              <Search value={search} onChange={setSearch} placeholder="Caută un client" />
            </div>
            <ul className="p-list">
              {list.slice(0, 200).map((client) => (
                <li key={client.id} style={{ padding: 0 }}>
                  <button type="button" className="a-inbox__row" aria-current={selected?.userId === client.userId ? 'true' : undefined} onClick={() => select(client)}>
                    <span className="a-person__avatar" aria-hidden>
                      {initials(clientName(client)) || '?'}
                    </span>
                    <span style={{ minWidth: 0, flex: 1 }}>
                      <span className="a-person__name p-ellipsis" style={{ display: 'block' }}>{clientName(client)}</span>
                      <span className="a-person__meta p-ellipsis" style={{ display: 'block' }}>{relativeTime(client.lastActivityAtUtc)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        )}
        {(desktop || selected) &&
          (selected ? (
            <Thread client={selected} onOpenClient={() => onOpenClient(selected)} />
          ) : (
            <Card className="a-inbox__empty">
              <Empty icon={LuMessagesSquare} title="Alege un client" />
            </Card>
          ))}
      </div>
    </Page>
  )
}
