import { useEffect, useRef, useState } from 'react'
import { LuChevronDown, LuTrash2 } from 'react-icons/lu'

import { Button, IconButton, Note } from '../../../../components/dashboard/pfa-ui'

import { accountingApi } from '../../api/accountingApi'
import { isAccountingApiError } from '../../api/errors'
import type { PfaAccountingSummary, PlatformDocumentListItem } from '../../api/types'
import { formatMoney } from '../../format'
import { ConfirmDialog } from '../components'
import { DocumentReviewDialog } from '../documents/DocumentReviewDialog'
import { useAccountingNav } from '../navigation'
import { useNotify } from '../notify'
import { errorMessage, POLL_INTERVAL_MS } from '../useApi'
import { Panel, StatusPill } from './parts'
import { documentGroups, STATUS_CELL, uploadInputId, type DocumentGroup } from './documentGroups'

function isPdf(file: File): boolean {
  return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
}

/** Documentele Uber și Bolt ale lunii: un rând pe tip, cu cel mai urgent status. */
export function MonthDocuments({
  summary,
  period,
  documents,
  onChanged,
  onClientFiles,
}: {
  summary: PfaAccountingSummary
  period: string
  documents: PlatformDocumentListItem[]
  onChanged: () => void
  /** Deschide documentele încărcate de client (bon, facturi, extrase). */
  onClientFiles?: () => void
}) {
  const nav = useAccountingNav()
  const notify = useNotify()
  const readOnly = summary.readOnly
  const canDelete = nav.role === 'Admin' && !readOnly
  const [expanded, setExpanded] = useState<string | null>(null)
  const [issues, setIssues] = useState<string[]>([])
  const [uploading, setUploading] = useState(false)
  const [deleting, setDeleting] = useState<PlatformDocumentListItem | null>(null)
  const groups = documentGroups(summary, documents)
  const pending = documents.filter((document) => document.status === 'PENDING_CONFIRMATION')

  // Documentele în citire se reîmprospătează singure până ies din citire.
  const reading = documents.some((document) => document.status === 'UPLOADED' || document.status === 'EXTRACTING')
  const refresh = useRef(onChanged)
  useEffect(() => {
    refresh.current = onChanged
  })
  useEffect(() => {
    if (!reading) return
    const timer = window.setTimeout(() => refresh.current(), POLL_INTERVAL_MS)
    return () => window.clearTimeout(timer)
  }, [reading, documents])

  const upload = async (files: File[]) => {
    const found: string[] = []
    setUploading(true)
    for (const file of files) {
      if (!isPdf(file)) {
        found.push(`${file.name}: doar fișiere PDF.`)
        continue
      }
      try {
        await accountingApi.documents.upload(summary.id, { file, period })
      } catch (error) {
        found.push(`${file.name}: ${isAccountingApiError(error) ? error.message : errorMessage(error)}`)
      }
    }
    setUploading(false)
    setIssues(found)
    onChanged()
  }

  const open = (group: DocumentGroup) => {
    if (group.documents.length === 1) nav.setParam('document', group.documents[0].id)
    else if (group.documents.length > 1) setExpanded((current) => (current === group.key ? null : group.key))
  }

  return (
    <Panel>
      <div className="ac-panelbar">
        <h2>Documente</h2>
        {!readOnly && (
          <div className="ac-row" style={{ gap: 4 }}>
            {onClientFiles && (
              <Button size="sm" variant="ghost" onClick={onClientFiles}>
                De la client
              </Button>
            )}
            {pending.length > 0 && (
              <Button
                size="sm"
                onClick={async () => {
                  const result = await accountingApi.documents.confirmBulk({ ids: pending.map((document) => document.id) })
                  notify(result.confirmed.length === 1 ? 'Un document confirmat.' : `${result.confirmed.length} documente confirmate.`, 'success')
                  onChanged()
                }}
              >
                Confirmă
              </Button>
            )}
            <label className="p-btn p-btn--secondary p-btn--sm" htmlFor={uploadInputId(summary.id)} aria-disabled={uploading || undefined} style={uploading ? { pointerEvents: 'none', opacity: 0.6 } : undefined}>
              {uploading ? 'Se încarcă…' : 'Încarcă'}
            </label>
          </div>
        )}
        <input
          id={uploadInputId(summary.id)}
          type="file"
          accept="application/pdf"
          multiple
          hidden
          onChange={(event) => {
            const files = [...(event.target.files ?? [])]
            event.target.value = ''
            if (files.length > 0) void upload(files)
          }}
        />
      </div>

      {issues.length > 0 && (
        <div className="ac-issues">
          <Note
            tone="warn"
            actions={
              <Button size="sm" variant="ghost" onClick={() => setIssues([])}>
                Închide
              </Button>
            }
          >
            {issues.map((issue) => (
              <div key={issue}>{issue}</div>
            ))}
          </Note>
        </div>
      )}

      {groups.map((group) => {
        const first = group.documents[0]
        const total = group.documents.reduce((sum, document) => sum + (document.mainAmount ?? 0), 0)
        const multiple = group.documents.length > 1
        return (
          <div key={group.key} className="ac-docgroup">
            <div className="ac-docgroup__row" style={{ paddingRight: !multiple && first && canDelete ? 12 : 0 }}>
              <button
                type="button"
                className="ac-docbtn"
                onClick={() => open(group)}
                disabled={!first}
                aria-expanded={multiple ? expanded === group.key : undefined}
              >
                <span className="ac-docbtn__label">{group.label}</span>
                <span className="ac-docbtn__amt">{first ? formatMoney(multiple ? total : first.mainAmount, first.currency) : ''}</span>
                <span className="ac-docbtn__status">
                  <StatusPill cell={first ? STATUS_CELL[first.status] : { tone: 'red', label: 'Lipsă' }} />
                  {multiple && <LuChevronDown aria-hidden />}
                </span>
              </button>
              {!multiple && first && canDelete && <IconButton size="sm" icon={LuTrash2} label={`Șterge ${first.fileName}`} onClick={() => setDeleting(first)} />}
            </div>
            {multiple && expanded === group.key && (
              <div className="ac-docsub">
                {group.documents.map((document) => (
                  <div key={document.id} className="ac-docsub__row">
                    <button type="button" className="ac-docsub__name" onClick={() => nav.setParam('document', document.id)}>
                      {document.fileName}
                    </button>
                    <span className="ac-nowrap">{formatMoney(document.mainAmount, document.currency)}</span>
                    <span className="ac-docbtn__status">
                      <StatusPill cell={STATUS_CELL[document.status]} />
                    </span>
                    {canDelete && <IconButton size="sm" icon={LuTrash2} label={`Șterge ${document.fileName}`} onClick={() => setDeleting(document)} />}
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      })}

      {nav.documentId && (
        <DocumentReviewDialog
          key={nav.documentId}
          documentId={nav.documentId}
          readOnly={readOnly}
          onClose={() => nav.setParam('document', null)}
          onChanged={onChanged}
        />
      )}

      <ConfirmDialog
        open={deleting !== null}
        title="Șterge documentul"
        message={deleting ? `${deleting.fileName} dispare din lună, din verificări și din calcul.` : ''}
        confirmLabel="Șterge"
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return
          await accountingApi.documents.remove(deleting.id)
          notify('Documentul a fost șters.', 'success')
          setDeleting(null)
          onChanged()
        }}
      />
    </Panel>
  )
}

