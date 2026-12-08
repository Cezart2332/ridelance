import { useEffect, useState } from 'react'
import { LuBell } from 'react-icons/lu'

import { Card, Loading, Note, Switch } from '../../pfa-ui'
import { notificationPreferencesService, type NotificationPreferenceItem } from '../../../../services/notificationPreferences.service'
import { getErrorMessage } from '../../../../utils/errorHandler'

const GROUP_TITLE = { operational: 'Operațional', commercial: 'Comercial' } as const

/**
 * Preferințele de notificări, pe categorii. Separarea operațional/comercial (spec §10.5): cine nu
 * vrea oferte le poate tăia fără să piardă anunțul că îi expiră RCA-ul.
 */
export function NotificationPreferencesPanel() {
  const [items, setItems] = useState<NotificationPreferenceItem[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [savingCategory, setSavingCategory] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    notificationPreferencesService
      .get()
      .then((data) => {
        if (!cancelled) setItems(data.items ?? [])
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(getErrorMessage(cause, 'Nu am putut încărca preferințele.'))
      })
    return () => {
      cancelled = true
    }
  }, [])

  const toggle = async (category: string, enabled: boolean) => {
    // Comutatorul se mișcă imediat: e o preferință, nu o tranzacție. La eroare se pune la loc.
    setItems((previous) => (previous ? previous.map((item) => (item.category === category ? { ...item, enabled } : item)) : previous))
    setSavingCategory(category)
    setError(null)
    try {
      const updated = await notificationPreferencesService.update([{ category, enabled }])
      setItems(updated.items ?? [])
    } catch (cause) {
      setItems((previous) => (previous ? previous.map((item) => (item.category === category ? { ...item, enabled: !enabled } : item)) : previous))
      setError(getErrorMessage(cause, 'Preferința nu a putut fi salvată.'))
    } finally {
      setSavingCategory(null)
    }
  }

  return (
    <Card title="Notificări" icon={LuBell}>
      {error && (
        <div style={{ marginBottom: 14 }}>
          <Note tone="neg">{error}</Note>
        </div>
      )}
      {items === null ? (
        <Loading />
      ) : (
        <div className="p-stack" style={{ gap: 20 }}>
          {(['operational', 'commercial'] as const).map((group) => {
            const groupItems = items.filter((item) => item.group === group)
            if (groupItems.length === 0) return null
            return (
              <section key={group}>
                <h3 className="p-section-label">{GROUP_TITLE[group]}</h3>
                <ul className="p-prefs">
                  {groupItems.map((item) => (
                    <li key={item.category}>
                      <span>{item.label}</span>
                      <Switch
                        checked={item.enabled}
                        disabled={savingCategory === item.category}
                        onChange={(checked) => void toggle(item.category, checked)}
                        label={item.label}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
        </div>
      )}
    </Card>
  )
}
