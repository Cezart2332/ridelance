import { useEffect, useRef, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { LuChevronLeft, LuChevronRight, LuLayoutGrid, LuLogOut, LuMoon, LuSun, LuUser } from 'react-icons/lu'

import lightLogo from '../../assets/logo.svg'
import darkLogo from '../../assets/logo-on-dark.svg'
import { IS_DARK_SKIN, setStaffThemeMode } from '../../components/dashboard/dashboardSkin'
import { Button, IconButton, MenuItem, Popover, useMenu } from '../../components/dashboard/pfa-ui'
import { NotificationsMenu } from '../../components/dashboard/shell/NotificationsMenu'
import { useIsDesktop } from './useIsDesktop'
import { ADMIN_MOBILE_TABS, ADMIN_NAV, navItemOf, type AdminNavItem, type AdminView } from './adminNav'

const logo = IS_DARK_SKIN ? darkLogo : lightLogo

const href = (item: AdminNavItem) => `/admin?tab=${item.tab}`

function UserCard({ name, onLogout }: { name: string; onLogout: () => void }) {
  const menu = useMenu()
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
  return (
    <>
      <button type="button" className="p-nav" style={{ height: 48, padding: '0 8px' }} onClick={menu.toggle} aria-expanded={menu.open}>
        <span className="p-avatar" aria-hidden>
          {initials || <LuUser />}
        </span>
        <span style={{ minWidth: 0, flex: 1 }}>
          <span className="p-ellipsis" style={{ display: 'block', color: 'var(--ink)', fontWeight: 600, fontSize: 13 }}>
            {name}
          </span>
          <span className="p-ellipsis p-subtle" style={{ display: 'block', fontSize: 12 }}>
            Administrator
          </span>
        </span>
        <LuChevronRight aria-hidden />
      </button>
      <Popover anchor={menu.anchor} onClose={menu.close} width={220} align="start" label="Cont">
        <MenuItem icon={IS_DARK_SKIN ? LuSun : LuMoon} onClick={() => setStaffThemeMode(IS_DARK_SKIN ? 'light' : 'dark')}>
          {IS_DARK_SKIN ? 'Temă deschisă' : 'Temă închisă'}
        </MenuItem>
        <div className="p-menu-sep" />
        <MenuItem icon={LuLogOut} danger onClick={onLogout}>
          Deconectare
        </MenuItem>
      </Popover>
    </>
  )
}

/** „Meniu” pe telefon: toate secțiunile, în ordinea din bara laterală. */
function MobileMenu({ onLogout }: { onLogout: () => void }) {
  return (
    <div className="p-page p-enter">
      {ADMIN_NAV.map((section) => (
        <section key={section.id} className="p-stack p-stack--sm">
          {section.label && (
            <div className="p-side__label" style={{ padding: '0 4px' }}>
              {section.label}
            </div>
          )}
          <ul className="p-card p-list">
            {section.items.map((item) => {
              const Icon = item.icon
              return (
                <li key={item.view} style={{ padding: 0 }}>
                  <Link to={href(item)} className="p-row" style={{ padding: '12px 14px', width: '100%', color: 'var(--ink)', textDecoration: 'none', gap: 12 }}>
                    <span className="p-item__icon" style={{ width: 30, height: 30 }}>
                      <Icon aria-hidden />
                    </span>
                    <span className="p-strong" style={{ flex: 1 }}>
                      {item.label}
                    </span>
                    <LuChevronRight aria-hidden style={{ color: 'var(--ink-3)' }} />
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
      <Button variant="secondary" icon={IS_DARK_SKIN ? LuSun : LuMoon} onClick={() => setStaffThemeMode(IS_DARK_SKIN ? 'light' : 'dark')} block>
        {IS_DARK_SKIN ? 'Temă deschisă' : 'Temă închisă'}
      </Button>
      <Button variant="danger" icon={LuLogOut} onClick={onLogout} block>
        Deconectare
      </Button>
    </div>
  )
}

interface AdminShellProps {
  view: AdminView
  /** Al doilea nivel din antet (de ex. numele clientului deschis). */
  trail?: string | null
  /** Pe telefon, „Înapoi” din antet; implicit, ecranul părinte. */
  onBack?: () => void
  /** Numărul de lângă „Clienți”: dosare care așteaptă adminul. */
  clientsBadge?: number
  userName: string
  onLogout: () => void
  menuOpen: boolean
  children: ReactNode
}

export function AdminShell({ view, trail, onBack, clientsBadge, userName, onLogout, menuOpen, children }: AdminShellProps) {
  const desktop = useIsDesktop()
  const navigate = useNavigate()
  const content = useRef<HTMLDivElement | null>(null)
  const active = navItemOf(view)

  useEffect(() => {
    content.current?.scrollTo({ top: 0 })
  }, [view, trail])

  useEffect(() => {
    const previous = document.title
    document.title = 'RIDElance — Admin'
    return () => {
      document.title = previous
    }
  }, [])

  useEffect(() => {
    if (desktop && menuOpen) navigate('/admin', { replace: true })
  }, [desktop, menuOpen, navigate])

  const sectionOf = ADMIN_NAV.find((section) => section.items.some((item) => item.view === view))
  const isTab = !trail && (menuOpen || ADMIN_MOBILE_TABS.includes(view))
  const title = menuOpen ? 'Meniu' : (trail ?? active?.label ?? 'Notificări')

  return (
    <div className="p-shell">
      <aside className="p-side" aria-label="Meniu principal">
        <div className="p-side__brand">
          <Link to="/admin" aria-label="Acasă">
            <img src={logo} alt="RIDElance" />
          </Link>
          <span className="p-side__plan">Admin</span>
        </div>
        <nav className="p-side__scroll">
          {ADMIN_NAV.map((section) => (
            <div key={section.id}>
              {section.label && <div className="p-side__label">{section.label}</div>}
              {section.items.map((item) => {
                const Icon = item.icon
                const badge = item.view === 'clients' ? clientsBadge : 0
                return (
                  <Link key={item.view} to={href(item)} className="p-nav" aria-current={item.view === view ? 'page' : undefined}>
                    <Icon aria-hidden />
                    <span className="p-ellipsis">{item.label}</span>
                    {!!badge && (
                      <span className="p-nav__count" aria-label={`${badge} de verificat`}>
                        {badge}
                      </span>
                    )}
                  </Link>
                )
              })}
            </div>
          ))}
        </nav>
        <div className="p-side__foot">
          <UserCard name={userName} onLogout={onLogout} />
        </div>
      </aside>

      <div className="p-main">
        <header className="p-top">
          {!desktop && !isTab && <IconButton icon={LuChevronLeft} label="Înapoi" outline onClick={() => (onBack ? onBack() : navigate(active ? href(active) : '/admin?tab=meniu'))} />}
          {!desktop && view === 'home' && !menuOpen ? (
            <img src={logo} alt="RIDElance" style={{ height: 22 }} />
          ) : (
            <nav className="p-crumbs" aria-label="Unde ești">
              {trail && active ? (
                <>
                  <Link to={href(active)} className="p-desktop-only" style={{ color: 'inherit' }}>
                    {active.label}
                  </Link>
                  <LuChevronRight aria-hidden className="p-desktop-only" />
                  <b className="p-ellipsis">{trail}</b>
                </>
              ) : (
                <>
                  {sectionOf?.label && <span className="p-desktop-only">{sectionOf.label}</span>}
                  {sectionOf?.label && <LuChevronRight aria-hidden className="p-desktop-only" />}
                  <b className="p-ellipsis">{title}</b>
                </>
              )}
            </nav>
          )}
          <div className="p-top__actions">
            {desktop && (
              <IconButton icon={IS_DARK_SKIN ? LuSun : LuMoon} label={IS_DARK_SKIN ? 'Temă deschisă' : 'Temă închisă'} outline onClick={() => setStaffThemeMode(IS_DARK_SKIN ? 'light' : 'dark')} />
            )}
            <NotificationsMenu />
          </div>
        </header>
        <main ref={content} className="p-content">
          {menuOpen && !desktop ? <MobileMenu onLogout={onLogout} /> : children}
        </main>
      </div>

      <nav className="p-tabbar" aria-label="Navigare">
        {ADMIN_MOBILE_TABS.map((tabView) => {
          const item = navItemOf(tabView)!
          const Icon = item.icon
          return (
            <Link key={item.view} to={href(item)} aria-current={!menuOpen && view === item.view ? 'page' : undefined}>
              <Icon aria-hidden />
              {item.label}
            </Link>
          )
        })}
        <Link to="/admin?tab=meniu" aria-current={menuOpen || !ADMIN_MOBILE_TABS.includes(view) ? 'page' : undefined}>
          <LuLayoutGrid aria-hidden />
          Meniu
        </Link>
      </nav>
    </div>
  )
}
