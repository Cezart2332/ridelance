import { Suspense } from 'react'
import { LuBadgeCheck, LuBug, LuCloudCog, LuFileText, LuListChecks, LuScale, LuWallet } from 'react-icons/lu'
import { useSearchParams } from 'react-router-dom'

import { PanelLayout, type PanelNavItem } from '../../../components/panel/PanelLayout'
import { PanelThemeProvider } from '../../../components/panel/PanelThemeProvider'
import { Segmented } from '../../../components/dashboard/pfa-ui'
import type { AccountingRole } from '../api/types'
import AccountingArea, { type AccountingView } from '../ui/AccountingArea'
import type { AccountingTabs } from '../ui/navigation'
import AccountingDebugPage from './AccountingDebugPage'

/** Numele tab-urilor ca în dashboard-ul fiecărui rol, ca navigarea să fie cea reală. */
const TABS: Record<AccountingRole, Required<AccountingTabs>> = {
  Admin: { today: 'contab_azi', pfa: 'contab_pfa', declarations: 'contab_declaratii', vat: 'contab_cod_tva', anaf: 'contab_anaf', rules: 'contab_reguli' },
  Contabil: { today: 'azi', pfa: 'clienti', declarations: 'declaratii', vat: 'cod-tva', anaf: 'anaf', rules: 'reguli' },
}

const VIEWS: [keyof AccountingTabs, AccountingView, string, PanelNavItem['icon']][] = [
  ['today', 'today', 'Rezumat', <LuListChecks key="today" />],
  ['pfa', 'clients', 'Clienți PFA', <LuWallet key="pfa" />],
  ['declarations', 'declarations', 'Declarații', <LuFileText key="declarations" />],
  ['vat', 'vat', 'Cod TVA', <LuBadgeCheck key="vat" />],
  ['anaf', 'anaf', 'ANAF', <LuCloudCog key="anaf" />],
  ['rules', 'rules', 'Reguli fiscale', <LuScale key="rules" />],
]

/**
 * Doar în dev: modulul de contabilitate montat fără autentificare și fără backend, pe mock, în
 * cadrul real al panoului, cu comutator de rol. Aceleași componente ca în `/admin` și `/contabil`.
 */
export default function AccountingDevShell() {
  const [params, setParams] = useSearchParams()
  const role: AccountingRole = params.get('rol') === 'Contabil' ? 'Contabil' : 'Admin'
  const tabs = TABS[role]
  const tab = params.get('tab')
  const entry = VIEWS.find(([key]) => tabs[key] === tab)
  // `vedere=dosar`: lista și dosarul vechi, păstrate pentru legăturile existente.
  const view: AccountingView | null = entry ? (entry[1] === 'clients' && params.get('vedere') === 'dosar' ? 'pfa' : entry[1]) : null

  const open = (nextTab: string | null, nextRole: AccountingRole = role) => {
    const next = new URLSearchParams()
    next.set('rol', nextRole)
    if (nextTab) next.set('tab', nextTab)
    setParams(next)
  }

  const navItems: PanelNavItem[] = [
    ...VIEWS.filter(([key]) => role === 'Admin' || key !== 'anaf').map(([key, , label, icon]) => ({ id: tabs[key], label, group: 'Contabilitate', icon })),
    { id: 'fixtures', label: 'Fixtures', group: 'Dev', icon: <LuBug /> },
  ]

  return (
    <PanelThemeProvider>
      <PanelLayout
        workspace={`Dev · ${role}`}
        navItems={navItems}
        activeId={view ? (tab ?? '') : 'fixtures'}
        onNavClick={(id) => open(id === 'fixtures' ? null : id)}
        onLogout={() => open(null)}
        userName={role}
        userRole="mock"
        actions={
          <Segmented
            label="Rol"
            value={role}
            onChange={(value) => open(entry ? TABS[value][entry[0]] : null, value)}
            options={[
              { value: 'Admin' as AccountingRole, label: 'Admin' },
              { value: 'Contabil' as AccountingRole, label: 'Contabil' },
            ]}
          />
        }
      >
        {view ? (
          <Suspense fallback={null}>
            <AccountingArea key={role} role={role} tabs={tabs} view={view} />
          </Suspense>
        ) : (
          <AccountingDebugPage />
        )}
      </PanelLayout>
    </PanelThemeProvider>
  )
}
