import { useEffect, useRef, useState, type DragEvent } from 'react'
import { LuCloudUpload, LuTrash2 } from 'react-icons/lu'

import { Button, IconButton, Note } from '../../../../components/dashboard/pfa-ui'
import { accountingApi } from '../../api/accountingApi'
import { isAccountingApiError } from '../../api/errors'
import type { Platform, PlatformDocumentListItem, PlatformDocumentStatus, PlatformDocumentType } from '../../api/types'
import { EMPTY, formatDateTime, formatMoney, formatPeriod } from '../../format'
import { PLATFORM_DOCUMENT_STATUS, PLATFORM_DOCUMENT_TYPE_LABEL, PLATFORM_LABEL } from '../../statusLabels'
import { AccountingBadge, BoxCheck, ConfirmDialog, EmptyText, ErrorBlock, LoadingBlock, PeriodSelect } from '../components'
import { useAccountingNav } from '../navigation'
import { useAction, useNotify } from '../notify'
import type { DossierTabProps } from '../pfa/PfaDossierView'
import { errorMessage, POLL_INTERVAL_MS, useApi } from '../useApi'
import { DocumentReviewDialog } from './DocumentReviewDialog'

const SLOT_TYPES: { type: Exclude<PlatformDocumentType, 'UNKNOWN'>; label: string; plural: string }[] = [
  { type: 'COMMISSION_INVOICE', label: 'Factură comision', plural: 'Facturi comision' },
  { type: 'PLATFORM_REPORT', label: 'Raport venituri', plural: 'Rapoarte venituri' },
]

/** Ordinea în care un status cere atenție: cardul unui slot cu mai multe documente îl arată pe cel mai urgent. */
const ATTENTION: PlatformDocumentStatus[] = ['EXTRACTION_FAILED', 'NEEDS_REVIEW', 'EXTRACTING', 'UPLOADED', 'PENDING_CONFIRMATION', 'CONFIRMED', 'LOCKED']

interface UploadIssue {
  fileName: string
  message: string
  existingDocumentId: string | null
}

function isPdf(file: File): boolean {
  return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
}

/** F2: documentele Uber/Bolt ale unei luni — sloturi, încărcare, verificare, confirmare în bloc. */
export function PlatformDocumentsTab({ summary, onSummaryChanged, periodInHeader }: DossierTabProps) {
  const nav = useAccountingNav()
  const notify = useNotify()
  const { busy, run } = useAction()
  const readOnly = summary.readOnly
  const period = nav.period ?? summary.currentPeriod
  const documents = useApi(() => accountingApi.documents.list(summary.id, period), [summary.id, period])
  const [selected, setSelected] = useState<string[]>([])
  const [issues, setIssues] = useState<UploadIssue[]>([])
  const [skipped, setSkipped] = useState<{ id: string; reason: string }[]>([])
  const [dragging, setDragging] = useState(false)
  // Doar adminul șterge documente (încărcate greșit); contabilul le corectează.
  const canDelete = nav.role === 'Admin' && !readOnly
  const [deleting, setDeleting] = useState<PlatformDocumentListItem | null>(null)
  const [uploading, setUploading] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const list = documents.data ?? []
  const reloadDocuments = documents.reload
  const reading = list.some((document) => document.status === 'EXTRACTING')

  // Documentele în citire se reîmprospătează singure până ies din `EXTRACTING`; la final se
  // reîncarcă și antetul, fiindcă citirea poate schimba statusul lunii.
  const wasReading = useRef(false)
  useEffect(() => {
    if (wasReading.current && !reading) onSummaryChanged()
    wasReading.current = reading
    if (!reading) return
    const timer = window.setTimeout(reloadDocuments, POLL_INTERVAL_MS)
    return () => window.clearTimeout(timer)
  }, [reading, documents.data, reloadDocuments, onSummaryChanged])

  const changed = () => {
    reloadDocuments()
    onSummaryChanged()
  }

  const upload = async (files: File[]) => {
    const found: UploadIssue[] = []
    const pdfs = files.filter((file) => {
      if (isPdf(file)) return true
      found.push({ fileName: file.name, message: 'Doar fișiere PDF.', existingDocumentId: null })
      return false
    })
    setUploading((current) => current + pdfs.length)
    await Promise.all(
      pdfs.map(async (file) => {
        try {
          await accountingApi.documents.upload(summary.id, { file, period })
        } catch (error) {
          const existing = isAccountingApiError(error) ? error.details?.existingDocumentId : null
          found.push({ fileName: file.name, message: errorMessage(error), existingDocumentId: typeof existing === 'string' ? existing : null })
        } finally {
          setUploading((current) => current - 1)
        }
      }),
    )
    setIssues(found)
    const accepted = pdfs.filter((file) => !found.some((issue) => issue.fileName === file.name)).length
    if (accepted > 0) notify(accepted === 1 ? 'Documentul se citește…' : `${accepted} documente se citesc…`, 'info')
    changed()
  }

  const pending = list.filter((document) => document.status === 'PENDING_CONFIRMATION')
  const selectedPending = selected.filter((id) => pending.some((document) => document.id === id))

  const confirmSelected = () =>
    run('bulk', async () => {
      const result = await accountingApi.documents.confirmBulk({ ids: selectedPending })
      setSkipped(result.skipped)
      setSelected([])
      notify(result.confirmed.length === 1 ? 'Un document confirmat.' : `${result.confirmed.length} documente confirmate.`, 'success')
      changed()
    })

  // Uber emite o factură pe săptămână: un slot poate avea mai multe documente.
  const slotDocuments = (platform: Platform, type: PlatformDocumentType) =>
    list
      .filter((document) => document.platform === platform && document.documentType === type)
      .sort((a, b) => ATTENTION.indexOf(a.status) - ATTENTION.indexOf(b.status))

  const openDocument = (id: string) => nav.setParam('document', id)

  const onDrop = (event: DragEvent) => {
    event.preventDefault()
    setDragging(false)
    if (readOnly) return
    void upload([...event.dataTransfer.files])
  }

  return (
    <div className="ac-stack ac-stack--lg">
      <div className="ac-row ac-row--between ac-row--lg">
        {periodInHeader ? <span /> : <PeriodSelect pfaId={summary.id} value={period} onChange={(value) => nav.setParam('luna', value)} />}
        {!readOnly && pending.length > 0 && (
          <Button variant="primary" disabled={selectedPending.length === 0 || busy !== null} onClick={confirmSelected}>
            {busy === 'bulk' ? 'Se confirmă…' : `Confirmă selectate${selectedPending.length ? ` (${selectedPending.length})` : ''}`}
          </Button>
        )}
      </div>

      {documents.error && <ErrorBlock message={documents.error} onRetry={documents.reload} />}

      {/* Sloturile așteptate pe platformă: facturile de comision (Uber: săptămânale) și raportul lunar. */}
      <div className="ac-slots">
        {summary.platforms.flatMap((platform) =>
          SLOT_TYPES.map(({ type, label, plural }) => {
            const documents = slotDocuments(platform, type)
            // Cel mai urgent întâi: badge-ul și butonul lui îl reprezintă pe tot slotul.
            const document = documents[0]
            const sameCurrency = documents.every((item) => item.currency === document?.currency)
            const total = documents.reduce((sum, item) => sum + (item.mainAmount ?? 0), 0)
            return (
              <div key={`${platform}-${type}`} className={`ac-slot${document ? '' : ' ac-slot--missing'}`}>
                <h4 className="ac-subtitle" style={{ fontSize: 13.5 }}>
                  {documents.length > 1 ? `${plural} ${PLATFORM_LABEL[platform]} · ${documents.length}` : `${label} ${PLATFORM_LABEL[platform]}`}
                </h4>
                {document ? (
                  <>
                    <AccountingBadge descriptor={PLATFORM_DOCUMENT_STATUS[document.status]} />
                    <span className="ac-text ac-num">
                      {documents.length > 1 && sameCurrency ? formatMoney(total, document.currency) : formatMoney(document.mainAmount, document.currency)}
                    </span>
                    <div className="ac-slot__foot">
                      <Button size="sm" onClick={() => openDocument(document.id)}>
                        {document.status === 'NEEDS_REVIEW' || document.status === 'PENDING_CONFIRMATION' ? 'Verifică' : 'Deschide'}
                      </Button>
                    </div>
                  </>
                ) : (
                  <>
                    <span className="ac-warn" style={{ fontSize: 13.5, fontWeight: 600 }}>
                      Lipsește
                    </span>
                    {!readOnly && (
                      <div className="ac-slot__foot">
                        <Button size="sm" icon={LuCloudUpload} onClick={() => inputRef.current?.click()}>
                          Încarcă PDF
                        </Button>
                      </div>
                    )}
                  </>
                )}
              </div>
            )
          }),
        )}
      </div>

      {!readOnly && (
        <div
          className={`ac-dropzone${dragging ? ' is-drag' : ''}`}
          onDragOver={(event) => {
            event.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          <LuCloudUpload aria-hidden />
          <span>Trage aici PDF-urile Uber și Bolt</span>
          <Button size="sm" onClick={() => inputRef.current?.click()} disabled={uploading > 0}>
            {uploading > 0 ? `Se încarcă ${uploading}…` : 'Alege fișiere'}
          </Button>
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,.pdf"
            multiple
            hidden
            onChange={(event) => {
              const files = [...(event.target.files ?? [])]
              event.target.value = ''
              if (files.length) void upload(files)
            }}
          />
        </div>
      )}

      {issues.length > 0 && (
        <Note
          tone="warn"
          actions={
            <Button size="sm" variant="ghost" onClick={() => setIssues([])}>
              Închide
            </Button>
          }
        >
          <div className="ac-stack" style={{ gap: 4 }}>
            {issues.map((issue) => (
              <div key={issue.fileName}>
                <strong>{issue.fileName}</strong>: {issue.message}{' '}
                {issue.existingDocumentId && (
                  <Button size="sm" variant="link" onClick={() => openDocument(issue.existingDocumentId!)}>
                    Deschide documentul existent
                  </Button>
                )}
              </div>
            ))}
          </div>
        </Note>
      )}

      {skipped.length > 0 && (
        <Note
          tone="accent"
          actions={
            <Button size="sm" variant="ghost" onClick={() => setSkipped([])}>
              Închide
            </Button>
          }
        >
          Nu s-au confirmat {skipped.length}: {skipped.map((item) => item.reason).join(' · ')}
        </Note>
      )}

      <section className="ac-surface">
        {!documents.data && !documents.error && <LoadingBlock />}
        {documents.data && list.length === 0 && (
          <div style={{ padding: '0 20px' }}>
            <EmptyText>Niciun document încărcat pentru {formatPeriod(period)}.</EmptyText>
          </div>
        )}
        {list.length > 0 && (
          <div className="ac-tablewrap ac-tablewrap--flat">
            <table className="p-table">
              <thead>
                <tr>
                  {!readOnly && (
                    <th style={{ width: 40 }}>
                      <BoxCheck
                        label="Selectează documentele de confirmat"
                        disabled={pending.length === 0}
                        checked={pending.length > 0 && selectedPending.length === pending.length}
                        indeterminate={selectedPending.length > 0 && selectedPending.length < pending.length}
                        onChange={(checked) => setSelected(checked ? pending.map((document) => document.id) : [])}
                      />
                    </th>
                  )}
                  <th>Document</th>
                  <th className="p-r">Sumă</th>
                  <th>Verificări</th>
                  <th>Încărcat</th>
                  <th>Status</th>
                  {canDelete && (
                    <th className="p-r" style={{ width: 56 }}>
                      <span className="ac-sr">Acțiuni</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {list.map((document: PlatformDocumentListItem) => {
                  const selectable = document.status === 'PENDING_CONFIRMATION'
                  return (
                    <tr key={document.id} className="ac-tr-click" onClick={() => openDocument(document.id)}>
                      {!readOnly && (
                        <td onClick={(event) => event.stopPropagation()}>
                          <BoxCheck
                            label={`Selectează ${document.fileName}`}
                            disabled={!selectable}
                            checked={selected.includes(document.id)}
                            onChange={(checked) => setSelected((current) => (checked ? [...current, document.id] : current.filter((id) => id !== document.id)))}
                          />
                        </td>
                      )}
                      <td>
                        <span className="ac-name" style={{ overflowWrap: 'anywhere' }}>
                          {document.fileName}
                        </span>
                        <span className="ac-caption">
                          {PLATFORM_DOCUMENT_TYPE_LABEL[document.documentType]}
                          {document.platform ? ` ${PLATFORM_LABEL[document.platform]}` : ''}
                        </span>
                      </td>
                      <td className="p-r ac-num ac-nowrap">{formatMoney(document.mainAmount, document.currency)}</td>
                      <td>
                        {document.mainAmount === null && document.failedChecks === 0
                          ? EMPTY
                          : document.failedChecks > 0
                            ? `${document.failedChecks} ${document.failedChecks === 1 ? 'picată' : 'picate'}`
                            : 'Toate trecute'}
                      </td>
                      <td className="ac-nowrap">{formatDateTime(document.uploadedAt)}</td>
                      <td>
                        <AccountingBadge descriptor={PLATFORM_DOCUMENT_STATUS[document.status]} />
                      </td>
                      {canDelete && (
                        <td className="p-r" onClick={(event) => event.stopPropagation()}>
                          <IconButton size="sm" icon={LuTrash2} label={`Șterge ${document.fileName}`} onClick={() => setDeleting(document)} />
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={deleting !== null}
        title="Șterge documentul"
        message={deleting ? `${deleting.fileName} dispare din lună, din verificări și din calcul. Rămâne în istoric.` : ''}
        confirmLabel="Șterge"
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return
          await accountingApi.documents.remove(deleting.id)
          notify('Documentul a fost șters.', 'success')
          setDeleting(null)
          setSelected((current) => current.filter((id) => id !== deleting.id))
          changed()
        }}
      />

      {nav.documentId && (
        <DocumentReviewDialog
          key={nav.documentId}
          documentId={nav.documentId}
          readOnly={readOnly}
          onClose={() => nav.setParam('document', null)}
          onChanged={changed}
        />
      )}
    </div>
  )
}
