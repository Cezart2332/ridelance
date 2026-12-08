import { Link as RouterLink, useNavigate } from 'react-router-dom'
import { LuBadgeCheck, LuBuilding2 } from 'react-icons/lu'

import { OwnerAvatar } from '../components/common/OwnerAvatar'
import AppLayout from '../components/dashboard/layout/AppLayout'
import { PendingBackendProvider } from '../components/dashboard/srl/PendingBackend'
import { DashboardThemeProvider } from '../components/dashboard/DashboardThemeProvider'
import { SrlRoutes } from '../components/dashboard/srl/SrlRoutes'
import { useCompanyProfile } from '../components/dashboard/srl/useCompanyProfile'
import { ROUTES } from '../constants/routes'
import { SRL_NAV_CONFIG, SRL_PATHS } from '../config/srlNavigation'
import { authService } from '../services/auth.service'

/**
 * Dashboard-ul SRL.
 *
 * Folosește **exact** layout-ul dashboard-ului PFA, diferind doar prin `SRL_NAV_CONFIG` — cerința
 * din spec §0.3.2 și DoD 2. Rutele stau în `SrlRoutes`, ca la PFA.
 */

/**
 * Blocul de firmă din subsolul sidebar-ului (spec §2.1): logo sau inițiale, denumire, badge de
 * verificare. E clicabil și duce în Profil, adică exact acolo unde se editează ce se vede aici.
 *
 * Fără profil salvat, blocul **nu dispare**: un cont nou ar fi văzut un gol în sidebar și niciun
 * indiciu că mai are ceva de completat. Arată în schimb invitația de a-l completa. Denumirea tot
 * nu se inventează din email — asta ajunge public pe anunțuri.
 */
function CompanyIdentityPlaceholder() {
  return (
    <RouterLink to={SRL_PATHS.profile} aria-label="Completează profilul firmei" className="p-firm p-firm--empty">
      <span className="p-firm__icon">
        <LuBuilding2 aria-hidden />
      </span>
      <span className="p-firm__text">
        <strong className="p-ellipsis">Completează profilul</strong>
        <small>Denumire, CUI, logo</small>
      </span>
    </RouterLink>
  )
}

function CompanyIdentity({ name, logoUrl, verified }: { name: string; logoUrl: string | null; verified: boolean }) {
  return (
    <RouterLink to={SRL_PATHS.profile} aria-label={`Profilul firmei ${name}`} className="p-firm">
      <OwnerAvatar name={name} logoUrl={logoUrl} size={34} />
      <span className="p-firm__text">
        <strong className="p-ellipsis">{name}</strong>
        {verified && (
          <small className="p-firm__verified">
            <LuBadgeCheck aria-hidden />
            Flotă verificată
          </small>
        )}
      </span>
    </RouterLink>
  )
}

export function CarPosterDashboard() {
  const navigate = useNavigate()
  const { data: company } = useCompanyProfile()

  const handleLogout = async () => {
    await authService.logout()
    navigate(ROUTES.login, { replace: true })
  }

  return (
    <DashboardThemeProvider>
      <PendingBackendProvider>
        <AppLayout
          nav={SRL_NAV_CONFIG}
          onLogout={handleLogout}
          sidebarFooter={
            company ? (
              <CompanyIdentity
                name={company.legalName}
                logoUrl={company.logoUrl}
                verified={company.isVerified}
              />
            ) : (
              <CompanyIdentityPlaceholder />
            )
          }
        >
          <SrlRoutes />
        </AppLayout>
      </PendingBackendProvider>
    </DashboardThemeProvider>
  )
}
