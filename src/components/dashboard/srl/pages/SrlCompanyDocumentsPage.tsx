import { useCallback, useEffect, useRef, useState } from 'react'
import { LuDownload, LuUpload } from 'react-icons/lu'

import { documentService, type DocumentSummary } from '../../../../services/document.service'
import { Button, Dialog, Field, IconButton, Note, Select, Skeleton } from '../../pfa-ui'
import { PageHeader, Panel, StatCard, StatGrid, StatusChip } from '../../ui'
import { DateField } from '../../../common/DateField'
import { useQuickActionIntent } from '../../layout/useQuickActionIntent'

/**
 * Documentele societății.
 *
 * Nu are backend propriu: folosește exact modulul de documente al platformei, filtrat pe
 * categoriile care descriu o firmă. O tabelă separată „documente SRL" ar fi însemnat două locuri
 * în care expiră acte, iar alertele de pe Acasă citesc dintr-unul singur.
 */

/** Categoriile care aparțin firmei, nu unei persoane sau unei mașini. */
const COMPANY_CATEGORIES: { value: string; label: string; expires: boolean }[] = [
  { value: 'CertificatInregistrare', label: 'Certificat de înregistrare', expires: false },
  { value: 'CertificatConstatator', label: 'Certificat constatator', expires: false },
  { value: 'AutorizatieTransportAlternativ', label: 'Autorizație transport alternativ', expires: true },
  { value: 'CopieConforma', label: 'Copie conformă', expires: true },
  { value: 'AsigurareCalatori', label: 'Asigurare călători', expires: true },
]

const CATEGORY_LABELS = new Map(COMPANY_CATEGORIES.map((c) => [c.value, c.label]))

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('ro-RO', { day: '2-digit', month: 'short', year: 'numeric' })
}

/** Zile rămase până la o dată. Ceasul vine de la apelant: citirea lui în randare e impură. */
function daysUntil(iso: string, nowMs: number): number {
  return Math.ceil((new Date(iso).getTime() - nowMs) / 86_400_000)
}

/** Zilele rămase până la expirare decid tonul; „fără expirare" nu e o stare de alarmă. */
function ExpiryChip({ expiresAtUtc, nowMs }: { expiresAtUtc: string | null; nowMs: number }) {
  if (!expiresAtUtc) {
    return <StatusChip label="Fără expirare" tone="neutral" size="sm" />
  }

  const days = daysUntil(expiresAtUtc, nowMs)

  if (days < 0) return <StatusChip label="Expirat" tone="error" size="sm" outlined />
  if (days <= 30) {
    return <StatusChip label={`${days} ${days === 1 ? 'zi' : 'zile'}`} tone="warning" size="sm" outlined />
  }
  return <StatusChip label={formatDate(expiresAtUtc)} tone="active" size="sm" />
}

export function SrlCompanyDocumentsPage() {
  const [documents, setDocuments] = useState<DocumentSummary[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  // „Încarcă document” din meniul „+” deschide direct încărcarea.
  const { intent, clearIntent } = useQuickActionIntent()
  const [reloadToken, setReloadToken] = useState(0)
  // Un singur „acum" pentru toată pagina: două citiri ale ceasului ar putea încadra același
  // document în praguri diferite, în aceeași randare.
  const [nowMs] = useState(() => Date.now())

  const reload = useCallback(() => setReloadToken((token) => token + 1), [])

  useEffect(() => {
    let cancelled = false

    documentService
      .getByUser()
      .then((all) => {
        if (cancelled) return
        // Filtrarea e în frontend fiindcă endpointul întoarce toate documentele contului, iar
        // „ale firmei" e o citire, nu o proprietate stocată pe document.
        setDocuments(all.filter((d) => CATEGORY_LABELS.has(d.category)))
        setError(null)
      })
      .catch(() => {
        if (!cancelled) setError('Nu am putut încărca documentele.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [reloadToken])

  const download = async (doc: DocumentSummary) => {
    try {
      await documentService.downloadAndSave(doc.id, doc.originalFileName)
    } catch {
      setError('Nu am putut descărca documentul.')
    }
  }

  if (loading) {
    return (
      <div className="p-stack p-srlpage" style={{ gap: 20 }}>
        <Skeleton h={72} r={12} />
        <Skeleton h={300} r={12} />
      </div>
    )
  }

  if (error && !documents) {
    return (
      <div className="p-srlpage">
        <Note tone="neg">{error}</Note>
      </div>
    )
  }

  const items = documents ?? []
  const expiringSoon = items.filter((d) => {
    if (!d.expiresAtUtc) return false
    const days = daysUntil(d.expiresAtUtc, nowMs)
    return days >= 0 && days <= 30
  }).length
  const totalSize = items.reduce((sum, d) => sum + d.fileSize, 0)

  return (
    <div className="p-stack p-srlpage" style={{ gap: 20 }}>
      <PageHeader
        title="Documente societate"
        actions={
          <Button variant="primary" icon={LuUpload} onClick={() => setDialogOpen(true)}>
            Încarcă document
          </Button>
        }
      />

      {error && <Note tone="neg">{error}</Note>}

      <StatGrid columns={3} mobileColumns={3}>
        <StatCard label="Documente stocate" value={String(items.length)} />
        <StatCard label="Expiră în 30 de zile" value={String(expiringSoon)} />
        <StatCard label="Spațiu folosit" value={formatSize(totalSize)} />
      </StatGrid>

      <Panel title="Dosarul firmei">
        {items.length === 0 ? (
          <p className="p-muted" style={{ margin: 0, padding: '16px 0' }}>
            Niciun document încărcat. Începe cu certificatul de înregistrare.
          </p>
        ) : (
          <div className="p-table-wrap">
            <table className="p-table" style={{ minWidth: 640 }}>
              <thead>
                <tr>
                  {['Document', 'Tip', 'Încărcat', 'Expirare', ''].map((h, i) => (
                    <th key={h || i}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.map((doc) => (
                  <tr key={doc.id} style={{ verticalAlign: 'top' }}>
                    <td>
                      <div style={{ fontWeight: 700 }}>{doc.originalFileName}</div>
                      <div className="p-xs p-subtle">{formatSize(doc.fileSize)}</div>
                    </td>
                    <td className="p-muted">{CATEGORY_LABELS.get(doc.category) ?? doc.category}</td>
                    <td>{formatDate(doc.uploadedAtUtc)}</td>
                    <td>
                      <ExpiryChip expiresAtUtc={doc.expiresAtUtc ?? null} nowMs={nowMs} />
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <IconButton
                        icon={LuDownload}
                        size="sm"
                        label={`Descarcă ${doc.originalFileName}`}
                        onClick={() => void download(doc)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <UploadDialog
        open={dialogOpen || intent === 'document'}
        onClose={() => {
          setDialogOpen(false)
          clearIntent()
        }}
        onUploaded={() => {
          setDialogOpen(false)
          clearIntent()
          reload()
        }}
      />
    </div>
  )
}

function UploadDialog({
  open,
  onClose,
  onUploaded,
}: {
  open: boolean
  onClose: () => void
  onUploaded: () => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [category, setCategory] = useState(COMPANY_CATEGORIES[0].value)
  const [expiresAt, setExpiresAt] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const selected = COMPANY_CATEGORIES.find((c) => c.value === category)

  const upload = async () => {
    if (!file) {
      setError('Alege un fișier.')
      return
    }

    setUploading(true)
    setError(null)
    try {
      await documentService.upload(
        file,
        category,
        undefined,
        undefined,
        // Data se trimite la miezul zilei UTC, ca fusul să n-o mute cu o zi înapoi.
        expiresAt ? new Date(`${expiresAt}T12:00:00Z`).toISOString() : undefined,
        setProgress,
      )
      setFile(null)
      setExpiresAt('')
      setProgress(0)
      onUploaded()
    } catch {
      setError('Nu am putut încărca documentul.')
    } finally {
      setUploading(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Încarcă document"
      width={440}
      onSubmit={() => void upload()}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Renunță
          </Button>
          <Button variant="primary" type="submit" disabled={uploading || !file} loading={uploading}>
            {uploading ? 'Se încarcă…' : 'Încarcă'}
          </Button>
        </>
      }
    >
      <div className="p-stack" style={{ gap: 14 }}>
        {error && <Note tone="neg">{error}</Note>}

        <Field label="Tip document">
          <Select
            value={category}
            onValueChange={setCategory}
            aria-label="Tip document"
            options={COMPANY_CATEGORIES.map((c) => ({ value: c.value, label: c.label }))}
          />
        </Field>

        {/* Data de expirare se cere doar acolo unde documentul chiar expiră. */}
        {selected?.expires && <DateField label="Expiră la" value={expiresAt} onChange={setExpiresAt} />}

        <Button block icon={LuUpload} onClick={() => inputRef.current?.click()}>
          {file ? file.name : 'Alege fișier'}
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.png,.jpg,.jpeg,.webp"
          hidden
          onChange={(e) => {
            setFile(e.target.files?.[0] ?? null)
            e.target.value = ''
          }}
        />

        {uploading && progress > 0 && <span className="p-small p-muted">Se încarcă… {progress}%</span>}
      </div>
    </Dialog>
  )
}
