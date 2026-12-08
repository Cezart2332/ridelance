import { useEffect, useState } from 'react'
import { LuPhone } from 'react-icons/lu'

import { Badge, Button, Card, DateTimeInput, Dialog, Empty, Field, Note, Skeleton, Switch, Textarea } from '../../../components/dashboard/pfa-ui'
import { fiscalProfileService, type AdminCallTask } from '../../../services/fiscalProfile.service'
import { getErrorMessage } from '../../../utils/errorHandler'

const STATE: Record<AdminCallTask['state'], { label: string; tone: 'accent' | 'pos' | 'neutral' | 'warn' }> = {
  OPEN: { label: 'De sunat', tone: 'warn' },
  DONE: { label: 'Efectuat', tone: 'pos' },
  RESCHEDULED: { label: 'Reprogramat', tone: 'accent' },
  RESOLVED_BY_COMPLETION: { label: 'Rezolvat de PFA', tone: 'neutral' },
}

type Outcome = { task: AdminCallTask; state: 'DONE' | 'RESCHEDULED' }

/**
 * Apelurile pentru PFA-urile fără profil fiscal la 30 de zile de la acces. Erau un ecran separat
 * („Sarcini”); acum stau pe „Acasă”, lângă restul lucrurilor de făcut.
 */
export function TasksCard({ onOpenClient, onCount }: { onOpenClient: (userId: string) => void; onCount?: (open: number) => void }) {
  const [tasks, setTasks] = useState<AdminCallTask[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [includeClosed, setIncludeClosed] = useState(false)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [text, setText] = useState('')
  const [when, setWhen] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    fiscalProfileService
      .tasks(includeClosed)
      .then((items) => {
        if (cancelled) return
        setTasks(items)
        setError(null)
        onCount?.(items.filter((task) => task.state === 'OPEN' || task.state === 'RESCHEDULED').length)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setError(getErrorMessage(err, 'Nu am putut încărca sarcinile.'))
        setTasks([])
      })
    return () => {
      cancelled = true
    }
  }, [includeClosed, onCount])

  const update = async (task: AdminCallTask, body: Parameters<typeof fiscalProfileService.updateTask>[1]) => {
    setBusy(true)
    try {
      const updated = await fiscalProfileService.updateTask(task.id, body)
      setTasks((current) => current?.map((item) => (item.id === updated.id ? updated : item)) ?? null)
      return true
    } catch (err) {
      setError(getErrorMessage(err, 'Nu am putut actualiza sarcina.'))
      return false
    } finally {
      setBusy(false)
    }
  }

  const save = async () => {
    if (!outcome) return
    const ok = await update(outcome.task, {
      state: outcome.state,
      callOutcome: text,
      rescheduledToUtc: outcome.state === 'RESCHEDULED' && when ? new Date(when).toISOString() : null,
    })
    if (ok) setOutcome(null)
  }

  return (
    <Card title="Apeluri profil fiscal" icon={LuPhone} aside={<Switch label="Arată și cele închise" checked={includeClosed} onChange={setIncludeClosed} />} bare>
      {error && (
        <div style={{ padding: '0 16px 12px' }}>
          <Note tone="neg">{error}</Note>
        </div>
      )}
      {tasks === null ? (
        <div className="p-stack p-stack--sm" style={{ padding: 16 }}>
          <Skeleton h={44} />
          <Skeleton h={44} />
        </div>
      ) : tasks.length === 0 ? (
        <Empty title="Niciun apel de făcut" />
      ) : (
        <ul className="p-list">
          {tasks.map((task) => {
            const closed = task.state === 'DONE' || task.state === 'RESOLVED_BY_COMPLETION'
            const state = STATE[task.state]
            return (
              <li key={task.id} data-testid="admin-task" className="a-task">
                <div className="a-task__main">
                  <button type="button" className="a-textlink" onClick={() => onOpenClient(task.pfaUserId)}>
                    {task.pfaName}
                  </button>
                  <div className="p-subtle p-small p-ellipsis">{[task.phone, task.email].filter(Boolean).join(' · ')}</div>
                  {task.callOutcome && <div className="p-small" style={{ marginTop: 4, overflowWrap: 'anywhere' }}>{task.callOutcome}</div>}
                </div>
                <div className="a-task__state">
                  <Badge tone={state.tone}>{state.label}</Badge>
                  <span className="p-subtle p-xs">
                    {task.rescheduledToUtc
                      ? `reapel ${new Date(task.rescheduledToUtc).toLocaleString('ro-RO', { dateStyle: 'short', timeStyle: 'short' })}`
                      : task.ownerName ?? 'nepreluată'}
                  </span>
                </div>
                {!closed && (
                  <div className="a-task__actions">
                    {!task.ownerUserId && (
                      <Button size="sm" variant="ghost" disabled={busy} onClick={() => void update(task, { assignToMe: true })}>
                        Preia
                      </Button>
                    )}
                    <Button size="sm" disabled={busy} onClick={() => { setOutcome({ task, state: 'DONE' }); setText(task.callOutcome ?? '') }}>
                      Apel efectuat
                    </Button>
                    <Button size="sm" variant="ghost" disabled={busy} onClick={() => { setOutcome({ task, state: 'RESCHEDULED' }); setText(task.callOutcome ?? ''); setWhen('') }}>
                      Reprogramează
                    </Button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}

      <Dialog
        open={outcome !== null}
        onClose={() => setOutcome(null)}
        title={outcome?.state === 'DONE' ? 'Rezultatul apelului' : 'Reprogramează apelul'}
        subtitle={outcome?.task.pfaName}
        width={480}
        onSubmit={() => void save()}
        footer={
          <>
            <Button variant="ghost" onClick={() => setOutcome(null)}>
              Renunță
            </Button>
            <Button type="submit" variant="primary" loading={busy} disabled={outcome?.state === 'RESCHEDULED' && !when}>
              Salvează
            </Button>
          </>
        }
      >
        <div className="p-stack">
          {outcome?.state === 'RESCHEDULED' && (
            <Field label="Reapel la">
              <DateTimeInput aria-label="Reapel la" value={when} min={new Date().toISOString().slice(0, 10)} onChange={setWhen} />
            </Field>
          )}
          <Field label="Rezultatul apelului" htmlFor="task-outcome">
            <Textarea id="task-outcome" rows={3} maxLength={2000} value={text} onChange={(event) => setText(event.target.value)} />
          </Field>
        </div>
      </Dialog>
    </Card>
  )
}
