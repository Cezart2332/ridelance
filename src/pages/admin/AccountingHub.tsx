import { useSearchParams } from 'react-router-dom'

import { Page, Tabs } from '../../components/dashboard/pfa-ui'
import { TaxParametersPanel } from '../../components/dashboard/sections/admin/TaxParametersPanel'
import { MonthDashboardView } from '../../shared/accounting/ui/month/MonthDashboardView'
import { TaxRulesView } from '../../shared/accounting/ui/rules/TaxRulesView'
import { AnafAdminView } from '../../shared/accounting/ui/workspace/AnafAdminView'
import { TodayView } from '../../shared/accounting/ui/workspace/TodayView'
import { VatRegistrationsView } from '../../shared/accounting/ui/workspace/VatRegistrationsView'
import { ACCOUNTING_HUB_TABS, ACCOUNTING_TABS } from './adminNav'
import { AccountingProviders } from './clients/AccountingTab'

const LIMITS_TAB = 'contab_plafoane'

const TABS = [...ACCOUNTING_HUB_TABS.map(({ value, label }) => ({ value, label })), { value: LIMITS_TAB, label: 'Plafoane' }]

/**
 * „Contabilitate”: ce privește toți clienții deodată — rezumatul lunii, declarațiile, cererile de
 * cod TVA, ANAF, regulile și plafoanele fiscale. Fără titlu propriu: fiecare tab își are titlul lui.
 * Lucrul pe un singur client se face în fișa lui, din „Clienți”.
 */
export default function AccountingHub() {
  const [params, setParams] = useSearchParams()
  const raw = params.get('tab') ?? ''
  const tab = TABS.some((item) => item.value === raw) ? raw : ACCOUNTING_TABS.today

  const open = (value: string) => {
    const next = new URLSearchParams()
    next.set('tab', value)
    setParams(next)
  }

  return (
    <Page>
      <Tabs label="Contabilitate" value={tab} onChange={open} items={TABS} />
      <AccountingProviders>
        <div className="a-legacy">
          {tab === ACCOUNTING_TABS.today && <TodayView />}
          {tab === ACCOUNTING_TABS.declarations && <MonthDashboardView />}
          {tab === ACCOUNTING_TABS.vat && <VatRegistrationsView />}
          {tab === ACCOUNTING_TABS.anaf && <AnafAdminView />}
          {tab === ACCOUNTING_TABS.rules && <TaxRulesView />}
          {tab === LIMITS_TAB && <TaxParametersPanel />}
        </div>
      </AccountingProviders>
    </Page>
  )
}
