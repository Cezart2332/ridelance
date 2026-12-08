import { useEffect, useState } from 'react'
import { Link as RouterLink } from 'react-router-dom'

import { srlCarPath } from '../../../../config/srlNavigation'
import {
  maintenanceService,
  type MaintenanceEntry,
  type MaintenanceOverview,
} from '../../../../services/maintenance.service'
import { Note, Skeleton } from '../../pfa-ui'
import { Amount, PageHeader, Panel, StatCard, StatusChip } from '../../ui'

/**
 * Mentenanța flotei, ca istoric.
 *
 * Ca la închirieri: intervenția se înregistrează pe mașina care a fost în service, din pagina ei.
 * Aici rămâne privirea de ansamblu — cât s-a cheltuit, ce urmează, pe care mașini — fără nimic de
 * apăsat, în afară de drumul înapoi la mașină.
 *
 * Intervențiile viitoare și cele trecute stau în aceeași listă, ordonate descrescător, fiindcă
 * întrebarea reală a unui administrator de flotă e „ce urmează și ce s-a făcut" — două tabele
 * separate ar fi rupt firul exact acolo unde e util să fie continuu.
 */

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('ro-RO', { day: '2-digit', month: 'short', year: 'numeric' })
}

export function SrlMaintenancePage() {
  const [overview, setOverview] = useState<MaintenanceOverview | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    maintenanceService
      .getOverview()
      .then((data) => {
        if (!cancelled) setOverview(data)
      })
      .catch(() => {
        if (!cancelled) setError('Nu am putut încărca mentenanța.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  if (loading) {
    return (
      <div className="p-stack p-srlpage" style={{ gap: 20 }}>
        <Skeleton h={72} />
        <div className="p-srl-stats4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} h={110} />
          ))}
        </div>
        <Skeleton h={280} />
      </div>
    )
  }

  if (error && !overview) {
    return (
      <div className="p-srlpage">
        <Note tone="neg">{error}</Note>
      </div>
    )
  }

  const summary = overview?.summary
  const entries = overview?.entries ?? []
  const now = new Date()

  return (
    <div className="p-stack p-srlpage" style={{ gap: 20 }}>
      <PageHeader title="Mentenanță" />

      {summary && (
        <div className="p-srl-stats4">
          <Panel dense>
            <div className="p-xs p-muted" style={{ fontWeight: 700 }}>
              Cost mentenanță
            </div>
            <div style={{ marginTop: 6 }}>
              <Amount value={summary.costLast30DaysBani / 100} unit="lei" size="card" decimals={0} />
            </div>
            <div className="p-xs p-subtle" style={{ marginTop: 5 }}>
              ultimele 30 de zile
            </div>
          </Panel>
          <StatCard label="Intervenții programate" value={String(summary.scheduledCount)} />
          <StatCard label="Remindere active" value={String(summary.activeReminders)} />
          <StatCard label="Vehicule monitorizate" value={String(summary.monitoredCars)} />
        </div>
      )}

      <Panel title="Programări și istoric">
        {entries.length === 0 ? (
          <p className="p-muted" style={{ margin: 0, padding: '16px 0' }}>
            Nicio intervenție înregistrată. Prima se adaugă din pagina unei mașini.
          </p>
        ) : (
          <div className="p-table-wrap">
            <table className="p-table" style={{ minWidth: 720 }}>
              <thead>
                <tr>
                  {['Intervenție', 'Mașină', 'Data', 'Kilometraj', 'Cost', ''].map((h, i) => (
                    <th key={h || i}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <EntryRow key={entry.id} entry={entry} now={now} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  )
}

function EntryRow({ entry, now }: { entry: MaintenanceEntry; now: Date }) {
  const scheduled = new Date(entry.performedAtUtc) > now

  return (
    <tr style={{ verticalAlign: 'top' }}>
      <td>
        <div style={{ fontWeight: 700 }}>{entry.title}</div>
        {entry.notes && <div className="p-xs p-muted">{entry.notes}</div>}
      </td>
      <td>
        <RouterLink to={srlCarPath(entry.carId)} className="p-carlink">
          {entry.carLabel}
        </RouterLink>
      </td>
      <td style={{ fontWeight: 700 }}>{formatDate(entry.performedAtUtc)}</td>
      <td className="p-muted">{entry.mileage != null ? `${entry.mileage.toLocaleString('ro-RO')} km` : '—'}</td>
      <td>
        <Amount value={entry.costBani / 100} unit="lei" size="row" decimals={0} />
      </td>
      <td>
        {scheduled ? (
          <StatusChip label="Programată" tone="warning" size="sm" outlined />
        ) : (
          <ReminderChip entry={entry} now={now} />
        )}
      </td>
    </tr>
  )
}
/** Reminderul, dacă există. Cel pe kilometraj nu are dată, deci se arată ca prag, nu ca termen. */
function ReminderChip({ entry, now }: { entry: MaintenanceEntry; now: Date }) {
  if (entry.reminderMileage != null) {
    return <StatusChip label={`La ${entry.reminderMileage.toLocaleString('ro-RO')} km`} tone="neutral" size="sm" />
  }

  if (entry.reminderDateUtc) {
    const due = new Date(entry.reminderDateUtc)
    const days = Math.round((due.getTime() - now.getTime()) / 86_400_000)
    if (days < 0) return <StatusChip label="Reminder depășit" tone="error" size="sm" outlined />
    return <StatusChip label={`În ${days} zile`} tone={days <= 14 ? 'warning' : 'neutral'} size="sm" outlined />
  }

  return null
}
