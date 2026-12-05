import { Fragment, useState, type ReactNode } from 'react'
import { LuChevronDown, LuChevronRight, LuDownload, LuPlus, LuTrash2 } from 'react-icons/lu'

import { clientRegistersService } from '../../../../services/clientRegisters.service'
import type { RefRow } from '../../../../shared/accounting/api/types'
import { formatAmount, formatDate } from '../../../../shared/accounting/format'
import { REF_STATUS, REGISTER_EXCEPTION_LABEL } from '../../../../shared/accounting/statusLabels'
import { downloadBlob, useApi } from '../../../../shared/accounting/ui/useApi'
import { getErrorMessage } from '../../../../utils/errorHandler'
import { Badge, Button, Card, Empty, IconButton, Input, Note, Segmented, Skeleton } from '../../pfa-ui'

type Draft = { date: string; documentLabel: string; description: string; direction: 'INCOME' | 'EXPENSE'; channel: 'BANK' | 'CASH'; amount: string }

const emptyDraft = (): Draft => ({ date: new Date().toISOString().slice(0, 10), documentLabel: '', description: '', direction: 'INCOME', channel: 'BANK', amount: '' })

const TITLE = {
  rjip: 'Registrul-jurnal de încasări și plăți (RJIP)',
  ref: 'Registrul de evidență fiscală (REF)',
} as const

/**
 * PFAlone: titularul își trece singur încasările și plățile în RJIP. Nimic nu se completează
 * automat; REF-ul și D212 se calculează din ce trece aici.
 */
function EntryForm({ onSaved }: { onSaved: () => void }) {
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const amount = Number(draft.amount.replace(/\s/g, '').replace(',', '.'))
  const valid = draft.date && draft.documentLabel.trim() && draft.description.trim() && Number.isFinite(amount) && amount > 0
  const set = (patch: Partial<Draft>) => setDraft((previous) => ({ ...previous, ...patch }))

  const save = async () => {
    setBusy(true)
    try {
      await clientRegistersService.addEntry({
        date: draft.date,
        documentLabel: draft.documentLabel.trim(),
        counterparty: null,
        description: draft.description.trim(),
        transactionType: draft.direction,
        paymentMethod: draft.channel,
        amount,
        category: null,
      })
      setDraft(emptyDraft())
      setError('')
      onSaved()
    } catch (cause) {
      setError(getErrorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      className="p-entry"
      onSubmit={(event) => {
        event.preventDefault()
        if (valid) void save()
      }}
    >
      <div className="p-entry__row">
        <Input type="date" aria-label="Data" value={draft.date} onChange={(e) => set({ date: e.target.value })} />
        <Input aria-label="Document" placeholder="Document" value={draft.documentLabel} onChange={(e) => set({ documentLabel: e.target.value })} />
        <Input aria-label="Explicație" placeholder="Explicație" value={draft.description} onChange={(e) => set({ description: e.target.value })} />
        <Segmented
          label="Tip"
          value={draft.direction}
          options={[
            { value: 'INCOME', label: 'Încasare' },
            { value: 'EXPENSE', label: 'Plată' },
          ]}
          onChange={(direction) => set({ direction })}
        />
        <Segmented
          label="Canal"
          value={draft.channel}
          options={[
            { value: 'BANK', label: 'Bancă' },
            { value: 'CASH', label: 'Numerar' },
          ]}
          onChange={(channel) => set({ channel })}
        />
        <Input aria-label="Sumă (lei)" placeholder="Sumă (lei)" inputMode="decimal" value={draft.amount} onChange={(e) => set({ amount: e.target.value })} />
        <Button type="submit" variant="primary" icon={LuPlus} disabled={!valid} loading={busy}>
          Adaugă
        </Button>
      </div>
      {error && <Note tone="neg">{error}</Note>}
    </form>
  )
}

export function CurrentRegisters({ kind, year, yearPicker }: { kind: 'rjip' | 'ref'; year: number; yearPicker: ReactNode }) {
  const rjip = useApi(() => (kind === 'rjip' ? clientRegistersService.rjip(year) : Promise.resolve(null)), [kind, year])
  const ref = useApi(() => (kind === 'ref' ? clientRegistersService.ref(year) : Promise.resolve(null)), [kind, year])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const state = kind === 'rjip' ? rjip : ref

  const remove = async (id: string) => {
    setBusy(true)
    try {
      await clientRegistersService.deleteEntry(id)
      setError('')
      rjip.reload()
    } catch (cause) {
      setError(getErrorMessage(cause))
    } finally {
      setBusy(false)
    }
  }
  const exportPdf = async () => {
    setBusy(true)
    try {
      downloadBlob(await clientRegistersService.exportRegister(kind, year), `${kind.toUpperCase()}_${year}.pdf`)
      setError('')
    } catch (cause) {
      setError(getErrorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  const totals = rjip.data
    ? (['cashIn', 'bankIn', 'cashOut', 'bankOut'] as const).map((key) => rjip.data!.monthTotals.reduce((total, item) => total + item[key], 0))
    : []

  return (
    <Card
      flush
      bare
      title={TITLE[kind]}
      meta={kind === 'ref' && ref.data ? REF_STATUS[ref.data.status].label : undefined}
      aside={
        <div className="p-row" style={{ gap: 8 }}>
          {yearPicker}
          <Button size="sm" icon={LuDownload} disabled={busy || state.loading || !!state.error} onClick={() => void exportPdf()}>
            PDF
          </Button>
        </div>
      }
    >
      {kind === 'rjip' && <EntryForm onSaved={rjip.reload} />}
      {(error || state.error) && (
        <div style={{ padding: '12px 16px 0' }}>
          <Note tone="neg" actions={state.error ? <Button size="sm" onClick={state.reload}>Reîncearcă</Button> : undefined}>
            {error || state.error}
          </Note>
        </div>
      )}
      {state.loading ? (
        <div className="p-stack p-stack--sm" style={{ padding: 16 }}>
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} h={34} />
          ))}
        </div>
      ) : state.error ? null : kind === 'rjip' && rjip.data ? (
        rjip.data.rows.length ? (
          <div className="p-table-wrap">
            <table className="p-table p-table--compact" style={{ minWidth: 820 }}>
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Document / explicații</th>
                  <th className="p-r">Încasări cash</th>
                  <th className="p-r">Încasări bancă</th>
                  <th className="p-r">Plăți cash</th>
                  <th className="p-r">Plăți bancă</th>
                  <th aria-label="Acțiuni" />
                </tr>
              </thead>
              <tbody>
                {rjip.data.rows.map((row, index) => (
                  <tr key={`${row.ledgerEntryId}-${index}`}>
                    <td className="p-nowrap p-muted p-num">{formatDate(row.date)}</td>
                    <td>
                      <div className="p-strong">{row.document}</div>
                      <div className="p-xs p-muted">
                        {row.operation}
                        {row.exception && (
                          <>
                            {' '}
                            <Badge tone="warn">{REGISTER_EXCEPTION_LABEL[row.exception]}</Badge>
                          </>
                        )}
                      </div>
                    </td>
                    {[row.cashIn, row.bankIn, row.cashOut, row.bankOut].map((value, col) => (
                      <td key={col} className={value ? 'p-r p-num' : 'p-r p-num p-subtle'}>
                        {formatAmount(value)}
                      </td>
                    ))}
                    <td className="p-r">
                      <IconButton size="sm" icon={LuTrash2} label="Șterge" disabled={busy} onClick={() => void remove(row.ledgerEntryId)} />
                    </td>
                  </tr>
                ))}
                <tr className="p-table__total">
                  <td colSpan={2}>Total interval</td>
                  {totals.map((value, index) => (
                    <td key={index} className="p-r p-num">
                      {formatAmount(value)}
                    </td>
                  ))}
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title={`Nicio înregistrare în ${year}`} />
        )
      ) : kind === 'ref' && ref.data ? (
        <div className="p-table-wrap">
          <table className="p-table">
            <thead>
              <tr>
                <th style={{ width: 44 }} aria-label="Detalii" />
                <th>Element de calcul</th>
                <th className="p-r">Valoare</th>
              </tr>
            </thead>
            <tbody>
              {ref.data.rows.map((row) => (
                <RefRowLine key={row.calculationElement} row={row} />
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </Card>
  )
}

function RefRowLine({ row }: { row: RefRow }) {
  const [open, setOpen] = useState(false)
  const contributions = row.contributions ?? []
  const expandable = contributions.length > 0
  return (
    <Fragment>
      <tr onClick={expandable ? () => setOpen((value) => !value) : undefined} style={expandable ? { cursor: 'pointer' } : undefined}>
        <td>
          {expandable && (
            <IconButton
              size="sm"
              icon={open ? LuChevronDown : LuChevronRight}
              label={open ? 'Ascunde operațiunile' : 'Arată operațiunile'}
              onClick={(event) => {
                event.stopPropagation()
                setOpen((value) => !value)
              }}
            />
          )}
        </td>
        <td>{row.calculationElement}</td>
        <td className="p-r p-num p-strong">{formatAmount(row.value)}</td>
      </tr>
      {open &&
        contributions.map((item, index) => (
          <tr key={`${item.ledgerEntryId ?? item.assetId}-${index}`} className="p-table__sub">
            <td />
            <td>
              <span className="p-muted p-num" style={{ marginRight: 10 }}>
                {formatDate(item.date)}
              </span>
              {item.label}
            </td>
            <td className="p-r p-num p-muted">{formatAmount(item.value)}</td>
          </tr>
        ))}
    </Fragment>
  )
}
