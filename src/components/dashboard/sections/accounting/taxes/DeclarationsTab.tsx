import { useEffect, useState } from 'react'
import { LuFileCheck, LuFileText } from 'react-icons/lu'

import { clientDeclarationsService, type ClientDeclarationState } from '../../../../../services/clientDeclarations.service'
import { taxObligationsService, type TaxObligation } from '../../../../../services/taxObligations.service'
import { getErrorMessage } from '../../../../../utils/errorHandler'
import { openDocument } from '../../../../common/documentViewerBus'
import { Card, Empty, IconButton, Money, Note, Select, Skeleton, Status, type Tone } from '../../../pfa-ui'

/** Ce e fiecare declarație, fără coduri ca titlu (spec declarații §7). */
const TITLE: Record<string, string> = {
  D100: 'Impozit nerezident',
  D301: 'TVA intracomunitar',
  D390: 'Recapitulativă',
  D207: 'Informativă nerezidenți',
  D205: 'Informativă chirii',
  D212: 'Declarația unică',
}
const REPORT_ONLY = new Set(['D390', 'D207', 'D205'])

const STATE: Record<ClientDeclarationState, { label: string; tone: Tone }> = {
  IN_PREPARATION: { label: 'În pregătire', tone: 'neutral' },
  SUBMITTED: { label: 'Depusă', tone: 'accent' },
  CONFIRMED_BY_ANAF: { label: 'Confirmată ANAF', tone: 'pos' },
  WITH_ACCOUNTANT: { label: 'La contabil', tone: 'warn' },
}
const OBLIGATION_TONE: Record<TaxObligation['status'], Tone> = { InPregatire: 'neutral', Depusa: 'accent', DePlata: 'warn', Platita: 'pos' }

interface Row {
  id: string
  code: string
  title: string
  period: string
  amount: number
  dueDate: string | null
  overdue: boolean
  status: { label: string; tone: Tone }
  documents: Array<{ id: string; name: string; label: string; receipt?: boolean }>
}

function periodLabel(period: string): string {
  if (period.length === 4) return `Anul ${period}`
  const [year, month] = period.split('-').map(Number)
  const label = new Date(year, month - 1, 1).toLocaleDateString('ro-RO', { month: 'long', year: 'numeric' })
  return label.charAt(0).toUpperCase() + label.slice(1)
}
const dateLabel = (value: string) => value.split('-').reverse().join('.')

/** PFA Full: declarațiile depuse de contabil și obligațiile adăugate de el, într-un singur tabel. */
export function DeclarationsTab() {
  const now = new Date().getFullYear()
  const [year, setYear] = useState(now)
  const [state, setState] = useState<{ year: number; rows: Row[]; error: string | null } | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.allSettled([clientDeclarationsService.list(year), taxObligationsService.getAll(undefined, year)]).then(([declarations, obligations]) => {
      if (cancelled) return
      const rows: Row[] = []
      if (declarations.status === 'fulfilled') {
        for (const item of declarations.value) {
          rows.push({
            id: item.declarationId,
            code: item.type,
            title: TITLE[item.type] ?? item.type,
            period: periodLabel(item.period),
            amount: REPORT_ONLY.has(item.type) ? 0 : item.amount,
            dueDate: item.dueDate,
            overdue: false,
            status: STATE[item.state],
            documents: [
              ...(item.pdfDocumentId ? [{ id: item.pdfDocumentId, name: `${item.type}-${item.period}.pdf`, label: 'Declarația' }] : []),
              ...(item.receiptDocumentId ? [{ id: item.receiptDocumentId, name: `Recipisa-${item.type}-${item.period}.pdf`, label: 'Recipisa', receipt: true }] : []),
            ],
          })
        }
      }
      if (obligations.status === 'fulfilled') {
        for (const item of obligations.value) {
          rows.push({
            id: item.id,
            code: item.type,
            title: item.typeLabel,
            period: item.periodLabel,
            amount: item.amountDue,
            dueDate: item.dueDate,
            overdue: item.isOverdue,
            status: { label: item.statusLabel, tone: item.isOverdue ? 'neg' : OBLIGATION_TONE[item.status] },
            documents: item.documentId ? [{ id: item.documentId, name: `${item.typeLabel}.pdf`, label: 'Document' }] : [],
          })
        }
      }
      rows.sort((a, b) => (b.dueDate ?? '').localeCompare(a.dueDate ?? ''))
      const failed = declarations.status === 'rejected' && obligations.status === 'rejected'
      setState({ year, rows, error: failed ? getErrorMessage(declarations.reason, 'Nu am putut încărca declarațiile.') : null })
    })
    return () => {
      cancelled = true
    }
  }, [year])

  const loading = !state || state.year !== year
  const rows = state?.rows ?? []
  const due = rows.filter((row) => row.amount > 0 && row.status.tone !== 'pos').reduce((sum, row) => sum + row.amount, 0)

  return (
    <Card
      flush
      bare
      title="Depuse de contabil"
      meta={!loading && due > 0 ? <>De plată: <Money value={due} /></> : undefined}
      aside={
        <Select aria-label="An" value={year} onChange={(e) => setYear(Number(e.target.value))} style={{ height: 32, width: 'auto' }}>
          {[now, now - 1, now - 2].map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </Select>
      }
    >
      {state?.error && (
        <div style={{ padding: 16 }}>
          <Note tone="neg">{state.error}</Note>
        </div>
      )}
      {loading ? (
        <div className="p-stack p-stack--sm" style={{ padding: 16 }}>
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} h={36} />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <Empty icon={LuFileText} title={`Nicio declarație în ${year}`} />
      ) : (
        <DeclarationTable rows={rows} />
      )}
    </Card>
  )
}

function DeclarationTable({ rows }: { rows: Row[] }) {
  return (
    <div className="p-table-wrap">
      <table className="p-table">
        <thead>
          <tr>
            <th>Declarație</th>
            <th>Perioada</th>
            <th className="p-r">De plată</th>
            <th>Termen</th>
            <th>Stare</th>
            <th aria-label="Documente" />
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td>
                <span className="p-strong">{row.title}</span> <span className="p-xs p-subtle p-mono">{row.code}</span>
              </td>
              <td className="p-muted p-nowrap">{row.period}</td>
              <td className="p-r">{row.amount > 0 ? <Money value={row.amount} /> : <span className="p-subtle">—</span>}</td>
              <td className={row.overdue ? 'p-neg p-num p-nowrap' : 'p-num p-nowrap'}>{row.dueDate ? dateLabel(row.dueDate) : '—'}</td>
              <td>
                <Status tone={row.status.tone}>{row.status.label}</Status>
              </td>
              <td className="p-r p-nowrap">
                {row.documents.map((doc) => (
                  <IconButton key={doc.id} size="sm" icon={doc.receipt ? LuFileCheck : LuFileText} label={doc.label} onClick={() => openDocument(doc.id, doc.name)} />
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
