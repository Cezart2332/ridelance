import { useEffect, useRef, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { LuLayoutGrid } from 'react-icons/lu'

import AppSidebar from './AppSidebar'
import AppHeader from './AppHeader'
import { MobileMenu } from './MobileMenu'
import { ToastProvider, useIsDesktop } from '../pfa-ui'
import { activeMobileTab, mobileMenuPath, pageCrumbsFor, pageTitleFor, type DashboardNavConfig } from '../../../config/dashboardNav'

interface AppLayoutProps {
  /** Meniul dashboardului curent. Layout-ul e agnostic la tipul de cont. */
  nav: DashboardNavConfig
  children: ReactNode
  onLogout?: () => void
  /** Blocul de identitate din subsolul sidebar-ului. Vezi `AppSidebar.footer`. */
  sidebarFooter?: ReactNode
  showNotifications?: boolean
  onOpenRecurringDocumentation?: () => void
}

export default function AppLayout({
  nav,
  children,
  onLogout,
  sidebarFooter,
  showNotifications,
  onOpenRecurringDocumentation,
}: AppLayoutProps) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const isMdUp = useIsDesktop()
  const mainRef = useRef<HTMLElement | null>(null)

  // Pe telefon „Meniu” e o pagină, nu un sertar. Pe desktop meniul e sidebar-ul, deci adresa duce acasă.
  const menuPath = mobileMenuPath(nav)
  const isMenuPage = pathname === menuPath
  useEffect(() => {
    if (isMdUp && isMenuPage) navigate(nav.root, { replace: true })
  }, [isMdUp, isMenuPage, navigate, nav.root])

  // Conținutul derulează în `main`, nu în fereastră: fără reset, o pagină nouă s-ar deschide la jumătate.
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 })
  }, [pathname])

  const sectionTitle = isMenuPage ? 'Meniu' : pageTitleFor(nav, pathname)
  const crumbs = isMenuPage ? ['Meniu'] : pageCrumbsFor(nav, pathname)

  /** Titlul filei spune în ce dashboard ești (spec §1.1). Se restaurează la ieșire. */
  useEffect(() => {
    const previous = document.title
    document.title = nav.documentTitle
    return () => {
      document.title = previous
    }
  }, [nav.documentTitle])

  const activeTab = activeMobileTab(nav, pathname)

  return (
    <ToastProvider>
      <div className="p-shell p-dshell">
        <AppSidebar nav={nav} onLogout={onLogout} footer={sidebarFooter} />

        <div className="p-main">
          <AppHeader
            nav={nav}
            title={sectionTitle}
            crumbs={crumbs}
            showNotifications={showNotifications}
            onOpenRecurringDocumentation={onOpenRecurringDocumentation}
            menuPath={menuPath}
          />
          <main ref={mainRef} className="p-content p-dmain">
            {isMenuPage && !isMdUp ? <MobileMenu nav={nav} onLogout={onLogout} header={sidebarFooter} /> : children}
          </main>
        </div>

        <nav className="p-tabbar" aria-label="Navigare">
          {nav.mobileTabs.map((tab) => {
            const Icon = tab.icon
            return (
              <Link key={tab.path} to={tab.path} aria-current={activeTab?.path === tab.path ? 'page' : undefined}>
                <Icon aria-hidden />
                {tab.label}
              </Link>
            )
          })}
          {/* Aprins și pe paginile deschise din meniu: de acolo ai ajuns la ele. */}
          <Link to={menuPath} aria-current={!activeTab ? 'page' : undefined}>
            <LuLayoutGrid aria-hidden />
            Meniu
          </Link>
        </nav>
      </div>
    </ToastProvider>
  )
}

export type { AppLayoutProps }
