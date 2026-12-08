import { useEffect, useState } from 'react'
import { LuCheck, LuTrash2, LuX } from 'react-icons/lu'
import { useNavigate } from 'react-router-dom'
import { useAppSelector } from '../../store/hooks'
import { Button, IconButton, Note, Skeleton, cx } from '../dashboard/pfa-ui'
import { NOTIFICATIONS_CHANGED, useNotifications } from './useNotifications'
import { notificationDestination, notificationTitle } from './notificationDestination'
import { notificationService } from '../../services/notification.service'
import { isRecurringDocumentationNotification } from '../../constants/recurringDocumentationNotification'
import { PFA_PATHS } from '../../config/pfaNavigation'

type State = ReturnType<typeof useNotifications>

export function NotificationsInbox() {
  const state = useNotifications()
  return <NotificationsPanel state={state} />
}

export function NotificationsPanel({ state, compact = false, onNavigate }: { state: State; compact?: boolean; onNavigate?: () => void }) {
  const navigate = useNavigate()
  const role = useAppSelector((s) => s.auth.role)
  const [unreadOnly, setUnreadOnly] = useState(false)
  const { notifications, loading, error, busy, unreadCount } = state
  const items = unreadOnly ? notifications.filter((n) => !n.isRead) : notifications

  // Închiderea lunii: „Încarcă bonuri” și „Nu am bonuri de încărcat”, cu luna din `sectionKey`.
  const monthlyDocs = (n: { type: string; sectionKey?: string | null }) =>
    role === 'Client' && isRecurringDocumentationNotification(n) && !!n.sectionKey && /^\d{4}-\d{2}$/.test(n.sectionKey)
  const hasMonthlyDocs = notifications.some(monthlyDocs)
  const [confirmedMonths, setConfirmedMonths] = useState<string[]>([])
  const [confirming, setConfirming] = useState<string | null>(null)
  const [confirmError, setConfirmError] = useState('')
  useEffect(() => {
    if (!hasMonthlyDocs) return undefined
    let cancelled = false
    notificationService
      .getMonthlyDocumentsConfirmations()
      .then((months) => {
        if (!cancelled) setConfirmedMonths(months)
      })
      .catch(() => {
        // Fără listă, butonul rămâne activ; confirmarea e idempotentă pe server.
      })
    return () => {
      cancelled = true
    }
  }, [hasMonthlyDocs])
  const confirmMonth = async (monthKey: string) => {
    setConfirming(monthKey)
    setConfirmError('')
    try {
      await notificationService.confirmMonthlyDocuments(monthKey)
      setConfirmedMonths((months) => [...months, monthKey])
      await state.reload()
      window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED))
    } catch {
      setConfirmError('Nu am putut confirma luna. Încearcă din nou.')
    } finally {
      setConfirming(null)
    }
  }
  return (
    <div className="p-notifs">
      <div className="p-notifs__head">
        <strong>Notificări</strong>
        <div className="p-notifs__filters">
          <button type="button" onClick={() => setUnreadOnly(false)} aria-pressed={!unreadOnly}>
            Toate
          </button>
          <button type="button" onClick={() => setUnreadOnly(true)} aria-pressed={unreadOnly}>
            Necitite ({unreadCount})
          </button>
          <button type="button" className="p-notifs__all" disabled={busy || !unreadCount} onClick={() => void state.readAll()}>
            Marchează toate ca citite
          </button>
        </div>
      </div>
      {confirmError && (
        <div className="p-notifs__note">
          <Note tone="neg" actions={<IconButton icon={LuX} label="Închide" size="sm" onClick={() => setConfirmError('')} />}>
            {confirmError}
          </Note>
        </div>
      )}
      {error && (
        <div className="p-notifs__note">
          <Note tone="neg" actions={<Button size="sm" onClick={() => void state.reload()}>Reîncearcă</Button>}>
            {error}
          </Note>
        </div>
      )}
      {loading && (
        <div className="p-notifs__loading">
          <Skeleton h={48} />
          <Skeleton h={48} />
        </div>
      )}
      {!loading && !error && !items.length && (
        <p className="p-notifs__empty">{unreadOnly ? 'Toate notificările sunt citite.' : 'Nu ai notificări momentan.'}</p>
      )}
      <ul className={cx('p-notifs__list', compact && 'p-notifs__list--compact')}>
        {items.map((n) => {
          const destination = notificationDestination(n, role)
          return (
            <li key={n.id} className={cx('p-notifs__item', !n.isRead && 'is-unread')}>
              <div className="p-notifs__top">
                {!n.isRead && <span className="p-notifs__dot" aria-label="Necitită" />}
                <strong>{notificationTitle(n)}</strong>
                {!n.isRead && (
                  <IconButton icon={LuCheck} label="Marchează ca citită" title="Marchează ca citită" size="sm" disabled={busy} onClick={() => void state.read(n.id)} />
                )}
                <IconButton icon={LuTrash2} label="Șterge notificarea" title="Șterge notificarea" size="sm" disabled={busy} onClick={() => void state.dismiss(n.id)} />
              </div>
              <p className="p-notifs__text">{n.text}</p>
              {monthlyDocs(n) && (
                <div className="p-notifs__actions">
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={busy}
                    onClick={async () => {
                      if (!n.isRead && !(await state.read(n.id))) return
                      onNavigate?.()
                      navigate(PFA_PATHS.docsRecurring)
                    }}
                  >
                    Încarcă bonuri
                  </Button>
                  {confirmedMonths.includes(n.sectionKey!) ? (
                    <span className="p-notifs__done">Luna e completă</span>
                  ) : (
                    <Button size="sm" disabled={busy || confirming === n.sectionKey} onClick={() => void confirmMonth(n.sectionKey!)}>
                      Nu am bonuri de încărcat
                    </Button>
                  )}
                </div>
              )}
              <div className="p-notifs__foot">
                <time dateTime={n.createdAtUtc}>
                  {new Date(n.createdAtUtc).toLocaleString('ro-RO', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                </time>
                {destination && !monthlyDocs(n) && (
                  <button
                    type="button"
                    className="p-notifs__open"
                    disabled={busy}
                    onClick={async () => {
                      if (!n.isRead && !(await state.read(n.id))) return
                      onNavigate?.()
                      navigate(destination)
                    }}
                  >
                    Deschide
                  </button>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
