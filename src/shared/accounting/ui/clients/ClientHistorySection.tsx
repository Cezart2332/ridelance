import { useState } from 'react'
import type { ReactNode } from 'react'

import { Button, Textarea } from '../../../../components/dashboard/pfa-ui'

import { pfaService } from '../../../../services/pfa.service'
import { formatDateTime, formatPeriod } from '../../format'
import { EmptyText, LoadingBlock } from '../components'
import { useNotify } from '../notify'
import { useApi } from '../useApi'
import { AuditTab } from '../pfa/AuditTab'
import { Panel } from '../workspace/parts'

/** Notele interne ale lunii, activitatea clientului și modificările contabile (audit). */
export function ClientHistorySection({ pfaId, year, month, refreshKey }: { pfaId: string; year: number; month: number; refreshKey: number }) {
  const notify = useNotify()
  const notesApi = useApi(() => pfaService.getInternalNotes(pfaId, year, month), [pfaId, year, month, refreshKey])
  const activityApi = useApi(() => pfaService.getActivityLogs(pfaId), [pfaId, refreshKey])
  const notes = notesApi.data ?? (notesApi.error ? [] : null)
  const activity = activityApi.data ?? (activityApi.error ? [] : null)
  const [draft, setDraft] = useState('')
  const [editing, setEditing] = useState<{ id: string; content: string } | null>(null)
  const period = `${year}-${String(month).padStart(2, '0')}`

  const load = () => {
    notesApi.reload()
    activityApi.reload()
  }

  const act = async (action: () => Promise<unknown>, success: string, failure: string) => {
    try {
      await action()
      notify(success, 'success')
      void load()
    } catch {
      notify(failure, 'error')
    }
  }

  return (
    <div className="ac-stack ac-stack--lg">
      <div className="ac-twocol">
        <Card title={`Note interne · ${formatPeriod(period)}`}>
          <div className="ac-stack">
            <Textarea className="ac-textarea" rows={2} placeholder="Notă vizibilă doar contabililor" value={draft} onChange={(event) => setDraft(event.target.value)} />
            <div>
              <Button
                variant="primary"
                disabled={!draft.trim()}
                onClick={() =>
                  void act(
                    async () => {
                      await pfaService.createInternalNote(pfaId, year, month, draft.trim())
                      setDraft('')
                    },
                    'Nota a fost adăugată.',
                    'Adăugarea notei a eșuat.',
                  )
                }
              >
                Adaugă notă
              </Button>
            </div>
            {!notes && <LoadingBlock />}
            {notes?.length === 0 && <EmptyText>Nicio notă în această lună.</EmptyText>}
            {notes?.map((note) => (
              <div key={note.id} className="ac-note">
                {editing?.id === note.id ? (
                  <div className="ac-stack ac-stack--sm">
                    <Textarea className="ac-textarea" rows={2} value={editing.content} onChange={(event) => setEditing({ id: note.id, content: event.target.value })} />
                    <div className="ac-row">
                      <Button
                        size="sm"
                        variant="primary"
                        disabled={!editing.content.trim()}
                        onClick={() =>
                          void act(
                            async () => {
                              await pfaService.updateInternalNote(note.id, editing.content.trim())
                              setEditing(null)
                            },
                            'Nota a fost modificată.',
                            'Modificarea notei a eșuat.',
                          )
                        }
                      >
                        Salvează
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>
                        Anulează
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="ac-stack ac-stack--sm" style={{ gap: 4 }}>
                    <p className="ac-note__text">{note.content}</p>
                    <div className="ac-row ac-row--between">
                      <span className="ac-caption">
                        {note.createdByUserName} · {formatDateTime(note.createdAtUtc)}
                      </span>
                      <div className="ac-row" style={{ gap: 0 }}>
                        <Button size="sm" variant="ghost" onClick={() => setEditing({ id: note.id, content: note.content })}>
                          Editează
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="ac-neg"
                          onClick={() => void act(() => pfaService.deleteInternalNote(note.id), 'Nota a fost ștearsă.', 'Ștergerea notei a eșuat.')}
                        >
                          Șterge
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>

        <Card title="Activitate client">
          {!activity && <LoadingBlock />}
          {activity?.length === 0 && <EmptyText>Nicio activitate.</EmptyText>}
          <div className="ac-feed">
            {activity?.map((log) => (
              <div key={log.id} className={`ac-feed__item${log.activityType === 'MonthProcessed' ? ' ac-feed__item--pos' : ''}`}>
                <p>{log.description}</p>
                <span className="ac-caption">{formatDateTime(log.createdAtUtc)}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="ac-stack" style={{ gap: 12 }}>
        <h2 className="ac-subtitle">Modificări contabile</h2>
        <AuditTab pfaId={pfaId} />
      </div>
    </div>
  )
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Panel style={{ padding: '16px 20px' }}>
      <h2 className="ac-cardtitle ac-cardtitle--mb">{title}</h2>
      {children}
    </Panel>
  )
}
