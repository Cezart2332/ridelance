import { useCallback, useEffect, useMemo, useState } from 'react'
import { LuCircleCheck, LuCircleX, LuDownload, LuExternalLink, LuUpload } from 'react-icons/lu'

import {
  RECURRING_DOCUMENTATION_ITEMS,
  recurringItemUploadedByContabil,
  recurringItemUsesExpenseUpload,
} from '../../../constants/recurringDocumentationItems'
import { documentService, type DocumentSummary } from '../../../services/document.service'
import { documentStatusLabel, normalizeDocumentStatus } from '../../../utils/documentStatus'
import {
  accountingMonthKey,
  formatAccountingDeadline,
  formatAccountingMonth,
  isUploadedInAccountingMonth,
  requestedAccountingMonth,
  type AccountingMonth,
} from '../../../utils/accountingPeriod'
import { notificationService } from '../../../services/notification.service'
import { NOTIFICATIONS_CHANGED } from '../../notifications/useNotifications'
import { Badge, Button, Card, IconButton, Loading, Note, Spinner, cx, type Tone } from '../pfa-ui'
import { openDocument } from '../../common/documentViewerBus'

const STATUS_TONE: Record<string, Tone> = { verified: 'accent', rejected: 'neg', pending: 'neutral' }

type RecurringDocumentationPanelProps = {
  year?: number
  month?: number
  /** When set, contabil can upload/verify for this client */
  contabilContext?: {
    userId: string
    pfaRegistrationId: string
    onDocumentsChange?: () => void
  }
  onUploadSuccess?: () => void
  onSnackbar?: (message: string, severity: 'success' | 'error') => void
}

export function RecurringDocumentationPanel({
  year,
  month,
  contabilContext,
  onUploadSuccess,
  onSnackbar,
}: RecurringDocumentationPanelProps) {
  const [documents, setDocuments] = useState<DocumentSummary[]>([])
  const [uploadingCategory, setUploadingCategory] = useState<string | null>(null)
  const [openingId, setOpeningId] = useState<string | null>(null)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const [statusUpdatingId, setStatusUpdatingId] = useState<string | null>(null)

  const isContabil = Boolean(contabilContext)

  // Al cui dosar e afișat: contabilul vede clientul ales, clientul pe al lui. Se încarcă până când
  // lista afișată e a dosarului cerut; o reîncărcare după upload nu mai ascunde lista.
  const docsOwner = isContabil ? contabilContext!.userId : null
  const [loadedOwner, setLoadedOwner] = useState<string | null | undefined>(undefined)
  const loading = loadedOwner !== docsOwner

  const loadDocuments = useCallback(
    () =>
      (docsOwner ? documentService.getByUser(docsOwner) : documentService.getByUser())
        .then(setDocuments)
        .catch(() => onSnackbar?.('Nu s-au putut încărca documentele.', 'error'))
        .finally(() => setLoadedOwner(docsOwner)),
    [docsOwner, onSnackbar],
  )

  useEffect(() => {
    void loadDocuments()
  }, [loadDocuments])

  // Luna contabilă afișată: cea aleasă, altfel cea deschisă acum (până pe 25, luna trecută).
  const target = useMemo<AccountingMonth>(
    () => (year !== undefined && month !== undefined ? { year, month } : requestedAccountingMonth()),
    [year, month],
  )

  // „Nu am bonuri de încărcat”: luna e completă din partea clientului, iar amintirile se opresc.
  const targetKey = accountingMonthKey(target)
  const [confirmedMonths, setConfirmedMonths] = useState<string[] | null>(null)
  const [confirming, setConfirming] = useState(false)
  useEffect(() => {
    if (isContabil) return undefined
    let cancelled = false
    notificationService
      .getMonthlyDocumentsConfirmations()
      .then((months) => {
        if (!cancelled) setConfirmedMonths(months)
      })
      .catch(() => {
        if (!cancelled) setConfirmedMonths([])
      })
    return () => {
      cancelled = true
    }
  }, [isContabil])
  const monthConfirmed = confirmedMonths?.includes(targetKey) ?? false
  const confirmMonth = async () => {
    setConfirming(true)
    try {
      await notificationService.confirmMonthlyDocuments(targetKey)
      setConfirmedMonths((months) => [...(months ?? []), targetKey])
      window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED))
      onSnackbar?.('Luna e completă.', 'success')
    } catch {
      onSnackbar?.('Nu am putut confirma luna.', 'error')
    } finally {
      setConfirming(false)
    }
  }

  const docsByCategory = useMemo(() => {
    const map = new Map<string, DocumentSummary>()
    for (const doc of documents) {
      if (!isUploadedInAccountingMonth(doc.uploadedAtUtc, target)) continue
      const existing = map.get(doc.category)
      if (!existing || new Date(doc.uploadedAtUtc) > new Date(existing.uploadedAtUtc)) {
        map.set(doc.category, doc)
      }
    }
    return map
  }, [documents, target])

  const handleUpload = async (category: string, file: File, itemLabel: string) => {
    setUploadingCategory(category)
    try {
      const ext = file.name.split('.').pop()
      const safeLabel = itemLabel.replace(/[/\\?%*:|"<>]/g, '-').slice(0, 80)
      const namedFile = new File([file], `${safeLabel}.${ext}`, { type: file.type })

      if (isContabil) {
        await documentService.upload(
          namedFile,
          category,
          contabilContext!.pfaRegistrationId,
          contabilContext!.userId,
        )
      } else {
        await documentService.upload(namedFile, category)
      }

      await loadDocuments()
      onUploadSuccess?.()
      contabilContext?.onDocumentsChange?.()
      onSnackbar?.('Document încărcat cu succes.', 'success')
    } catch {
      onSnackbar?.('Încărcarea documentului a eșuat.', 'error')
    } finally {
      setUploadingCategory(null)
    }
  }

  const handleDownload = async (doc: DocumentSummary) => {
    setDownloadingId(doc.id)
    try {
      await documentService.downloadAndSave(doc.id, doc.originalFileName)
    } finally {
      setDownloadingId(null)
    }
  }

  const handleStatus = async (id: string, status: 'Verified' | 'Rejected') => {
    setStatusUpdatingId(id)
    try {
      await documentService.updateStatus(id, status)
      await loadDocuments()
      contabilContext?.onDocumentsChange?.()
      onSnackbar?.(status === 'Verified' ? 'Document aprobat.' : 'Document respins.', 'success')
    } catch {
      onSnackbar?.('Actualizarea statusului a eșuat.', 'error')
    } finally {
      setStatusUpdatingId(null)
    }
  }

  const monthLabel = useMemo(() => {
    const raw = formatAccountingMonth(target)
    return raw.charAt(0).toUpperCase() + raw.slice(1)
  }, [target])
  const deadlineLabel = formatAccountingDeadline(target)

  return (
    <Card
      className="p-recdocs"
      title={isContabil ? `Încărcate de client · ${monthLabel}` : `Documentație lunară — ${monthLabel}`}
    >
      {!isContabil && (
        <div className="p-recdocs__intro">
          <span className="p-muted">
            {`Încarcă bonurile fiscale pentru ${formatAccountingMonth(target)} până pe ${deadlineLabel}.`}
          </span>
          {confirmedMonths !== null &&
            (monthConfirmed ? (
              <Badge tone="pos" icon={LuCircleCheck}>
                Luna e completă
              </Badge>
            ) : (
              <Button size="sm" disabled={confirming} loading={confirming} onClick={() => void confirmMonth()}>
                Nu am bonuri de încărcat
              </Button>
            ))}
        </div>
      )}

      {loading ? (
        <Loading />
      ) : (
        <div className="p-recdocs__list">
          {RECURRING_DOCUMENTATION_ITEMS.map((item) => {
            if (recurringItemUsesExpenseUpload(item)) {
              const expenseDocs = documents.filter(
                (d) =>
                  d.category === 'Cheltuiala' && isUploadedInAccountingMonth(d.uploadedAtUtc, target),
              )
              const fulfilled = expenseDocs.length > 0

              return (
                <div key={item.id} className="p-recdoc">
                  <div className="p-recdoc__head">
                    <div style={{ minWidth: 0 }}>
                      <div className="p-recdoc__title">{item.label}</div>
                      <div className="p-recdoc__meta">
                        {fulfilled
                          ? `${expenseDocs.length} factură/facturi pentru luna aceasta — secțiunea Cheltuieli`
                          : 'Adaugă facturile în secțiunea Cheltuieli deductibile'}
                      </div>
                    </div>
                    <Badge tone={fulfilled ? 'accent' : 'neutral'}>
                      {fulfilled ? `${expenseDocs.length} încărcate` : 'Lipsă'}
                    </Badge>
                  </div>
                </div>
              )
            }

            const doc = docsByCategory.get(item.category)
            const status = doc ? normalizeDocumentStatus(doc.status) : null
            // Deconturi (TVA intracomunitar, taxă nerezident) are uploaded by the
            // accountant; everything else is uploaded by the client.
            const uploadedByContabil = recurringItemUploadedByContabil(item)
            const canUpload = uploadedByContabil ? isContabil : !isContabil
            const uploading = uploadingCategory === item.category

            return (
              <div key={item.id} className={cx('p-recdoc', status === 'verified' && 'is-verified')}>
                <div className="p-recdoc__head">
                  <div className="p-recdoc__title">{item.label}</div>
                  <Badge tone={status ? (STATUS_TONE[status] ?? 'neutral') : 'neutral'}>
                    {doc ? documentStatusLabel(doc.status) : 'Lipsă'}
                  </Badge>
                </div>

                {doc && (
                  <div className="p-recdoc__meta p-ellipsis">
                    {doc.originalFileName} · {new Date(doc.uploadedAtUtc).toLocaleDateString('ro-RO')}
                  </div>
                )}

                {uploadedByContabil && !isContabil && !doc && (
                  <div className="p-recdoc__meta">Acest decont este întocmit și încărcat lunar de contabilul tău.</div>
                )}

                <div className="p-recdoc__actions">
                  {canUpload && (
                    <label className={cx('p-btn p-btn--primary p-btn--sm', uploading && 'is-disabled')}>
                      {uploading ? <Spinner size="sm" /> : <LuUpload aria-hidden />}
                      {doc ? 'Reîncarcă' : 'Încarcă'}
                      <input
                        type="file"
                        hidden
                        disabled={uploading}
                        accept=".pdf,.png,.jpg,.jpeg,.webp"
                        onChange={(e) => {
                          const file = e.target.files?.[0]
                          if (file) void handleUpload(item.category, file, item.label)
                          e.target.value = ''
                        }}
                      />
                    </label>
                  )}

                  {doc && (
                    <>
                      <Button
                        size="sm"
                        variant="ink"
                        icon={LuExternalLink}
                        loading={openingId === doc.id}
                        disabled={openingId === doc.id}
                        onClick={() => {
                          setOpeningId(doc.id)
                          try {
                            openDocument(doc.id, doc.originalFileName)
                          } finally {
                            setOpeningId(null)
                          }
                        }}
                      >
                        Deschide
                      </Button>
                      <Button
                        size="sm"
                        icon={LuDownload}
                        loading={downloadingId === doc.id}
                        disabled={downloadingId === doc.id}
                        onClick={() => void handleDownload(doc)}
                      >
                        Descarcă
                      </Button>
                      {isContabil && status === 'pending' && (
                        <>
                          <IconButton
                            className="p-recdoc__ok"
                            icon={LuCircleCheck}
                            label="Aprobă"
                            title="Aprobă"
                            disabled={statusUpdatingId === doc.id}
                            onClick={() => void handleStatus(doc.id, 'Verified')}
                          />
                          <IconButton
                            className="p-recdoc__no"
                            icon={LuCircleX}
                            label="Respinge"
                            title="Respinge"
                            disabled={statusUpdatingId === doc.id}
                            onClick={() => void handleStatus(doc.id, 'Rejected')}
                          />
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {!loading && !isContabil && (
        <div style={{ marginTop: 16 }}>
          <Note>
            Documentele marcate „Verificat” au fost validate de contabil. La începutul fiecărei luni primești o
            notificare pentru a reîncărca documentația.
          </Note>
        </div>
      )}
    </Card>
  )
}
