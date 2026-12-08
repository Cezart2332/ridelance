import { useDeferredValue, useState } from 'react'

import { Search, Tabs } from '../../../../components/dashboard/pfa-ui'
import { accountingApi } from '../../api/accountingApi'
import { formatPeriod } from '../../format'
import { CASH_REGISTER_STATUS, PFA_MONTH_STATUS, PLATFORM_LABEL } from '../../statusLabels'
import { AccountingBadge, EmptyText, ErrorBlock, LoadingBlock } from '../components'
import { useAccountingNav } from '../navigation'
import { useApi } from '../useApi'

/** F1: lista PFA-urilor, cu tab-uri Active / Inactive și căutare după nume sau CUI. */
export function PfaListView() {
  const nav = useAccountingNav()
  const [search, setSearch] = useState('')
  const query = useDeferredValue(search.trim())
  const list = useApi(() => accountingApi.pfas.list({ status: nav.listTab, search: query || undefined }), [nav.listTab, query])
  const all = useApi(() => accountingApi.pfas.list(), [])
  const count = (status: 'ACTIVE' | 'INACTIVE') => all.data?.filter((pfa) => pfa.engagementStatus === status).length
  const period = list.data?.[0]?.currentPeriod ?? all.data?.[0]?.currentPeriod

  return (
    <div className="ac-stack ac-stack--lg">
      <h1 className="ac-pagetitle">PFA</h1>

      <section className="ac-surface">
        <div className="ac-toolbar ac-toolbar--split">
          <Tabs
            label="Liste PFA"
            value={nav.listTab}
            onChange={(value) => nav.openPfaList(value)}
            items={[
              { value: 'active', label: 'Active', count: count('ACTIVE') },
              { value: 'inactive', label: 'Inactive', count: count('INACTIVE') },
            ]}
          />
          <Search value={search} onChange={setSearch} placeholder="Caută după nume sau CUI" style={{ minWidth: 280 }} />
        </div>

        {list.error && <ErrorBlock message={list.error} onRetry={list.reload} />}
        {!list.data && !list.error && <LoadingBlock />}
        {list.data && list.data.length === 0 && <EmptyText>{query ? 'Niciun PFA nu corespunde căutării.' : 'Niciun PFA în această listă.'}</EmptyText>}
        {list.data && list.data.length > 0 && (
          <div className={`ac-tablewrap ac-tablewrap--flat${list.loading ? ' ac-dim' : ''}`}>
            <table className="p-table">
              <thead>
                <tr>
                  <th>PFA</th>
                  <th>Cod art. 317</th>
                  <th>Platforme</th>
                  <th>{period ? `Status ${formatPeriod(period)}` : 'Status lună curentă'}</th>
                  <th>Cash</th>
                </tr>
              </thead>
              <tbody>
                {list.data.map((pfa) => (
                  <tr
                    key={pfa.id}
                    className="ac-tr-link"
                    tabIndex={0}
                    role="link"
                    aria-label={`Deschide dosarul ${pfa.name}`}
                    onClick={() => nav.openPfa(pfa.id)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') nav.openPfa(pfa.id)
                    }}
                  >
                    <td>
                      <span className="ac-name">{pfa.name}</span>
                      <span className="ac-caption">CUI {pfa.cui}</span>
                    </td>
                    <td>{pfa.art317 ? 'Da' : 'Nu'}</td>
                    <td>{pfa.platforms.map((platform) => PLATFORM_LABEL[platform]).join(', ')}</td>
                    <td>{pfa.engagementStatus === 'INACTIVE' ? <span className="ac-muted">Inactiv</span> : <AccountingBadge descriptor={PFA_MONTH_STATUS[pfa.currentMonthStatus]} />}</td>
                    <td>
                      <AccountingBadge descriptor={CASH_REGISTER_STATUS[pfa.cashStatus]} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
