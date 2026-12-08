import { Fragment } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { LuArrowLeft, LuChevronRight, LuMoon, LuSun } from 'react-icons/lu'

import { IS_DARK_SKIN, IS_PANEL_SKIN, setDashboardThemeMode } from '../dashboardSkin'
import { IconButton, useIsDesktop } from '../pfa-ui'
import { NotificationsBell } from '../../notifications/NotificationsBell'
import { QuickActionsButton } from './QuickActionsButton'
import type { DashboardNavConfig } from '../../../config/dashboardNav'
import lightLogo from '../../../assets/logo.svg'
import darkLogo from '../../../assets/logo-on-dark.svg'

const logo = IS_DARK_SKIN ? darkLogo : lightLogo

interface AppHeaderProps {
  /** Meniul curent — antetul are nevoie doar de destinațiile din bara de jos. */
  nav: DashboardNavConfig
  title: string
  /** Unde ești în meniu: categoria, apoi pagina. Pe telefon rămâne doar titlul. */
  crumbs?: string[]
  showNotifications?: boolean
  onOpenRecurringDocumentation?: () => void
  /** Pagina de meniu de pe mobil: ținta lui „Înapoi” când subpagina a fost deschisă direct. */
  menuPath?: string
}

export default function AppHeader({ nav, title, crumbs, showNotifications, menuPath }: AppHeaderProps) {
  const isMdUp = useIsDesktop()
  const { pathname } = useLocation()
  const navigate = useNavigate()

  // Subpagină pe mobil = nici o destinație din bara de jos, nici meniul: are „Înapoi” în loc de logo.
  const isSubPageOnMobile = !isMdUp && pathname !== menuPath && !nav.mobileTabs.some((tab) => tab.path === pathname)

  const goBack = () => {
    // `idx` e poziția în istoricul aplicației. La 0 pagina a fost deschisă direct și merge la meniu.
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) navigate(-1)
    else if (menuPath) navigate(menuPath)
  }

  return (
    <header className="p-top p-dtop">
      {isSubPageOnMobile && <IconButton icon={LuArrowLeft} label="Înapoi" outline onClick={goBack} />}
      {!isMdUp && !isSubPageOnMobile && <img src={logo} alt="RIDElance" className="p-dtop__logo" />}
      {isMdUp && crumbs && crumbs.length > 1 ? (
        <nav className="p-crumbs p-dtop__crumbs" aria-label="Unde ești">
          {crumbs.slice(0, -1).map((crumb) => (
            <Fragment key={crumb}>
              <span className="p-ellipsis">{crumb}</span>
              <LuChevronRight aria-hidden />
            </Fragment>
          ))}
          <b className="p-ellipsis">{crumbs[crumbs.length - 1]}</b>
        </nav>
      ) : (
        <h1 className="p-dtop__title p-ellipsis">{title}</h1>
      )}

      <div className="p-top__actions">
        {/* Tema există în dashboardurile PFA și SRL. Schimbarea ei reîncarcă pagina (vezi `dashboardSkin`). */}
        {IS_PANEL_SKIN && (
          <IconButton
            icon={IS_DARK_SKIN ? LuSun : LuMoon}
            label={IS_DARK_SKIN ? 'Treci la tema deschisă' : 'Treci la tema închisă'}
            title={IS_DARK_SKIN ? 'Temă deschisă' : 'Temă închisă'}
            outline
            onClick={() => setDashboardThemeMode(IS_DARK_SKIN ? 'light' : 'dark')}
          />
        )}
        {nav.quickActions && <QuickActionsButton menu={nav.quickActions} />}
        {showNotifications && <NotificationsBell />}
      </div>
    </header>
  )
}
