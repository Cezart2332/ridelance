import { useDeferredValue, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { LuArrowUp, LuFileUp } from 'react-icons/lu'

import { Button, Segmented } from '../../../../components/dashboard/pfa-ui'
import { usePaged } from '../../../../components/panel/panelUtils'
import {
  Badge,
  DataPanel,
  FilterTabs,
  PageHeading,
  PersonCell,
  RowActions,
  SearchField,
  StatCard,
  StatGrid,
  TablePager,
  type FilterTab,
} from '../../../../components/panel/ui'
import { currentTaxYear } from '../../../../services/fiscalProfile.service'
import { FiscalProfileForm } from '../../../fiscal-profile'
import { accountingApi } from '../../api/accountingApi'
import type { ClientWorkspaceRow, FiscalOverviewRow, FiscalThresholds } from '../../api/types'
import { formatLei } from '../../format'
import { EmptyText, ErrorBlock, LoadingBlock } from '../components'
import { useAccountingNav, type ClientSection } from '../navigation'
import { useApi } from '../useApi'
import { casThreshold, profileBadge, vatRisk } from './fiscal'
import { MonthSelect } from './parts'
import { UnassignedDocuments, UploadDocumentsDialog } from './PlatformInbox'
import { bankCell, currentCalendarPeriod, currentFiscalPeriod, DECLARATION_TYPES, declarationCell, documentsCell, type Cell } from './status'

type Filter = 'ALL' | 'MISSING' | 'REVIEW' | 'READY' | 'INACTIVE' | 'CAS' | 'VAT'
type Columns = 'fiscal' | 'luna'
type SortKey = 'name' | 'grossIncome' | 'netIncome'

const COLUMNS_KEY = 'rl-clients-columns'

/** Secțiunea din legăturile vechi (`?section=documents|chat`), din notificări. */
const LEGACY_SECTION: Record<string, ClientSection> = { documents: 'luna', chat: 'mesaje' }

function fold(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

function storedColumns(): Columns {
  try {
    return window.localStorage.getItem(COLUMNS_KEY) === 'luna' ? 'luna' : 'fiscal'
  } catch {
    return 'fiscal'
  }
}

function CellBadge({ cell }: { cell: Cell | null }) {
  if (!cell) return <Dash />
  return (
    <Badge toneName={cell.tone} title={cell.title}>
      {cell.label}
    </Badge>
  )
}

function Dash() {
  return <span className="ac-dash">—</span>
}

function Money({ value }: { value: number | null | undefined }) {
  return value === null || value === undefined ? <Dash /> : <span className="ac-money">{formatLei(value)}</span>
}

function FiscalCells({ row, thresholds }: { row: FiscalOverviewRow | undefined; thresholds: FiscalThresholds | null }) {
  const profile = profileBadge(row)
  const cas = row ? casThreshold(row, thresholds) : null
  const vat = row ? vatRisk(row, thresholds) : null
  return (
    <>
      <td>
        <Badge toneName={profile.tone}>{profile.label}</Badge>
      </td>
      <td className="p-r">
        <Money value={row?.grossIncome} />
      </td>
      <td className="p-r">
        <Money value={row?.netIncome} />
      </td>
      <td className="p-r">
        <div className="ac-endcol">
          <Money value={row?.cas} />
          {cas?.near && (
            <span className="ac-tiny" style={{ color: 'var(--rl-yellow-text)' }}>
              aproape de {cas.label}
            </span>
          )}
        </div>
      </td>
      <td className="p-r">
        <Money value={row?.cass} />
      </td>
      <td className="p-r">
        <Money value={row?.incomeTax} />
      </td>
      <td className="p-r">
        {vat ? (
          <div className="ac-endcol">
            <Money value={row?.grossIncome} />
            <span className="ac-tiny" style={{ color: vat.tone ? `var(--rl-${vat.tone}-text)` : 'var(--ink-3)' }}>
              {Math.round(vat.ratio * 100)}% din plafon
            </span>
          </div>
        ) : (
          <Dash />
        )}
      </td>
    </>
  )
}

function MonthCells({ row }: { row: ClientWorkspaceRow }) {
  return (
    <>
      <td>{row.stage === 'INACTIVE' ? <Badge>Inactiv</Badge> : <CellBadge cell={documentsCell(row)} />}</td>
      <td>
        <CellBadge cell={bankCell(row.bankStatus)} />
      </td>
      {DECLARATION_TYPES.map((type) => {
        const cell = row.declarations[type]
        const word = declarationCell(cell)
        return (
          <td key={type} className="ac-nowrap">
            {word ? (
              <div className="ac-stack" style={{ gap: 2 }}>
                {type !== 'D390' && cell?.amount !== null && cell?.amount !== undefined && <Money value={cell.amount} />}
                <span style={{ color: `var(--rl-${word.tone}-text)`, fontWeight: 600, fontSize: 12 }}>{word.label}</span>
              </div>
            ) : (
              <Dash />
            )}
          </td>
        )
      })}
      <td className="p-r">{row.unreadMessages > 0 ? <span className="ac-unread">{row.unreadMessages}</span> : <Dash />}</td>
    </>
  )
}

function SortHeader({ label, active, direction, onClick, right }: { label: string; active: boolean; direction: 'asc' | 'desc'; onClick: () => void; right?: boolean }) {
  return (
    <th className={right ? 'p-r' : undefined} aria-sort={active ? (direction === 'asc' ? 'ascending' : 'descending') : undefined}>
      <button type="button" className="ac-sortbtn" data-active={active} data-dir={active ? direction : 'asc'} onClick={onClick}>
        {label}
        <LuArrowUp aria-hidden />
      </button>
    </th>
  )
}

/** „Clienți PFA”: cifrele anului sus, apoi un rând pe client, cu luna de lucru sau coloanele fiscale. */
export function ClientsTableView() {
  const nav = useAccountingNav()
  const [params, setParams] = useSearchParams()
  const current = currentCalendarPeriod()
  const period = nav.period ?? current
  const year = Number(period.slice(0, 4))
  const clients = useApi(() => accountingApi.clients.list(period), [period])
  const fiscal = useApi(() => accountingApi.fiscal.overview(year), [year])
  const inbox = useApi(() => accountingApi.platformInbox.list(), [])
  const [uploading, setUploading] = useState(false)
  const [search, setSearch] = useState('')
  const query = fold(useDeferredValue(search.trim()))
  const [filter, setFilter] = useState<Filter>(nav.listTab === 'inactive' ? 'INACTIVE' : 'ALL')
  const [columns, setColumnsState] = useState<Columns>(storedColumns)
  const [sort, setSort] = useState<{ key: SortKey; direction: 'asc' | 'desc' }>({ key: 'name', direction: 'asc' })
  const changeSort = (key: SortKey) => setSort((previous) => ({ key, direction: previous.key === key && previous.direction === 'asc' ? 'desc' : 'asc' }))
  const setColumns = (next: Columns) => {
    setColumnsState(next)
    try {
      window.localStorage.setItem(COLUMNS_KEY, next)
    } catch {
      // Fără stocare: alegerea ține până la reîncărcare.
    }
  }

  // Legăturile din notificări (`?user={userId}&section=…`) deschid direct clientul.
  const linkedUser = params.get('user')
  useEffect(() => {
    if (!linkedUser || !clients.data) return
    const row = clients.data.find((item) => item.userId === linkedUser)
    if (row) {
      nav.openPfa(row.pfaId, LEGACY_SECTION[params.get('section') ?? ''] ?? 'luna')
    } else {
      const next = new URLSearchParams(params)
      next.delete('user')
      next.delete('section')
      setParams(next, { replace: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkedUser, clients.data])

  const thresholds = fiscal.data?.thresholds ?? null
  const fiscalOf = new Map((fiscal.data?.rows ?? []).map((row) => [row.pfaId, row]))
  // Clienții în onboarding nu au încă lună de lucru: nu apar în tabel.
  const rows = (clients.data ?? []).filter((row) => row.stage !== 'ONBOARDING')
  const active = rows.filter((row) => row.stage !== 'INACTIVE')
  const nearCas = (row: ClientWorkspaceRow) => {
    const figures = fiscalOf.get(row.pfaId)
    return Boolean(figures && casThreshold(figures, thresholds)?.near)
  }
  const vatAtRisk = (row: ClientWorkspaceRow) => {
    const figures = fiscalOf.get(row.pfaId)
    return Boolean(figures && vatRisk(figures, thresholds)?.tone)
  }
  const matches: Record<Filter, (row: ClientWorkspaceRow) => boolean> = {
    ALL: (row) => row.stage !== 'INACTIVE',
    MISSING: (row) => row.monthStatus === 'MISSING_DOCUMENTS',
    REVIEW: (row) => row.monthStatus === 'NEEDS_REVIEW',
    READY: (row) => row.monthStatus === 'READY',
    INACTIVE: (row) => row.stage === 'INACTIVE',
    CAS: (row) => row.stage !== 'INACTIVE' && nearCas(row),
    VAT: (row) => row.stage !== 'INACTIVE' && vatAtRisk(row),
  }
  const count = (value: Filter) => (clients.data ? rows.filter(matches[value]).length : undefined)
  const tabs: FilterTab<Filter>[] = [
    { value: 'ALL', label: 'Active', count: count('ALL') },
    { value: 'MISSING', label: 'Blocați', count: count('MISSING'), toneName: 'red' },
    { value: 'REVIEW', label: 'De verificat', count: count('REVIEW'), toneName: 'yellow' },
    { value: 'READY', label: 'Gata', count: count('READY'), toneName: 'green' },
    { value: 'INACTIVE', label: 'Inactive', count: count('INACTIVE') },
  ]
  const visible = rows
    .filter(matches[filter])
    .filter((row) => !query || fold(row.name).includes(query) || row.cui.includes(query) || fold(row.email).includes(query))
    .sort((a, b) => {
      if (sort.key === 'name') return a.name.localeCompare(b.name, 'ro') * (sort.direction === 'asc' ? 1 : -1)
      const first = fiscalOf.get(a.pfaId)?.[sort.key]
      const second = fiscalOf.get(b.pfaId)?.[sort.key]
      // Valorile absente rămân la final, în ambele sensuri.
      if (first == null || second == null) return first == null ? second == null ? 0 : 1 : -1
      return (first - second) * (sort.direction === 'asc' ? 1 : -1)
    })
  const { rows: page, pager } = usePaged(visible)
  const open = (row: ClientWorkspaceRow, section: ClientSection = 'luna') => nav.openPfa(row.pfaId, section, { luna: period })
  // Selectorul rapid al situației fiscale (pensionar, student, angajat), din meniul rândului.
  const [situationFor, setSituationFor] = useState<ClientWorkspaceRow | null>(null)
  const toggleFilter = (value: Filter) => setFilter((currentFilter) => (currentFilter === value ? 'ALL' : value))
  const reloadAll = () => {
    inbox.reload()
    clients.reload()
  }

  return (
    <div style={{ minWidth: 0 }}>
      <PageHeading
        title="Clienți PFA"
        status={thresholds && <Badge toneName="green">Parametri fiscali {year}</Badge>}
        actions={
          <>
            <MonthSelect value={period} current={current} onChange={(value) => nav.setParam('luna', value)} />
            <Button variant="ink" icon={LuFileUp} onClick={() => setUploading(true)}>
              Încarcă documente
            </Button>
          </>
        }
      />

      <StatGrid>
        <StatCard label="PFA active" value={clients.data ? active.length : '—'} active={filter === 'ALL'} onClick={() => setFilter('ALL')} />
        <StatCard label="Inactive" value={clients.data ? rows.length - active.length : '—'} active={filter === 'INACTIVE'} onClick={() => toggleFilter('INACTIVE')} />
        <StatCard
          label={`Aproape de prag CAS`}
          value={fiscal.data ? active.filter(nearCas).length : '—'}
          toneName={fiscal.data && active.some(nearCas) ? 'yellow' : undefined}
          active={filter === 'CAS'}
          onClick={() => toggleFilter('CAS')}
        />
        <StatCard
          label="Risc plafon TVA"
          value={fiscal.data ? active.filter(vatAtRisk).length : '—'}
          toneName={fiscal.data && active.some(vatAtRisk) ? 'red' : undefined}
          active={filter === 'VAT'}
          onClick={() => toggleFilter('VAT')}
        />
      </StatGrid>

      {uploading && <UploadDocumentsDialog open period={nav.period ?? currentFiscalPeriod()} current={current} onClose={() => setUploading(false)} onUploaded={reloadAll} />}

      <UnassignedDocuments items={inbox.data ?? []} clients={rows} onChanged={reloadAll} />

      {fiscal.error && (
        <div style={{ marginBottom: 16 }}>
          <ErrorBlock message={`Datele fiscale pentru ${year} nu au putut fi actualizate. ${fiscal.error}`} onRetry={fiscal.reload} />
        </div>
      )}

      <DataPanel
        toolbar={
          <>
            <div className="ac-clients-tools">
              <SearchField value={search} onChange={setSearch} placeholder="Caută după nume, CUI sau email" label="Caută client" />
              <FilterTabs items={tabs} value={filter} onChange={setFilter} />
            </div>
            <Segmented
              label="Coloane"
              value={columns}
              onChange={(value: Columns) => setColumns(value)}
              options={[
                { value: 'fiscal' as Columns, label: `Fiscal ${year}` },
                { value: 'luna' as Columns, label: 'Luna' },
              ]}
            />
          </>
        }
        footer={visible.length > 0 ? <TablePager pager={pager} label="clienți" /> : undefined}
      >
        {clients.error && (
          <div style={{ padding: 16 }}>
            <ErrorBlock message={clients.error} onRetry={clients.reload} />
          </div>
        )}
        {!clients.data && !clients.error && <LoadingBlock />}
        {clients.data && visible.length === 0 && (
          <div style={{ padding: '12px 20px' }}>
            <EmptyText>{query ? 'Niciun client nu corespunde căutării.' : 'Niciun client în această categorie.'}</EmptyText>
          </div>
        )}
        {page.length > 0 && (
          <div className={`p-table-wrap${clients.loading ? ' ac-dim' : ''}`}>
            <table className="p-table ac-clients" style={{ minWidth: columns === 'fiscal' ? 880 : 760 }}>
              <thead>
                <tr>
                  <SortHeader label="PFA" active={sort.key === 'name'} direction={sort.direction} onClick={() => changeSort('name')} />
                  {columns === 'fiscal' ? (
                    <>
                      <th>Profil fiscal</th>
                      <SortHeader label="Venit brut" right active={sort.key === 'grossIncome'} direction={sort.direction} onClick={() => changeSort('grossIncome')} />
                      <SortHeader label="Venit net" right active={sort.key === 'netIncome'} direction={sort.direction} onClick={() => changeSort('netIncome')} />
                      <th className="p-r">CAS</th>
                      <th className="p-r">CASS</th>
                      <th className="p-r">Impozit</th>
                      <th className="p-r">TVA art. 310</th>
                    </>
                  ) : (
                    <>
                      <th>Documente</th>
                      <th>Bancă</th>
                      {DECLARATION_TYPES.map((type) => (
                        <th key={type}>{type}</th>
                      ))}
                      <th className="p-r">Mesaje</th>
                    </>
                  )}
                  <th style={{ width: 48 }} aria-label="Acțiuni" />
                </tr>
              </thead>
              <tbody>
                {page.map((row) => (
                  <tr
                    key={row.pfaId}
                    className="ac-tr-link"
                    tabIndex={0}
                    role="link"
                    aria-label={`Deschide dosarul ${row.name}`}
                    onClick={() => open(row)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') open(row)
                    }}
                  >
                    <td>
                      <PersonCell name={row.name} meta={[row.cui, row.email].filter(Boolean).join(' · ')} />
                    </td>
                    {columns === 'fiscal' ? <FiscalCells row={fiscalOf.get(row.pfaId)} thresholds={thresholds} /> : <MonthCells row={row} />}
                    <td className="p-r" style={{ paddingRight: 8 }}>
                      <RowActions
                        label={`Acțiuni pentru ${row.name}`}
                        actions={[
                          { label: 'Deschide dosarul', onClick: () => open(row) },
                          { label: 'Cheltuieli', onClick: () => open(row, 'cheltuieli') },
                          { label: 'Registre', onClick: () => open(row, 'registre') },
                          { label: 'Mesaje', onClick: () => open(row, 'mesaje') },
                          { label: 'Situația fiscală', onClick: () => setSituationFor(row) },
                        ]}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DataPanel>

      <FiscalProfileForm
        open={situationFor !== null}
        mode={nav.role === 'Admin' ? 'admin' : 'accounting'}
        taxYear={currentTaxYear()}
        pfaId={situationFor?.pfaId}
        onClose={() => setSituationFor(null)}
        onSaved={() => fiscal.reload()}
      />
    </div>
  )
}
