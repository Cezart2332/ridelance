import { useCallback, useMemo, type ReactNode } from 'react'

import { ToastProvider, useToast } from '../../../components/dashboard/pfa-ui'

import { PanelThemeProvider } from '../../../components/panel/PanelThemeProvider'
import type { AccountingRole } from '../api/types'
import { MonthDashboardView } from './month/MonthDashboardView'
import { AccountingConfigContext, useAccountingNav, type AccountingTabs } from './navigation'
import { NotifyContext, type NotifySeverity } from './notify'
import { PfaDossierView } from './pfa/PfaDossierView'
import { PfaListView } from './pfa/PfaListView'
import { TaxRulesView } from './rules/TaxRulesView'
import { ClientPageView } from './workspace/ClientPageView'
import { ClientsTableView } from './workspace/ClientsTableView'
import { AnafAdminView } from './workspace/AnafAdminView'
import { TodayView } from './workspace/TodayView'
import { VatRegistrationsView } from './workspace/VatRegistrationsView'

/**
 * `today` = „Rezumat”; `clients` = „Clienți PFA” (tabelul cu semafoare și fișa clientului),
 * la contabil și la admin; `vat` = „Cod TVA” (cererile D700). `pfa` = lista și dosarul vechi,
 * păstrate pentru legăturile existente.
 */
export type AccountingView = 'pfa' | 'clients' | 'today' | 'declarations' | 'rules' | 'vat' | 'anaf'

function AccountingContent({ view }: { view: AccountingView }) {
  const nav = useAccountingNav()
  if (view === 'declarations') return <MonthDashboardView />
  if (view === 'rules') return <TaxRulesView />
  if (view === 'today') return <TodayView />
  if (view === 'vat') return <VatRegistrationsView />
  if (view === 'anaf') return <AnafAdminView />
  if (view === 'clients') return nav.pfaId ? <ClientPageView key={nav.pfaId} pfaId={nav.pfaId} /> : <ClientsTableView />
  return nav.pfaId ? <PfaDossierView key={nav.pfaId} pfaId={nav.pfaId} /> : <PfaListView />
}

/**
 * Modulul de contabilitate PFA, același în dashboard-ul ADMIN și în cel al contabilului
 * (spec §0 pct. 6): rolul și numele tab-urilor vin ca props, restul e comun.
 *
 * Tema e cea a panoului (Admin/Contabil); pusă și aici, ca modulul să arate la fel și pe pagina de dev.
 */
/** Mesajele scurte de după o acțiune, ca toast-uri ale kitului. */
function NotifyBridge({ children }: { children: ReactNode }) {
  const toast = useToast()
  const notify = useCallback(
    (message: string, severity: NotifySeverity = 'success') => toast(message, severity === 'warning' ? 'info' : severity),
    [toast],
  )
  return <NotifyContext.Provider value={notify}>{children}</NotifyContext.Provider>
}

export default function AccountingArea({ role, view, tabs }: { role: AccountingRole; view: AccountingView; tabs: AccountingTabs }) {
  const config = useMemo(() => ({ role, tabs }), [role, tabs])

  return (
    <PanelThemeProvider>
      <AccountingConfigContext.Provider value={config}>
        <ToastProvider>
          <NotifyBridge>
            <div style={{ minWidth: 0 }}>
              <AccountingContent view={view} />
            </div>
          </NotifyBridge>
        </ToastProvider>
      </AccountingConfigContext.Provider>
    </PanelThemeProvider>
  )
}
