import { useCallback, useEffect, useRef, useState } from 'react'
import { LuDownload, LuFolderOpen, LuUpload } from 'react-icons/lu'

import { documentService, type DocumentSummary } from '../../../../services/document.service'
import { Badge, Button, Card, Dialog, Empty, Field, IconButton, Note, Page, PageHeader, Select, Stat, Stats } from '../../pfa-ui'
import { SrlTabs } from '../PageTabs'
import { DataTable, PageError, PageLoading } from '../parts'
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
    return <Badge>Fără termen</Badge>
  }

  const days = daysUntil(expiresAtUtc, nowMs)

  if (days < 0) return <Badge tone="neg">Expirat</Badge>
  if (days <= 30) {
    return <Badge tone="warn">Expiră în {days === 1 ? 'o zi' : `${days} zile`}</Badge>
  }
  return <Badge tone="pos">Până pe {formatDate(expiresAtUtc)}</Badge>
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

  if (loading) return <PageLoading title="Documente" />
  if (error && !documents) return <PageError title="Documente" message={error} onRetry={reload} />

  const items = documents ?? []
  const expiringSoon = items.filter((d) => {
    if (!d.expiresAtUtc) return false
    const days = daysUntil(d.expiresAtUtc, nowMs)
    return days >= 0 && days <= 30
  }).length
  const expired = items.filter((d) => d.expiresAtUtc && daysUntil(d.expiresAtUtc, nowMs) < 0).length

  return (
    <Page>
      <PageHeader
        title="Documente"
        actions={
          <Button variant="primary" icon={LuUpload} onClick={() => setDialogOpen(true)}>
            Document nou
          </Button>
        }
      />
      <SrlTabs group="documents" />

      {error && <Note tone="neg">{error}</Note>}

      <Stats cols={3}>
        <Stat label="Documente" value={items.length} />
        <Stat label="Expiră în 30 de zile" value={expiringSoon} />
        <Stat label="Expirate" value={expired} />
      </Stats>

      <Card title="Dosarul firmei" flush bare>
        <DataTable
          isEmpty={items.length === 0}
          empty={<Empty icon={LuFolderOpen} title="Începe cu certificatul de înregistrare" />}
          columns={[{ label: 'Document' }, { label: 'Încărcat', desktop: true }, { label: 'Valabilitate' }, { label: '', right: true }]}
        >
          {items.map((doc) => (
            <tr key={doc.id}>
              <td>
                <span className="p-strong">{CATEGORY_LABELS.get(doc.category) ?? doc.category}</span>
                <div className="p-xs p-subtle p-ellipsis" style={{ maxWidth: 260 }}>{doc.originalFileName}</div>
              </td>
              <td className="p-hide-sm p-muted p-nowrap">{formatDate(doc.uploadedAtUtc)}</td>
              <td>
                <ExpiryChip expiresAtUtc={doc.expiresAtUtc ?? null} nowMs={nowMs} />
              </td>
              <td className="p-r">
                <IconButton icon={LuDownload} size="sm" label={`Descarcă ${doc.originalFileName}`} onClick={() => void download(doc)} />
              </td>
            </tr>
          ))}
        </DataTable>
      </Card>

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
    </Page>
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
