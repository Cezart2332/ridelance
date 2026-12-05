import { useEffect, useState } from 'react'

import { notificationPreferencesService, type NotificationPreferenceItem } from '../../../../../services/notificationPreferences.service'
import { getErrorMessage } from '../../../../../utils/errorHandler'
import { Card, Loading, Note, Switch } from '../../../pfa-ui'

const GROUPS = { operational: 'Operațional', commercial: 'Noutăți și oferte' } as const

/** Operațional separat de comercial: ofertele se pot opri fără să pierzi anunțul că expiră RCA-ul. */
export function NotificationsTab() {
  const [items, setItems] = useState<NotificationPreferenceItem[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState<string | null>(null)

  useEffect(() => {
    notificationPreferencesService
      .get()
      .then((d) => setItems(d.items ?? []))
      .catch((cause: unknown) => setError(getErrorMessage(cause, 'Nu am putut încărca preferințele.')))
  }, [])

  const toggle = async (category: string, enabled: boolean) => {
    const set = (value: boolean) => setItems((prev) => prev?.map((i) => (i.category === category ? { ...i, enabled: value } : i)) ?? prev)
    set(enabled)
    setSaving(category)
    setError(null)
    try {
      const updated = await notificationPreferencesService.update([{ category, enabled }])
      setItems(updated.items ?? [])
    } catch (cause) {
      set(!enabled)
      setError(getErrorMessage(cause, 'Preferința nu a putut fi salvată.'))
    } finally {
      setSaving(null)
    }
  }

  if (items === null && !error) return <Loading />

  return (
    <>
      {error && <Note tone="neg">{error}</Note>}
      <div className="p-grid p-grid--2">
        {(['operational', 'commercial'] as const).map((group) => {
          const groupItems = (items ?? []).filter((i) => i.group === group)
          if (groupItems.length === 0) return null
          return (
            <Card key={group} title={GROUPS[group]} flush bare>
              <ul className="p-list">
                {groupItems.map((item) => (
                  <li key={item.category}>
                    <span className="p-item__main">{item.label}</span>
                    <Switch checked={item.enabled} disabled={saving === item.category} label={item.label} onChange={(v) => void toggle(item.category, v)} />
                  </li>
                ))}
              </ul>
            </Card>
          )
        })}
      </div>
    </>
  )
}
