import { useNavigate } from 'react-router-dom'

import { DashboardThemeProvider } from '../components/dashboard/DashboardThemeProvider'
import { IS_DARK_SKIN } from '../components/dashboard/dashboardSkin'
import { installSampleApi } from '../components/dashboard/srl/data/sampleApi'
import { clearFleetCache } from '../components/dashboard/srl/data/useFleet'
import { PendingBackendProvider } from '../components/dashboard/srl/PendingBackend'
import { SrlShell } from '../components/dashboard/srl/shell/SrlShell'
import { SrlRoutes } from '../components/dashboard/srl/SrlRoutes'
import { useCompanyProfile } from '../components/dashboard/srl/useCompanyProfile'
import { ROUTES } from '../constants/routes'
import { authService } from '../services/auth.service'

// Înainte de prima cerere a paginilor. Nu face nimic cât timp datele exemplu sunt oprite.
installSampleApi()

/** Dashboardul SRL: cadrul (`SrlShell`), rutele (`SrlRoutes`) și tema comună cu dashboardul PFA. */
export function CarPosterDashboard() {
  const navigate = useNavigate()
  const { data: company } = useCompanyProfile()

  const handleLogout = async () => {
    await authService.logout()
    clearFleetCache()
    navigate(ROUTES.login, { replace: true })
  }

  return (
    <DashboardThemeProvider>
      <div className="p-root" data-theme={IS_DARK_SKIN ? 'dark' : 'light'} style={{ minHeight: '100dvh' }}>
        <PendingBackendProvider>
          <SrlShell company={company} onLogout={() => void handleLogout()}>
            <SrlRoutes />
          </SrlShell>
        </PendingBackendProvider>
      </div>
    </DashboardThemeProvider>
  )
}
