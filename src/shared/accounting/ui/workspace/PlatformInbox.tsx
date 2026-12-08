import { useEffect, useRef, useState, type DragEvent } from 'react'
import { LuFileUp } from 'react-icons/lu'

import { Button, Combobox, Dialog } from '../../../../components/dashboard/pfa-ui'

import { accountingApi } from '../../api/accountingApi'
import type { ClientWorkspaceRow, Period, PlatformInboxItem, PlatformInboxResult, PlatformInboxStatus } from '../../api/types'
import { formatPeriod } from '../../format'
import { useAction } from '../notify'
import { errorMessage } from '../useApi'
import { MonthSelect, Panel, SectionTitle, StatusPill } from './parts'
import type { Cell } from './status'

const STATUS_CELL: Record<PlatformInboxStatus, Cell> = {
  MATCHING: { tone: 'blue', label: 'Se caută clientul' },
  ASSIGNED: { tone: 'green', label: 'Alocat' },
  NEEDS_REVIEW: { tone: 'yellow', label: 'De verificat' },
  UNKNOWN_CUI: { tone: 'red', label: 'CUI necunoscut' },
  DISMISSED: { tone: 'gray', label: 'Respins' },
  FAILED: { tone: 'red', label: 'Necitit' },
}

function resultCell(result: PlatformInboxResult): Cell {
  if (!result.status) return { tone: 'gray', label: result.message.startsWith('Duplicat') ? 'Duplicat' : 'Refuzat' }
  if (result.status === 'ASSIGNED') return { tone: 'green', label: result.pfaName ?? 'Alocat' }
  return STATUS_CELL[result.status]
}

/** Starea e deja pe insignă: motivul fără „De verificat:” în față. */
function withoutStatus(reason: string): string {
  const rest = reason.replace(/^De verificat:\s*/, '')
  return rest.charAt(0).toUpperCase() + rest.slice(1)
}

const isPdf = (file: File) => file.type.includes('pdf') || file.name.toLowerCase().endsWith('.pdf')

/**
 * „Încarcă documente” din „Clienți PFA”: rapoartele de venituri și facturile de comision pentru mai mulți
 * clienți deodată. Încărcarea pornește la alegerea fișierelor; fiecare rând spune unde a ajuns fișierul.
 */
export function UploadDocumentsDialog({
  open,
  period: initialPeriod,
  current,
  onClose,
  onUploaded,
}: {
  open: boolean
  period: Period
  current: Period
  onClose: () => void
  onUploaded: () => void
}) {
  const [period, setPeriod] = useState(initialPeriod)
  const [results, setResults] = useState<PlatformInboxResult[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  const upload = async (files: File[]) => {
    if (files.length === 0 || busy) return
    setBusy(true)
    setError(null)
    try {
      const uploaded = await accountingApi.platformInbox.upload(period, files)
      setResults((previous) => [...uploaded, ...previous])
      onUploaded()
    } catch (failure) {
      setError(errorMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  const drop = (event: DragEvent) => {
    event.preventDefault()
    setDragging(false)
    void upload([...event.dataTransfer.files].filter(isPdf))
  }

  const close = () => {
    setResults([])
    setError(null)
    onClose()
  }

  return (
    <Dialog open={open} onClose={close} title="Încarcă documente" width={600} footer={<Button onClick={close}>Închide</Button>}>
      <div className="ac-stack">
        <MonthSelect value={period} current={current} onChange={setPeriod} />
        <button
          type="button"
          className={`ac-drop${dragging ? ' is-drag' : ''}`}
          onClick={() => input.current?.click()}
          onDragOver={(event) => {
            event.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={drop}
          disabled={busy}
        >
          <LuFileUp aria-hidden />
          {busy ? 'Se încarcă…' : 'Alege sau trage fișierele PDF'}
        </button>
        <input
          ref={input}
          type="file"
          accept="application/pdf,.pdf"
          multiple
          hidden
          aria-label="Fișiere PDF"
          onChange={(event) => {
            const files = [...(event.target.files ?? [])]
            event.target.value = ''
            void upload(files)
          }}
        />
        {error && <p className="ac-text ac-neg">{error}</p>}
        {results.length > 0 && (
          <div className="ac-results">
            {results.map((result, index) => (
              <div key={`${result.itemId ?? result.fileName}-${index}`}>
                <div className="ac-row ac-row--between" style={{ flexWrap: 'nowrap', gap: 12 }}>
                  <span className="ac-name" style={{ fontSize: 14, overflowWrap: 'anywhere' }}>
                    {result.fileName}
                  </span>
                  <StatusPill cell={resultCell(result)} />
                </div>
                {result.status !== 'ASSIGNED' && <span className="ac-muted" style={{ fontSize: 13 }}>{withoutStatus(result.message)}</span>}
              </div>
            ))}
          </div>
        )}
      </div>
    </Dialog>
  )
}

function InboxRow({
  item,
  clients,
  busy,
  onAssign,
  onDismiss,
}: {
  item: PlatformInboxItem
  clients: ClientWorkspaceRow[]
  busy: boolean
  onAssign: (pfaId: string) => void
  onDismiss: () => void
}) {
  const [query, setQuery] = useState('')
  const label = (client: ClientWorkspaceRow) => (client.cui ? `${client.name} · ${client.cui}` : client.name)
  const needle = query.trim().toLowerCase()
  const matches = needle ? clients.filter((client) => label(client).toLowerCase().includes(needle)) : clients

  return (
    <div className="ac-inbox">
      <div className="ac-inbox__main">
        <div className="ac-row" style={{ gap: 10 }}>
          <span className="ac-name" style={{ fontSize: 14, overflowWrap: 'anywhere' }}>
            {item.fileName}
          </span>
          <span className="ac-muted" style={{ fontSize: 13 }}>
            {formatPeriod(item.period)}
          </span>
          <StatusPill cell={STATUS_CELL[item.status]} />
        </div>
        {item.reason && <span className="ac-muted" style={{ fontSize: 13 }}>{withoutStatus(item.reason)}</span>}
      </div>
      {item.status !== 'MATCHING' && (
        <div className="ac-inbox__assign">
          <Combobox
            value={query}
            onInputChange={setQuery}
            options={matches}
            getLabel={label}
            onPick={(client) => onAssign(client.pfaId)}
            disabled={busy}
            placeholder="Alocă la client"
            aria-label="Alocă la client"
          />
          <Button variant="ghost" disabled={busy} onClick={onDismiss}>
            Respinge
          </Button>
        </div>
      )}
    </div>
  )
}

/** Documentele încărcate global care nu s-au putut aloca: Adminul alege clientul sau le respinge. */
export function UnassignedDocuments({
  items,
  clients,
  onChanged,
}: {
  items: PlatformInboxItem[]
  clients: ClientWorkspaceRow[]
  onChanged: () => void
}) {
  const { busy, run } = useAction()

  // Cât timp se caută clientul după comision, lista se reîmprospătează singură.
  const matching = items.some((item) => item.status === 'MATCHING')
  useEffect(() => {
    if (!matching) return
    const timer = setInterval(onChanged, 3000)
    return () => clearInterval(timer)
  }, [matching, onChanged])

  if (items.length === 0) return null
  const review = items.filter((item) => item.status !== 'MATCHING').length

  return (
    <Panel>
      <div style={{ padding: '16px 20px 8px' }}>
        <SectionTitle tone={review > 0 ? 'red' : 'blue'} title="Documente nealocate" count={items.length} />
      </div>
      {items.map((item) => (
        <InboxRow
          key={item.id}
          item={item}
          clients={clients}
          busy={busy === item.id}
          onAssign={(pfaId) => void run(item.id, () => accountingApi.platformInbox.assign(item.id, pfaId), 'Document alocat.').then((ok) => ok && onChanged())}
          onDismiss={() => void run(item.id, () => accountingApi.platformInbox.dismiss(item.id), 'Document respins.').then((ok) => ok && onChanged())}
        />
      ))}
    </Panel>
  )
}
