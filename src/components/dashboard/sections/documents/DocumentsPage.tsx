import { useCallback, useEffect, useMemo, useState } from 'react'
import { LuDownload, LuEye, LuUpload } from 'react-icons/lu'

import { PFA_PATHS } from '../../../../config/pfaNavigation'
import { documentService } from '../../../../services/document.service'
import { documentsOverviewService, type DocumentGroup, type DocumentOverviewItem, type DocumentOverviewStatus } from '../../../../services/documentsOverview.service'
import { getErrorMessage } from '../../../../utils/errorHandler'
import { openDocument } from '../../../common/documentViewerBus'
import { Button, Card, FilePick, IconButton, LinkTabs, Note, Page, PageHeader, Skeleton, Stat, Stats, Status, useToast, type Tone } from '../../pfa-ui'
import { MonthlyDocs } from './MonthlyDocs'

export type DocumentsTab = 'all' | DocumentGroup | 'monthly'

const GROUPS: ReadonlyArray<{ group: DocumentGroup; label: string; title: string; path: string; fallback: string }> = [
  { group: 'personal', label: 'Personale', title: 'Personale', path: PFA_PATHS.docsPersonal, fallback: 'CarteIdentitate' },
  { group: 'pfa', label: 'PFA', title: 'PFA', path: PFA_PATHS.docsPfa, fallback: 'CertificatInregistrare' },
  { group: 'vehicle', label: 'Mașină', title: 'Mașină', path: PFA_PATHS.docsVehicle, fallback: 'Talon' },
  { group: 'transport', label: 'Transport', title: 'Transport', path: PFA_PATHS.docsTransport, fallback: 'AutorizatieTransportAlternativ' },
]

/** Categoria în care se încarcă un document nou pentru fiecare tip din registry. */
const UPLOAD_CATEGORY: Record<string, string> = {
  'id-card': 'CarteIdentitate',
  'driving-license': 'PermisConducere',
  'professional-certificate': 'AtestatTransport',
  'criminal-record': 'CazierJudiciar',
  'medical-certificate': 'AdeverintaMedicala',
  'psychological-certificate': 'AvizPsihologic',
  'registration-certificate': 'CertificatInregistrare',
  constatator: 'CertificatConstatator',
  'vat-certificate': 'CertificatTvaIntracomunitar',
  'registration-document': 'Talon',
  'vehicle-identity-card': 'CarteIdentitateAuto',
  rca: 'RCA',
  'passenger-insurance': 'AsigurareCalatori',
  casco: 'Casco',
  'vehicle-contract': 'ContractInchiriere',
}

/** Un document lipsă e neutru: prima vizită nu trebuie să arate ca un ecran de erori. */
const TONE: Record<DocumentOverviewStatus, Tone> = {
  Lipsa: 'neutral',
  InVerificare: 'accent',
  Valid: 'pos',
  ExpiraCurand: 'warn',
  Expirat: 'neg',
  Respins: 'neg',
}

const ATTENTION = new Set<DocumentOverviewStatus>(['ExpiraCurand', 'Expirat', 'Respins'])

function statusLabel(item: DocumentOverviewItem): string {
  switch (item.status) {
    case 'Lipsa':
      return 'Lipsește'
    case 'InVerificare':
      return 'În verificare'
    case 'Respins':
      return 'Respins'
    case 'Expirat':
      return 'Expirat'
    case 'ExpiraCurand':
      return item.daysUntilExpiry === 0 ? 'Expiră azi' : `Expiră în ${item.daysUntilExpiry} zile`
    default:
      return 'Valid'
  }
}

const dateLabel = (value: string | null) => (value ? value.split('-').reverse().join('.') : null)

type Loaded = Partial<Record<DocumentGroup, DocumentOverviewItem[]>>

/**
 * Documente: actele personale, ale PFA-ului, ale mașinii, de transport și documentația lunară,
 * într-o singură pagină cu taburi. Fiecare tab are ruta lui; „Toate” le arată pe grupuri.
 */
export function DocumentsPage({ tab }: { tab: DocumentsTab }) {
  const toast = useToast()
  const [loaded, setLoaded] = useState<Loaded>({})
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback((group: DocumentGroup, signal?: AbortSignal) => {
    return documentsOverviewService
      .getGroup(group, signal)
      .then((data) => {
        if (!signal?.aborted) setLoaded((current) => ({ ...current, [group]: data.items ?? [] }))
      })
      .catch((cause: unknown) => {
        if (!signal?.aborted) setError(getErrorMessage(cause, 'Nu am putut încărca documentele.'))
      })
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    for (const { group } of GROUPS) void load(group, controller.signal)
    return () => controller.abort()
  }, [load])

  const all = useMemo(() => GROUPS.flatMap(({ group }) => loaded[group] ?? []), [loaded])
  const counts = useMemo(
    () => ({
      valid: all.filter((item) => item.status === 'Valid').length,
      attention: all.filter((item) => ATTENTION.has(item.status)).length,
      missing: all.filter((item) => item.status === 'Lipsa' && !item.isOptional).length,
      review: all.filter((item) => item.status === 'InVerificare').length,
    }),
    [all],
  )
  const problems = (group: DocumentGroup) => (loaded[group] ?? []).filter((item) => ATTENTION.has(item.status)).length

  const upload = async (group: DocumentGroup, item: DocumentOverviewItem, file: File) => {
    setBusy(item.key)
    try {
      await documentService.upload(file, UPLOAD_CATEGORY[item.key] ?? GROUPS.find((g) => g.group === group)!.fallback)
      toast(`„${item.label}” a fost încărcat.`, 'success')
      await load(group)
    } catch (cause) {
      toast(getErrorMessage(cause, `Încărcarea „${item.label}” a eșuat.`), 'error')
    } finally {
      setBusy(null)
    }
  }

  const download = async (item: DocumentOverviewItem) => {
    if (!item.documentId) return
    setBusy(item.key)
    try {
      await documentService.downloadAndSave(item.documentId, item.originalFileName ?? item.label)
    } catch (cause) {
      toast(getErrorMessage(cause, 'Documentul nu a putut fi descărcat.'), 'error')
    } finally {
      setBusy(null)
    }
  }

  const visible = tab === 'all' ? GROUPS : GROUPS.filter(({ group }) => group === tab)

  return (
    <Page>
      <PageHeader title="Documente" />

      <Stats cols={4}>
        <Stat label="Valide" value={counts.valid} />
        <Stat label="În verificare" value={counts.review} />
        <Stat label="De înlocuit" value={<span className={counts.attention ? 'p-neg' : undefined}>{counts.attention}</span>} />
        <Stat label="Lipsă" value={counts.missing} />
      </Stats>

      <LinkTabs
        label="Documente"
        items={[
          { to: PFA_PATHS.documents, label: 'Toate', active: tab === 'all' },
          ...GROUPS.map(({ group, label, path }) => ({ to: path, label, active: tab === group, count: problems(group), warn: true })),
          { to: PFA_PATHS.docsRecurring, label: 'Lunare', active: tab === 'monthly' },
        ]}
      />

      {error && <Note tone="neg">{error}</Note>}

      {tab === 'monthly' ? (
        <MonthlyDocs />
      ) : (
        visible.map(({ group, title }) => {
          const items = loaded[group]
          const readOnly = group === 'transport'
          return (
            <Card key={group} flush bare title={tab === 'all' ? title : undefined}>
              {!items ? (
                <div className="p-stack p-stack--sm" style={{ padding: 16 }}>
                  {Array.from({ length: 3 }).map((_, i) => (
                    <Skeleton key={i} h={36} />
                  ))}
                </div>
              ) : (
                <ul className="p-list p-docs">
                  {items.map((item) => (
                    <DocumentRow
                      key={item.key}
                      item={item}
                      busy={busy === item.key}
                      readOnly={readOnly}
                      onUpload={(file) => void upload(group, item, file)}
                      onDownload={() => void download(item)}
                    />
                  ))}
                </ul>
              )}
            </Card>
          )
        })
      )}
    </Page>
  )
}

function DocumentRow({ item, busy, readOnly, onUpload, onDownload }: { item: DocumentOverviewItem; busy: boolean; readOnly: boolean; onUpload: (file: File) => void; onDownload: () => void }) {
  const has = item.documentId !== null
  const until = dateLabel(item.expiresOn)
  const issued = dateLabel(item.issuedOn)
  const meta = has ? [issued && `Eliberat ${issued}`, until && `Valabil până la ${until}`].filter(Boolean).join(' · ') : readOnly ? 'Îl obține agentul RIDElance' : null

  return (
    <li className="p-item--wrap" data-status={item.status}>
      <div className="p-item__main">
        <div className="p-item__title">{item.label}</div>
        {meta && <div className="p-item__sub">{meta}</div>}
      </div>
      <div className="p-item__end">
        <Status tone={TONE[item.status]}>{statusLabel(item)}</Status>
        <div className="p-row" style={{ gap: 0, minWidth: 64, justifyContent: 'flex-end' }}>
          {has && (
            <>
              <IconButton size="sm" icon={LuEye} label="Vezi document" disabled={busy} onClick={() => openDocument(item.documentId!, item.originalFileName ?? item.label)} />
              <IconButton size="sm" icon={LuDownload} label="Descarcă" disabled={busy} onClick={onDownload} />
            </>
          )}
        </div>
        {!readOnly && (
          <FilePick accept="image/*,application/pdf" onFile={onUpload} disabled={busy}>
            {(open) => (
              <Button size="sm" variant={has ? 'secondary' : 'primary'} icon={LuUpload} loading={busy} onClick={open} style={{ minWidth: 112 }}>
                {has ? 'Înlocuiește' : 'Încarcă'}
              </Button>
            )}
          </FilePick>
        )}
      </div>
    </li>
  )
}
