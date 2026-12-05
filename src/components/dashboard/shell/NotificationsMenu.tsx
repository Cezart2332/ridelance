import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LuBell, LuCheck, LuTrash2 } from 'react-icons/lu'

import { useAppSelector } from '../../../store/hooks'
import { NOTIFICATIONS_CHANGED, useNotifications } from '../../notifications/useNotifications'
import { notificationDestination, notificationTitle } from '../../notifications/notificationDestination'
import { notificationService } from '../../../services/notification.service'
import { isRecurringDocumentationNotification } from '../../../constants/recurringDocumentationNotification'
import { PFA_PATHS } from '../../../config/pfaNavigation'
import { Button, IconButton, Note, Popover, Segmented, Skeleton, useMenu } from '../pfa-ui'

const when = (iso: string) =>
  new Date(iso).toLocaleString('ro-RO', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })

/** Clopoțelul din antet și lista lui. Aceeași logică ca inboxul comun, în kitul PFA. */
export function NotificationsMenu() {
  const menu = useMenu()
  const state = useNotifications()
  const navigate = useNavigate()
  const role = useAppSelector((s) => s.auth.role)
  const [filter, setFilter] = useState<'all' | 'unread'>('all')
  const [confirmedMonths, setConfirmedMonths] = useState<string[]>([])
  const [confirming, setConfirming] = useState<string | null>(null)
  const [confirmError, setConfirmError] = useState('')
  const { notifications, loading, error, busy, unreadCount } = state
  const items = filter === 'unread' ? notifications.filter((n) => !n.isRead) : notifications

  const monthlyDocs = (n: { type: string; sectionKey?: string | null }) =>
    role === 'Client' && isRecurringDocumentationNotification(n) && !!n.sectionKey && /^\d{4}-\d{2}$/.test(n.sectionKey)
  const hasMonthlyDocs = notifications.some(monthlyDocs)

  useEffect(() => {
    if (!hasMonthlyDocs) return undefined
    let cancelled = false
    notificationService
      .getMonthlyDocumentsConfirmations()
      .then((months) => !cancelled && setConfirmedMonths(months))
      .catch(() => {})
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

  const open = async (id: string, isRead: boolean, to: string) => {
    if (!isRead && !(await state.read(id))) return
    menu.close()
    navigate(to)
  }

  return (
    <>
      <IconButton
        icon={LuBell}
        label="Notificări"
        outline
        count={unreadCount}
        aria-expanded={menu.open}
        onClick={(event) => {
          menu.toggle(event)
          void state.reload()
        }}
      />
      <Popover anchor={menu.anchor} onClose={menu.close} width={380} label="Notificări">
        <div className="p-row p-row--between" style={{ padding: '8px 8px 10px' }}>
          <Segmented
            label="Filtru notificări"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'Toate' },
              { value: 'unread', label: `Necitite${unreadCount ? ` · ${unreadCount}` : ''}` },
            ]}
          />
          <Button variant="link" size="sm" disabled={busy || !unreadCount} onClick={() => void state.readAll()}>
            Citește tot
          </Button>
        </div>
        <div className="p-menu-sep" style={{ margin: '0 -5px' }} />
        {(confirmError || error) && (
          <div style={{ padding: 8 }}>
            <Note tone="neg" actions={error ? <Button size="sm" onClick={() => void state.reload()}>Reîncearcă</Button> : undefined}>
              {confirmError || error}
            </Note>
          </div>
        )}
        {loading && (
          <div className="p-stack p-stack--sm" style={{ padding: 10 }}>
            <Skeleton h={44} />
            <Skeleton h={44} />
          </div>
        )}
        {!loading && !error && !items.length && (
          <p className="p-muted p-small" style={{ padding: '28px 12px', textAlign: 'center' }}>
            {filter === 'unread' ? 'Ai citit tot.' : 'Nicio notificare.'}
          </p>
        )}
        <ul style={{ maxHeight: 'min(440px, 62dvh)', overflowY: 'auto' }}>
          {items.map((n) => {
            const destination = notificationDestination(n, role)
            const monthly = monthlyDocs(n)
            return (
              <li key={n.id} style={{ padding: '10px 10px 10px 12px', borderRadius: 8, position: 'relative' }}>
                <div className="p-row p-row--top" style={{ gap: 10 }}>
                  <span
                    className="p-dot"
                    aria-label={n.isRead ? undefined : 'Necitită'}
                    style={{ marginTop: 6, color: n.isRead ? 'transparent' : 'var(--accent)' }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="p-strong p-small">{notificationTitle(n)}</div>
                    <p className="p-muted" style={{ fontSize: 13, marginTop: 2, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>
                      {n.text}
                    </p>
                    <div className="p-row p-row--wrap" style={{ marginTop: 6, gap: 10 }}>
                      <time className="p-subtle p-xs" dateTime={n.createdAtUtc}>
                        {when(n.createdAtUtc)}
                      </time>
                      {monthly ? (
                        <>
                          <Button variant="link" size="sm" disabled={busy} onClick={() => void open(n.id, n.isRead, PFA_PATHS.docsRecurring)}>
                            Încarcă bonuri
                          </Button>
                          {confirmedMonths.includes(n.sectionKey!) ? (
                            <span className="p-xs p-pos p-strong">Luna e completă</span>
                          ) : (
                            <Button variant="link" size="sm" disabled={busy || confirming === n.sectionKey} onClick={() => void confirmMonth(n.sectionKey!)}>
                              Nu am bonuri
                            </Button>
                          )}
                        </>
                      ) : (
                        destination && (
                          <Button variant="link" size="sm" disabled={busy} onClick={() => void open(n.id, n.isRead, destination)}>
                            Deschide
                          </Button>
                        )
                      )}
                    </div>
                  </div>
                  <div className="p-row" style={{ gap: 0 }}>
                    {!n.isRead && <IconButton size="sm" icon={LuCheck} label="Marchează ca citită" disabled={busy} onClick={() => void state.read(n.id)} />}
                    <IconButton size="sm" icon={LuTrash2} label="Șterge" disabled={busy} onClick={() => void state.dismiss(n.id)} />
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      </Popover>
    </>
  )
}
