import { useState } from 'react'
import { LuCheck, LuDownload, LuExternalLink, LuFileText, LuFolderOpen, LuX } from 'react-icons/lu'

import { Badge, Button, Card, Dialog, Empty, Field, IconButton, Note, Search, Select, Skeleton, Spinner, Tabs, Textarea, type Tone } from '../../../components/dashboard/pfa-ui'
import { ADMIN_STEPS } from '../../../constants/adminSteps'
import type { DocumentExpense, DocumentSummary } from '../../../services/document.service'
import { formatDate, formatLei } from '../../../shared/accounting/format'
import { formatDocumentCategory } from '../../../utils/formatters'
import { documentState } from './documentState'

type StatusFilter = 'all' | 'pending' | 'linked' | 'verified' | 'rejected'

const STATUS: Record<string, { label: string; tone: Tone }> = {
  verified: { label: 'Aprobat', tone: 'pos' },
  linked: { label: 'Asociat', tone: 'pos' },
  pending: { label: 'De verificat', tone: 'warn' },
  rejected: { label: 'Respins', tone: 'neg' },
}

const GROUPS = [...ADMIN_STEPS.filter((step) => step.categories.length).map((step) => ({ key: step.key, label: step.label })), { key: 'other', label: 'Alte documente' }]
const groupOf = (doc: DocumentSummary) => ADMIN_STEPS.find((step) => step.categories.includes(doc.category))?.key ?? 'other'

/** Respingerea unui document: motivul e obligatoriu și ajunge la client. */
function RejectDialog({ document, onClose, onConfirm }: { document: DocumentSummary | null; onClose: () => void; onConfirm: (doc: DocumentSummary, note: string) => Promise<boolean> }) {
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)

  const submit = async () => {
    if (!document || !note.trim() || saving) return
    setSaving(true)
    setFailed(false)
    try {
      if (await onConfirm(document, note.trim())) onClose()
      else setFailed(true)
    } catch {
      setFailed(true)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      open={document !== null}
      onClose={saving ? () => {} : onClose}
      title="Respinge documentul"
      subtitle={document ? `${formatDocumentCategory(document.category)} · ${document.originalFileName}` : undefined}
      width={480}
      onSubmit={() => void submit()}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Anulează
          </Button>
          <Button type="submit" variant="danger" disabled={!note.trim()} loading={saving}>
            Respinge documentul
          </Button>
        </>
      }
    >
      <div className="p-stack">
        <Field label="Motivul respingerii" htmlFor="reject-note" hint={`${note.length}/1024`}>
          <Textarea id="reject-note" rows={3} maxLength={1024} disabled={saving} placeholder="Poza e neclară, nu se citește data expirării." value={note} onChange={(event) => setNote(event.target.value)} />
        </Field>
        {failed && <Note tone="neg">Documentul nu a putut fi respins. Motivul a fost păstrat; încearcă din nou.</Note>}
      </div>
    </Dialog>
  )
}

/** Toate actele clientului, pe pașii onboardingului, cu verificarea fiecăruia pe rândul lui. */
export function DocumentsTab({
  documents,
  loading,
  error,
  busyId,
  openingId,
  downloadingId,
  onSetStatus,
  onOpen,
  onDownload,
  onOpenExpense,
}: {
  documents: DocumentSummary[]
  loading: boolean
  error: string | null
  busyId: string | null
  openingId: string | null
  downloadingId: string | null
  onSetStatus: (id: string, status: 'Verified' | 'Rejected', note?: string) => Promise<boolean>
  onOpen: (doc: DocumentSummary) => void
  onDownload: (doc: DocumentSummary) => void
  /** Cheltuiala din contabilitate justificată de document; lipsă = clientul n-are contabilitate. */
  onOpenExpense?: (expense: DocumentExpense) => void
}) {
  const [status, setStatus] = useState<StatusFilter>('all')
  const [group, setGroup] = useState('all')
  const [search, setSearch] = useState('')
  const [rejecting, setRejecting] = useState<DocumentSummary | null>(null)

  const count = (filter: StatusFilter) =>
    documents.filter((doc) => filter === 'all' || documentState(doc) === filter).length
  const needle = search.trim().toLocaleLowerCase('ro')
  const visible = documents.filter(
    (doc) =>
      (status === 'all' || documentState(doc) === status) &&
      (group === 'all' || groupOf(doc) === group) &&
      `${doc.originalFileName} ${formatDocumentCategory(doc.category)} ${doc.expense?.supplier ?? ''}`.toLocaleLowerCase('ro').includes(needle),
  )

  if (loading) {
    return (
      <Card>
        <div className="p-stack p-stack--sm">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} h={44} />
          ))}
        </div>
      </Card>
    )
  }

  return (
    <div className="p-stack">
      {error && <Note tone="neg">{error}</Note>}
      <div className="p-row p-row--wrap p-row--between" style={{ gap: 12 }}>
        <Tabs
          label="Starea documentelor"
          value={status}
          onChange={setStatus}
          items={[
            { value: 'all', label: 'Toate', count: count('all') },
            { value: 'pending', label: 'De verificat', count: count('pending'), warn: true },
            ...(count('linked') > 0 || status === 'linked' ? [{ value: 'linked' as const, label: 'Asociate', count: count('linked') }] : []),
            { value: 'verified', label: 'Aprobate', count: count('verified') },
            { value: 'rejected', label: 'Respinse', count: count('rejected') },
          ]}
        />
        <div className="p-filters" style={{ flex: '1 1 320px', justifyContent: 'flex-end' }}>
          <Search value={search} onChange={setSearch} placeholder="Caută un document" />
          <Select aria-label="Pasul" value={group} onValueChange={setGroup} options={[{ value: 'all', label: 'Toți pașii' }, ...GROUPS.map((item) => ({ value: item.key, label: item.label }))]} />
        </div>
      </div>

      {visible.length === 0 ? (
        <Card>
          <Empty icon={LuFolderOpen} title={documents.length ? 'Niciun document nu corespunde filtrelor' : 'Clientul n-a încărcat documente'} action={documents.length ? <Button size="sm" onClick={() => { setStatus('all'); setGroup('all'); setSearch('') }}>Arată tot</Button> : undefined} />
        </Card>
      ) : (
        GROUPS.map((item) => {
          const docs = visible.filter((doc) => groupOf(doc) === item.key)
          if (!docs.length) return null
          return (
            <Card key={item.key} title={item.label} aside={<span className="p-subtle p-small p-num">{docs.length}</span>} bare>
              <ul className="p-list">
                {docs.map((doc) => {
                  const state = documentState(doc)
                  const badge = STATUS[state] ?? { label: doc.status, tone: 'neutral' as Tone }
                  const busy = busyId === doc.id
                  return (
                    <li key={doc.id}>
                      <article aria-label={formatDocumentCategory(doc.category)} className="a-doc">
                        <span className="p-item__icon" aria-hidden>
                          <LuFileText />
                        </span>
                        <div className="p-item__main">
                          <div className="p-item__title">{formatDocumentCategory(doc.category)}</div>
                          <div className="p-item__sub">
                            {doc.originalFileName} · {Math.max(1, Math.round(doc.fileSize / 1024))} KB · {new Date(doc.uploadedAtUtc).toLocaleDateString('ro-RO')}
                          </div>
                          {doc.expense && (
                            <div className="p-item__sub">
                              {[doc.expense.supplier, formatLei(doc.expense.amount), formatDate(doc.expense.date)].filter(Boolean).join(' · ')}
                            </div>
                          )}
                          {state === 'pending' && doc.expense?.reviewReason && <div className="p-item__sub" style={{ color: 'var(--warn)' }}>{doc.expense.reviewReason}</div>}
                          {state === 'rejected' && doc.reviewNote && <div className="a-doc__note">{doc.reviewNote}</div>}
                        </div>
                        <div className="a-doc__end">
                          <Badge tone={badge.tone}>{badge.label}</Badge>
                          {busy && <Spinner size="sm" />}
                          {state === 'pending' && (
                            <Button size="sm" icon={LuCheck} disabled={busyId !== null} onClick={() => void onSetStatus(doc.id, 'Verified')}>
                              Aprobă
                            </Button>
                          )}
                          {state !== 'rejected' && (
                            <Button size="sm" variant="ghost" icon={LuX} disabled={busyId !== null} onClick={() => setRejecting(doc)} className="a-danger-text">
                              Respinge
                            </Button>
                          )}
                          {doc.expense && onOpenExpense && (
                            <Button size="sm" variant="ghost" onClick={() => onOpenExpense(doc.expense!)}>
                              Vezi cheltuiala
                            </Button>
                          )}
                          <IconButton size="sm" icon={LuExternalLink} label="Deschide" disabled={openingId === doc.id} onClick={() => onOpen(doc)} />
                          <IconButton size="sm" icon={LuDownload} label="Descarcă" disabled={downloadingId === doc.id} onClick={() => onDownload(doc)} />
                        </div>
                      </article>
                    </li>
                  )
                })}
              </ul>
            </Card>
          )
        })
      )}

      <RejectDialog key={rejecting?.id ?? 'none'} document={rejecting} onClose={() => setRejecting(null)} onConfirm={(doc, note) => onSetStatus(doc.id, 'Rejected', note)} />
    </div>
  )
}
