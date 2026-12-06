import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { LuEllipsis, LuLogIn, LuRefreshCw, LuUsers } from 'react-icons/lu'

import {
  Badge,
  Button,
  Card,
  Empty,
  IconButton,
  MenuItem,
  Note,
  Page,
  PageHeader,
  Popover,
  Search,
  Segmented,
  Select,
  Skeleton,
  Status,
  Tabs,
  useMenu,
} from '../../../components/dashboard/pfa-ui'
import { currentTaxYear, type FiscalProfileStatus } from '../../../services/fiscalProfile.service'
import { FiscalProfileForm } from '../../../shared/fiscal-profile'
import { situationLabel } from '../../../shared/fiscal-profile/schema'
import { SrlClientsView } from './SrlClientsView'
import {
  FISCAL_PROFILE,
  STAGE,
  clientName,
  initials,
  matchesFilter,
  matchesSearch,
  planLabel,
  relativeTime,
  stageOf,
  subscriptionLabel,
  type ClientFilter,
  type ClientSummary,
} from './clientModel'
import { CloseAccountDialog } from './CloseAccountDialog'
import { useClients } from './clientsStore'

const FILTERS: { value: ClientFilter; label: string; warn?: boolean }[] = [
  { value: 'todo', label: 'De verificat', warn: true },
  { value: 'onboarding', label: 'Onboarding' },
  { value: 'active', label: 'Activi' },
  { value: 'inactive', label: 'Inactivi' },
  { value: 'suspended', label: 'Suspendați' },
  { value: 'closed', label: 'Închiși' },
  { value: 'all', label: 'Toți' },
]

const PAGE = 50

type FiscalFilter = 'all' | FiscalProfileStatus

function RowMenu({ client, onOpen, onImpersonate, onSituation, onAccount }: { client: ClientSummary; onOpen: () => void; onImpersonate: () => void; onSituation: () => void; onAccount: () => void }) {
  const menu = useMenu()
  const name = clientName(client)
  const run = (action: () => void) => () => {
    menu.close()
    action()
  }
  return (
    <>
      <IconButton
        icon={LuEllipsis}
        size="sm"
        label={`Acțiuni pentru ${name}`}
        aria-expanded={menu.open}
        onClick={(event) => {
          event.stopPropagation()
          menu.toggle(event)
        }}
      />
      <Popover anchor={menu.anchor} onClose={menu.close} width={220} label={`Acțiuni pentru ${name}`}>
        <MenuItem onClick={run(onOpen)}>Deschide fișa</MenuItem>
        {!client.deletedAtUtc && <MenuItem onClick={run(onImpersonate)}>Intră în cont</MenuItem>}
        {!client.deletedAtUtc && client.hasRegistration && <MenuItem onClick={run(onSituation)}>Situația fiscală</MenuItem>}
        <div className="p-menu-sep" />
        <MenuItem danger={!client.deletedAtUtc} onClick={run(onAccount)}>
          {client.deletedAtUtc ? 'Redeschide contul' : 'Închide contul'}
        </MenuItem>
      </Popover>
    </>
  )
}

/**
 * „Clienți”: un singur tabel pentru toți clienții, din prima zi de onboarding până la închiderea
 * contului. Înlocuiește „Onboarding”, „PFA înrolate” și „Fișe contabile”, trei liste cu aceiași
 * oameni. Un clic pe rând deschide fișa clientului, unde e totul.
 */
export function ClientsPage({ onOpen, onImpersonate, onNotify }: { onOpen: (client: ClientSummary) => void; onImpersonate: (client: ClientSummary) => void; onNotify: (message: string, tone?: 'success' | 'error') => void }) {
  const { clients, loaded, error, reload } = useClients()
  const [params, setParams] = useSearchParams()
  const kind = params.get('tip') === 'srl' || params.get('tab') === 'srl_inrolate' ? 'srl' : 'pfa'
  const awaiting = clients.filter((client) => matchesFilter(client, 'todo')).length
  const defaultFilter: ClientFilter = params.get('tab') === 'pfa_inrolate' ? 'active' : awaiting > 0 ? 'todo' : 'active'
  const filter = (FILTERS.find((item) => item.value === params.get('filtru'))?.value ?? defaultFilter) as ClientFilter
  const [search, setSearch] = useState('')
  const [fiscal, setFiscal] = useState<FiscalFilter>('all')
  const [shown, setShown] = useState(PAGE)
  const [refreshing, setRefreshing] = useState(false)
  const [situationFor, setSituationFor] = useState<ClientSummary | null>(null)
  const [accountFor, setAccountFor] = useState<ClientSummary | null>(null)

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params)
    next.set('tab', 'clienti')
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  const searched = useMemo(() => clients.filter((client) => matchesSearch(client, search)), [clients, search])
  const counts = useMemo(() => Object.fromEntries(FILTERS.map((item) => [item.value, searched.filter((client) => matchesFilter(client, item.value)).length])) as Record<ClientFilter, number>, [searched])
  const rows = searched.filter((client) => matchesFilter(client, filter)).filter((client) => fiscal === 'all' || client.fiscalProfileStatus === fiscal)

  const refresh = async () => {
    setRefreshing(true)
    await reload()
    setRefreshing(false)
  }

  return (
    <Page>
      <PageHeader
        title="Clienți"
        actions={
          <>
            <Segmented
              label="Tip client"
              value={kind}
              onChange={(value) => setParam('tip', value === 'srl' ? 'srl' : null)}
              options={[
                { value: 'pfa', label: 'PFA' },
                { value: 'srl', label: 'SRL' },
              ]}
            />
            {kind === 'pfa' && <IconButton icon={LuRefreshCw} label="Reîmprospătează" outline onClick={() => void refresh()} disabled={refreshing} className={refreshing ? 'p-spinning' : undefined} />}
          </>
        }
      />

      {kind === 'srl' ? (
        <SrlClientsView onNotify={onNotify} />
      ) : (
        <>
          <Tabs
            label="Filtru clienți"
            value={filter}
            onChange={(value) => {
              setShown(PAGE)
              setParam('filtru', value)
            }}
            items={FILTERS.map((item) => ({ value: item.value, label: item.label, count: counts[item.value], warn: item.warn }))}
          />

          <div className="p-filters">
            <Search value={search} onChange={setSearch} placeholder="Caută client" />
            <Select aria-label="Profil fiscal" value={fiscal} onValueChange={(value) => setFiscal(value as FiscalFilter)} options={[
              { value: 'all', label: 'Profil fiscal: toate' },
              { value: 'NOT_STARTED', label: 'Profil necompletat' },
              { value: 'DRAFT', label: 'Profil ciornă' },
              { value: 'COMPLETED', label: 'Profil completat' },
            ]} />
          </div>

          {error && (
            <Note tone="neg" actions={<Button size="sm" onClick={() => void refresh()}>Reîncearcă</Button>}>
              {error}
            </Note>
          )}

          <Card bare className="a-clients">
            {!loaded ? (
              <div className="p-stack p-stack--sm" style={{ padding: 16 }}>
                {Array.from({ length: 6 }, (_, index) => (
                  <Skeleton key={index} h={40} />
                ))}
              </div>
            ) : rows.length === 0 ? (
              <Empty icon={LuUsers} title={search ? 'Niciun client nu corespunde căutării' : filter === 'todo' ? 'Nimic de verificat' : 'Niciun client aici'} />
            ) : (
              <div className="p-table-wrap">
                <table className="p-table a-clients__table">
                  <thead>
                    <tr>
                      <th>Client</th>
                      <th>Stare</th>
                      <th className="a-hide-md">Profil fiscal</th>
                      <th className="a-hide-md">Plan</th>
                      <th className="a-hide-md">Abonament</th>
                      <th className="a-hide-lg">Activitate</th>
                      <th aria-label="Acțiuni" />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.slice(0, shown).map((client) => {
                      const stage = STAGE[stageOf(client)]
                      const subscription = subscriptionLabel(client.subscriptionStatus)
                      const profile = FISCAL_PROFILE[client.fiscalProfileStatus] ?? FISCAL_PROFILE.NOT_STARTED
                      const name = clientName(client)
                      return (
                        <tr
                          key={client.id}
                          className="a-row"
                          tabIndex={0}
                          role="link"
                          aria-label={`Deschide fișa ${name}`}
                          onClick={() => onOpen(client)}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') onOpen(client)
                          }}
                        >
                          <td>
                            <div className="a-person">
                              <span className="a-person__avatar" aria-hidden>
                                {initials(name) || '?'}
                              </span>
                              <div style={{ minWidth: 0 }}>
                                <div className="a-person__name p-ellipsis">{name}</div>
                                <div className="a-person__meta p-ellipsis">{client.cui ? `CUI ${client.cui}` : client.userEmail}</div>
                              </div>
                            </div>
                          </td>
                          <td>
                            <div className="p-row" style={{ gap: 6, flexWrap: 'wrap' }}>
                              <Status tone={stage.tone}>{stage.label}</Status>
                              {client.awaitingAdminAction && !client.deletedAtUtc && <Badge tone="warn">De verificat</Badge>}
                            </div>
                          </td>
                          <td className="a-hide-md">
                            {!client.hasRegistration || client.deletedAtUtc ? (
                              <span className="p-subtle">—</span>
                            ) : client.fiscalProfileStatus === 'COMPLETED' ? (
                              <span className="p-small">{situationLabel(client.fiscalSituation ?? null)}</span>
                            ) : (
                              <Badge tone={profile.tone}>{profile.label}</Badge>
                            )}
                          </td>
                          <td className="a-hide-md p-nowrap">{planLabel(client.subscriptionPlan)}</td>
                          <td className="a-hide-md">
                            <Status tone={subscription.tone}>{subscription.label}</Status>
                          </td>
                          <td className="a-hide-lg p-subtle p-nowrap">{client.deletedAtUtc ? `închis ${relativeTime(client.deletedAtUtc)}` : relativeTime(client.lastActivityAtUtc)}</td>
                          <td className="p-r" onClick={(event) => event.stopPropagation()}>
                            <div className="p-row" style={{ gap: 2, justifyContent: 'flex-end' }}>
                              {!client.deletedAtUtc && <IconButton icon={LuLogIn} size="sm" label={`Intră în contul ${name}`} onClick={() => onImpersonate(client)} />}
                              <RowMenu client={client} onOpen={() => onOpen(client)} onImpersonate={() => onImpersonate(client)} onSituation={() => setSituationFor(client)} onAccount={() => setAccountFor(client)} />
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {rows.length > shown && (
              <div className="p-card__foot" style={{ justifyContent: 'center' }}>
                <Button variant="ghost" size="sm" onClick={() => setShown((value) => value + PAGE)}>
                  Arată încă {Math.min(PAGE, rows.length - shown)} din {rows.length - shown}
                </Button>
              </div>
            )}
          </Card>
        </>
      )}

      <FiscalProfileForm open={situationFor !== null} mode="admin" taxYear={currentTaxYear()} pfaId={situationFor?.id} onClose={() => setSituationFor(null)} onSaved={() => void reload()} />
      <CloseAccountDialog
        target={accountFor ? { userId: accountFor.userId, name: clientName(accountFor), action: accountFor.deletedAtUtc ? 'reopen' : 'close' } : null}
        onClose={() => setAccountFor(null)}
        onDone={(message) => {
          setAccountFor(null)
          onNotify(message, 'success')
          void reload()
        }}
      />
    </Page>
  )
}
