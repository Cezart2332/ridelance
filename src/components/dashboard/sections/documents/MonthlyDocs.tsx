import { useCallback, useEffect, useMemo, useState } from 'react'
import { LuCheck, LuDownload, LuEye, LuUpload } from 'react-icons/lu'

import { RECURRING_DOCUMENTATION_ITEMS, recurringItemUploadedByContabil, recurringItemUsesExpenseUpload } from '../../../../constants/recurringDocumentationItems'
import { PFA_PATHS } from '../../../../config/pfaNavigation'
import { documentService, type DocumentSummary } from '../../../../services/document.service'
import { notificationService } from '../../../../services/notification.service'
import { accountingMonthKey, formatAccountingDeadline, formatAccountingMonth, isUploadedInAccountingMonth, requestedAccountingMonth } from '../../../../utils/accountingPeriod'
import { documentStatusLabel, normalizeDocumentStatus } from '../../../../utils/documentStatus'
import { openDocument } from '../../../common/documentViewerBus'
import { NOTIFICATIONS_CHANGED } from '../../../notifications/useNotifications'
import { Badge, Button, Card, FilePick, IconButton, Skeleton, Status, useToast, type Tone } from '../../pfa-ui'

const TONE = { verified: 'pos', pending: 'accent', rejected: 'neg' } as const satisfies Record<string, Tone>

/** Documentația lunii contabile: rapoartele și facturile platformelor, bonurile, deconturile. */
export function MonthlyDocs() {
  const toast = useToast()
  const [documents, setDocuments] = useState<DocumentSummary[] | null>(null)
  const [uploading, setUploading] = useState<string | null>(null)
  const [confirmed, setConfirmed] = useState<string[] | null>(null)
  const [confirming, setConfirming] = useState(false)
  const target = useMemo(() => requestedAccountingMonth(), [])
  const key = accountingMonthKey(target)

  const load = useCallback(
    () =>
      documentService
        .getByUser()
        .then(setDocuments)
        .catch(() => {
          setDocuments([])
          toast('Nu s-au putut încărca documentele.', 'error')
        }),
    [toast],
  )

  useEffect(() => {
    void load()
    notificationService
      .getMonthlyDocumentsConfirmations()
      .then(setConfirmed)
      .catch(() => setConfirmed([]))
  }, [load])

  const latest = useMemo(() => {
    const map = new Map<string, DocumentSummary>()
    for (const doc of documents ?? []) {
      if (!isUploadedInAccountingMonth(doc.uploadedAtUtc, target)) continue
      const existing = map.get(doc.category)
      if (!existing || new Date(doc.uploadedAtUtc) > new Date(existing.uploadedAtUtc)) map.set(doc.category, doc)
    }
    return map
  }, [documents, target])

  const upload = async (category: string, file: File, label: string) => {
    setUploading(category)
    try {
      const ext = file.name.split('.').pop()
      const safe = label.replace(/[/\\?%*:|"<>]/g, '-').slice(0, 80)
      await documentService.upload(new File([file], `${safe}.${ext}`, { type: file.type }), category)
      await load()
      toast('Document încărcat.', 'success')
    } catch {
      toast('Încărcarea documentului a eșuat.', 'error')
    } finally {
      setUploading(null)
    }
  }

  const confirmMonth = async () => {
    setConfirming(true)
    try {
      await notificationService.confirmMonthlyDocuments(key)
      setConfirmed((months) => [...(months ?? []), key])
      window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED))
      toast('Luna e completă.', 'success')
    } catch {
      toast('Nu am putut confirma luna.', 'error')
    } finally {
      setConfirming(false)
    }
  }

  const month = formatAccountingMonth(target)
  const monthConfirmed = confirmed?.includes(key) ?? false

  return (
    <Card
      flush
      bare
      title={month.charAt(0).toUpperCase() + month.slice(1)}
      meta={`Termen: ${formatAccountingDeadline(target)}`}
      aside={
        confirmed !== null &&
        (monthConfirmed ? (
          <Badge tone="pos" icon={LuCheck}>
            Luna e completă
          </Badge>
        ) : (
          <Button size="sm" variant="ghost" loading={confirming} onClick={() => void confirmMonth()}>
            Nu am bonuri de încărcat
          </Button>
        ))
      }
    >
      {documents === null ? (
        <div className="p-stack p-stack--sm" style={{ padding: 16 }}>
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} h={36} />
          ))}
        </div>
      ) : (
        <ul className="p-list">
          {RECURRING_DOCUMENTATION_ITEMS.map((item) => {
            if (recurringItemUsesExpenseUpload(item)) {
              const count = (documents ?? []).filter((d) => d.category === 'Cheltuiala' && isUploadedInAccountingMonth(d.uploadedAtUtc, target)).length
              return (
                <li key={item.id}>
                  <div className="p-item__main">
                    <div className="p-item__title">{item.label}</div>
                  </div>
                  <div className="p-item__end">
                    <Status tone={count ? 'pos' : 'neutral'}>{count ? `${count} încărcate` : 'Lipsă'}</Status>
                    <Button size="sm" variant="ghost" to={PFA_PATHS.expenses}>
                      Cheltuieli
                    </Button>
                  </div>
                </li>
              )
            }
            const doc = latest.get(item.category)
            const byAccountant = recurringItemUploadedByContabil(item)
            const state = doc ? normalizeDocumentStatus(doc.status) : null
            return (
              <li key={item.id} className="p-item--wrap">
                <div className="p-item__main">
                  <div className="p-item__title">{item.label}</div>
                  <div className="p-item__sub">{doc ? doc.originalFileName : byAccountant ? 'Îl încarcă contabilul' : '—'}</div>
                </div>
                <div className="p-item__end">
                  <Status tone={state ? TONE[state] : 'neutral'}>{doc ? documentStatusLabel(doc.status) : 'Lipsă'}</Status>
                  <div className="p-row" style={{ gap: 0, minWidth: 64, justifyContent: 'flex-end' }}>
                    {doc && (
                      <>
                        <IconButton size="sm" icon={LuEye} label="Deschide" onClick={() => openDocument(doc.id, doc.originalFileName)} />
                        <IconButton size="sm" icon={LuDownload} label="Descarcă" onClick={() => void documentService.downloadAndSave(doc.id, doc.originalFileName)} />
                      </>
                    )}
                  </div>
                  {!byAccountant && (
                    <FilePick accept=".pdf,.png,.jpg,.jpeg,.webp" onFile={(file) => void upload(item.category, file, item.label)} disabled={uploading === item.category}>
                      {(open) => (
                        <Button size="sm" variant={doc ? 'secondary' : 'primary'} icon={LuUpload} loading={uploading === item.category} onClick={open} style={{ minWidth: 104 }}>
                          {doc ? 'Reîncarcă' : 'Încarcă'}
                        </Button>
                      )}
                    </FilePick>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
