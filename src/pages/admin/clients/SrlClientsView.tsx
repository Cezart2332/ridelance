import { Fragment, useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LuBuilding2, LuChevronDown, LuEllipsis, LuLogIn } from 'react-icons/lu'

import { Card, Empty, IconButton, MenuItem, Note, Popover, Search, Skeleton, Status, Tabs, useMenu, type Tone } from '../../../components/dashboard/pfa-ui'
import { adminAccountsService, type AdminSrlAccount } from '../../../services/adminAccounts.service'
import { authService } from '../../../services/auth.service'
import { CloseAccountDialog } from './CloseAccountDialog'
import { formatDay, initials, relativeTime } from './clientModel'

type Filter = 'active' | 'inactive' | 'onboarding' | 'deleted'

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'onboarding', label: 'Onboarding' },
  { value: 'deleted', label: 'Închise' },
]

const STATUS: Record<Filter, { label: string; tone: Tone }> = {
  active: { label: 'Activ', tone: 'pos' },
  inactive: { label: 'Inactiv', tone: 'neutral' },
  onboarding: { label: 'Onboarding', tone: 'accent' },
  deleted: { label: 'Închis', tone: 'neg' },
}

function filterOf(account: AdminSrlAccount): Filter {
  if (account.deletedAtUtc) return 'deleted'
  if (!account.enrolled) return 'onboarding'
  return account.subscriptionActive ? 'active' : 'inactive'
}

function Actions({ account, onClose }: { account: AdminSrlAccount; onClose: () => void }) {
  const menu = useMenu()
  return (
    <>
      <IconButton icon={LuEllipsis} size="sm" label={`Acțiuni pentru ${account.companyName}`} onClick={menu.toggle} aria-expanded={menu.open} />
      <Popover anchor={menu.anchor} onClose={menu.close} width={220} label={`Acțiuni pentru ${account.companyName}`}>
        {account.companySlug && (
          <MenuItem
            onClick={() => {
              menu.close()
              window.open(`/${account.companySlug}`, '_blank', 'noopener')
            }}
          >
            Pagina publică
          </MenuItem>
        )}
        <MenuItem
          danger={!account.deletedAtUtc}
          onClick={() => {
            menu.close()
            onClose()
          }}
        >
          {account.deletedAtUtc ? 'Redeschide contul' : 'Închide contul'}
        </MenuItem>
      </Popover>
    </>
  )
}

/** Firmele (SRL) din „Clienți”: același tabel ca la PFA, cu detaliile firmei la desfacere. */
export function SrlClientsView({ onNotify }: { onNotify: (message: string, tone?: 'success' | 'error') => void }) {
  const [accounts, setAccounts] = useState<AdminSrlAccount[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('active')
  const [search, setSearch] = useState('')
  const [expanded, setExpanded] = useState<string | null>(null)
  const [closing, setClosing] = useState<{ userId: string; name: string; action: 'close' | 'reopen' } | null>(null)
  const [token, setToken] = useState(0)
  const reload = useCallback(() => setToken((value) => value + 1), [])

  useEffect(() => {
    let cancelled = false
    adminAccountsService
      .getSrlAccounts()
      .then((data) => {
        if (cancelled) return
        setAccounts(data)
        setError(null)
      })
      .catch(() => !cancelled && setError('Nu am putut încărca firmele.'))
    return () => {
      cancelled = true
    }
  }, [token])

  const counts = useMemo(() => {
    const result: Record<Filter, number> = { active: 0, inactive: 0, onboarding: 0, deleted: 0 }
    for (const account of accounts ?? []) result[filterOf(account)] += 1
    return result
  }, [accounts])

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return (accounts ?? []).filter(
      (account) =>
        filterOf(account) === filter &&
        (!needle || [account.companyName, account.cui, account.email, account.contactName, account.phone].filter(Boolean).some((value) => value!.toLowerCase().includes(needle))),
    )
  }, [accounts, filter, search])

  const navigate = useNavigate()
  const impersonate = async (account: AdminSrlAccount) => {
    try {
      await authService.impersonate(account.userId, account.companyName)
      navigate('/app', { replace: true })
    } catch {
      onNotify('Nu am putut intra în contul firmei.', 'error')
    }
  }

  return (
    <>
      <Tabs label="Filtru firme" value={filter} onChange={setFilter} items={FILTERS.map((item) => ({ ...item, count: counts[item.value] }))} />
      <div className="p-filters">
        <Search value={search} onChange={setSearch} placeholder="Caută după firmă, CUI sau email" />
      </div>
      {error && <Note tone="neg">{error}</Note>}
      <Card bare>
        {!accounts && !error ? (
          <div className="p-stack p-stack--sm" style={{ padding: 16 }}>
            {Array.from({ length: 5 }, (_, index) => (
              <Skeleton key={index} h={40} />
            ))}
          </div>
        ) : visible.length === 0 ? (
          <Empty icon={LuBuilding2} title={search ? 'Nicio firmă găsită' : 'Nicio firmă aici'} />
        ) : (
          <div className="p-table-wrap">
            <table className="p-table">
              <thead>
                <tr>
                  <th>Firmă</th>
                  <th>Stare</th>
                  <th className="a-hide-md">Plan</th>
                  <th className="a-hide-md p-r">Mașini</th>
                  <th className="a-hide-lg">Activitate</th>
                  <th aria-label="Acțiuni" />
                </tr>
              </thead>
              <tbody>
                {visible.map((account) => {
                  const status = STATUS[filterOf(account)]
                  const open = expanded === account.userId
                  return (
                    <Fragment key={account.userId}>
                      <tr className="a-row" onClick={() => setExpanded(open ? null : account.userId)}>
                        <td>
                          <div className="a-person">
                            <span className="a-person__avatar a-person__avatar--square" aria-hidden>
                              {initials(account.companyName)}
                            </span>
                            <div style={{ minWidth: 0 }}>
                              <div className="a-person__name p-ellipsis">{account.companyName}</div>
                              <div className="a-person__meta p-ellipsis">{account.cui ? `CUI ${account.cui}` : account.email}</div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <Status tone={status.tone}>{status.label}</Status>
                        </td>
                        <td className="a-hide-md p-nowrap">{account.plan}</td>
                        <td className="a-hide-md p-r p-num">
                          {account.carsPublished}/{account.carsTotal}
                        </td>
                        <td className="a-hide-lg p-subtle p-nowrap">{relativeTime(account.lastActivityAtUtc)}</td>
                        <td className="p-r" onClick={(event) => event.stopPropagation()}>
                          <div className="p-row" style={{ gap: 2, justifyContent: 'flex-end' }}>
                            {!account.deletedAtUtc && <IconButton icon={LuLogIn} size="sm" label={`Intră în contul ${account.companyName}`} onClick={() => void impersonate(account)} />}
                            <Actions account={account} onClose={() => setClosing({ userId: account.userId, name: account.companyName, action: account.deletedAtUtc ? 'reopen' : 'close' })} />
                            <IconButton icon={LuChevronDown} size="sm" label={open ? 'Ascunde detaliile' : 'Detalii'} aria-expanded={open} onClick={() => setExpanded(open ? null : account.userId)} style={{ transform: open ? 'rotate(180deg)' : undefined }} />
                          </div>
                        </td>
                      </tr>
                      {open && (
                        <tr className="a-row-detail">
                          <td colSpan={6}>
                            <dl className="a-facts">
                              {[
                                ['Contact', account.contactName],
                                ['Email', account.email],
                                ['Telefon', account.phone ?? '—'],
                                ['Abonament', `${account.subscriptionStatus}${account.billingCycle ? ` · ${account.billingCycle}` : ''}`],
                                ['Următoarea plată', formatDay(account.nextBillingDateUtc)],
                                ['Anunțuri incluse', `${account.carsPublished} din ${account.includedListings}`],
                                ['Anunțuri extra', String(account.paidExtraListings)],
                                ['Onboarding', account.enrolled ? 'Terminat' : `Pasul ${account.onboardingStep + 1}`],
                                ['Cont creat', formatDay(account.createdAtUtc)],
                                ...(account.deletedAtUtc ? [['Închis', formatDay(account.deletedAtUtc)], ['Motiv', account.deletionReason ?? '—']] : []),
                              ].map(([label, value]) => (
                                <div key={label}>
                                  <dt>{label}</dt>
                                  <dd>{value}</dd>
                                </div>
                              ))}
                            </dl>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <CloseAccountDialog
        target={closing}
        onClose={() => setClosing(null)}
        onDone={(message) => {
          setClosing(null)
          onNotify(message, 'success')
          reload()
        }}
      />
    </>
  )
}
