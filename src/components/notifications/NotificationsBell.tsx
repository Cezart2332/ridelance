import { useState } from 'react'
import { LuBell } from 'react-icons/lu'
import { IconButton, Popover } from '../dashboard/pfa-ui'
import { useNotifications } from './useNotifications'
import { NotificationsPanel } from './NotificationsPanel'

export function NotificationsBell() {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const state = useNotifications()
  return (
    <>
      <IconButton
        icon={LuBell}
        label="Notificări"
        outline
        count={state.unreadCount}
        aria-expanded={!!anchor}
        onClick={(event) => {
          setAnchor(event.currentTarget)
          void state.reload()
        }}
      />
      <Popover anchor={anchor} onClose={() => setAnchor(null)} width={400} label="Notificări">
        <NotificationsPanel state={state} compact onNavigate={() => setAnchor(null)} />
      </Popover>
    </>
  )
}
