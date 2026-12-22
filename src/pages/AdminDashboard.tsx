import { lazy, Suspense, useCallback, useEffect, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { LuBellRing } from 'react-icons/lu'

import { IS_DARK_SKIN } from '../components/dashboard/dashboardSkin'
import { Button, Loading, Page, PageHeader, ToastProvider, useToast } from '../components/dashboard/pfa-ui'
import { NotificationsInbox } from '../components/notifications/NotificationsPanel'
import { PanelThemeProvider } from '../components/panel/PanelThemeProvider'
import { CarsAdminView } from '../components/dashboard/sections/admin/CarsAdminView'
import { CompanyPagesAdminView } from '../components/dashboard/sections/admin/CompanyPagesAdminView'
import { DiscountsAdminView } from '../components/dashboard/sections/admin/DiscountsAdminView'
import { EldriveAdminView } from '../components/dashboard/sections/admin/EldriveAdminView'
import { OfficeCalendarAdminView } from '../components/dashboard/sections/admin/OfficeCalendarAdminView'
import { ServicesAdminView } from '../components/dashboard/sections/admin/ServicesAdminView'
import { StaffTeamView } from '../components/dashboard/sections/admin/StaffTeamView'
import { InsuranceTab } from '../components/dashboard/sections/InsuranceTab'
import { ROUTES } from '../constants/routes'
import { authService } from '../services/auth.service'
import { notificationService } from '../services/notification.service'
import { userService, type UserProfile } from '../services/user.service'
import { displayName } from '../utils/displayName'
import { getErrorMessage } from '../utils/errorHandler'
import { reloadOnceOnChunkError } from '../utils/lazyWithRetry'
import { AdminShell } from './admin/AdminShell'
import { CLIENTS_TAB, viewOf, type AdminView } from './admin/adminNav'
import { ClientPage } from './admin/clients/ClientPage'
import { ClientsPage } from './admin/clients/ClientsPage'
import { clientHref, clientName, matchesFilter, type ClientSummary } from './admin/clients/clientModel'
import { ClientsContext, useClientsState } from './admin/clients/clientsStore'
import { AdminHome } from './admin/home/AdminHome'
import { DeveloperRewardsPage } from './admin/DeveloperRewardsPage'
import { InvoicesPage } from './admin/InvoicesPage'
import { MessagesPage } from './admin/MessagesPage'
import './admin/admin.css'

const AccountingHub = lazy(() => import('./admin/AccountingHub').catch(reloadOnceOnChunkError))

/** Ecranele încă pe MUI: stau în pagină cu spațierea kitului, sub același antet. */
function Legacy({ children }: { children: ReactNode }) {
  return (
    <Page>
      <div className="a-legacy">{children}</div>
    </Page>
  )
}

function NotificationsPage() {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const test = async () => {
    setBusy(true)
    try {
      const result = await notificationService.adminTestRecurringDocumentation()
      toast(`Test trimis: ${result.inAppCreated} în aplicație, ${result.pushSent} push către ${result.usersNotified} utilizatori.`, 'success')
      window.dispatchEvent(new Event('ridelance:notifications-changed'))
    } catch (err) {
      toast(getErrorMessage(err, 'Trimiterea notificărilor de test a eșuat.'), 'error')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Page>
      <PageHeader
        title="Notificări"
        actions={
          <Button icon={LuBellRing} loading={busy} onClick={() => void test()}>
            Trimite test
          </Button>
        }
      />
      <div className="a-legacy">
        <NotificationsInbox />
      </div>
    </Page>
  )
}

function AdminContent() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const toast = useToast()
  const clientsState = useClientsState(true)
  const [profile, setProfile] = useState<UserProfile | null>(null)

  const tab = params.get('tab')
  const menuOpen = tab === 'meniu'
  const view: AdminView = viewOf(tab)

  useEffect(() => {
    userService.getProfile().then(setProfile).catch(() => {})
  }, [])

  // Fișa unui client: din listă (`user`) sau din modulul de contabilitate (`pfa` = id-ul înrolării).
  const userParam = params.get('user')
  const pfaParam = params.get('pfa')
  const wantsClient = view === 'clients' && Boolean(userParam || pfaParam)
  const client = wantsClient
    ? (clientsState.clients.find((item) => (userParam ? item.userId === userParam : item.id === pfaParam)) ?? null)
    : null

  const openClient = useCallback((target: Pick<ClientSummary, 'userId'>) => navigate(clientHref(target)), [navigate])
  const openTab = useCallback((next: string, extra?: string) => navigate(`/admin?tab=${next}${extra ? `&${extra}` : ''}`), [navigate])

  const impersonate = async (target: ClientSummary) => {
    try {
      await authService.impersonate(target.userId, clientName(target))
      navigate('/app', { replace: true })
    } catch {
      toast('Nu am putut intra în contul clientului.', 'error')
    }
  }

  const logout = async () => {
    await authService.logout()
    navigate(ROUTES.login, { replace: true })
  }

  const notify = (message: string, tone: 'success' | 'error' = 'success') => toast(message, tone)

  const renderView = () => {
    switch (view) {
      case 'home':
        return <AdminHome onOpenClient={openClient} onOpenTab={openTab} />
      case 'clients':
        if (wantsClient) {
          if (client) return <ClientPage key={client.userId} client={client} onBack={() => navigate(`/admin?tab=${CLIENTS_TAB}`)} onImpersonate={(target) => void impersonate(target)} />
          if (!clientsState.loaded) return <Loading />
        }
        return <ClientsPage onOpen={openClient} onImpersonate={(target) => void impersonate(target)} onNotify={notify} />
      case 'messages':
        return <MessagesPage onOpenClient={openClient} />
      case 'accounting':
        return (
          <Suspense fallback={<Loading />}>
            <AccountingHub />
          </Suspense>
        )
      case 'masini':
        return <Legacy><CarsAdminView /></Legacy>
      case 'pagini_firme':
        return <Legacy><CompanyPagesAdminView /></Legacy>
      case 'servicii':
        return <Legacy><ServicesAdminView /></Legacy>
      case 'asigurari':
        return <Legacy><InsuranceTab /></Legacy>
      case 'eldrive':
        return <Legacy><EldriveAdminView /></Legacy>
      case 'facturare':
        return <InvoicesPage />
      case 'reduceri':
        return <Legacy><DiscountsAdminView /></Legacy>
      case 'developer_rewards':
        return <DeveloperRewardsPage />
      case 'calendar':
        return <Legacy><OfficeCalendarAdminView /></Legacy>
      case 'echipa':
        return <Legacy><StaffTeamView onNotify={(message, severity) => toast(message, severity === 'error' ? 'error' : 'success')} /></Legacy>
      case 'notificari':
        return <NotificationsPage />
    }
  }

  return (
    <ClientsContext.Provider value={clientsState}>
      <AdminShell
        view={view}
        trail={client ? clientName(client) : null}
        onBack={client ? () => navigate(`/admin?tab=${CLIENTS_TAB}`) : undefined}
        clientsBadge={clientsState.clients.filter((item) => matchesFilter(item, 'todo')).length}
        userName={profile ? displayName(profile) : '…'}
        onLogout={() => void logout()}
        menuOpen={menuOpen}
      >
        {renderView()}
      </AdminShell>
    </ClientsContext.Provider>
  )
}

/**
 * Panoul de administrare: un singur loc pentru clienți (onboarding, documente, contabilitate,
 * mesaje, abonament — toate în fișa clientului), plus ecranele comerciale și de echipă.
 */
export function AdminDashboard() {
  return (
    <PanelThemeProvider>
      <div className="p-root" data-theme={IS_DARK_SKIN ? 'dark' : 'light'} style={{ minHeight: '100dvh' }}>
        <ToastProvider>
          <AdminContent />
        </ToastProvider>
      </div>
    </PanelThemeProvider>
  )
}
