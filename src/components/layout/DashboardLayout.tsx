import { useState, type CSSProperties, type ReactNode } from 'react'
import { LuChevronDown, LuCircleHelp, LuLogOut, LuMenu } from 'react-icons/lu'

import logo from '../../assets/logo.svg'
import { NotificationsBell } from '../notifications/NotificationsBell'
import { IconButton, Sheet, cx, useIsDesktop } from '../dashboard/pfa-ui'

export interface NavSubItem {
  id: string
  label: string
}

export interface NavItem {
  id: string
  label: string
  /** Iconiță React sau adresa unui SVG (care se colorează ca textul, prin mască). */
  icon: ReactNode | string
  subItems?: NavSubItem[]
}

interface DashboardLayoutProps {
  children: ReactNode
  navItems: NavItem[]
  activeId: string
  onNavClick: (id: string) => void
  onLogout?: () => void
  userName?: string
  userRole?: string
  userAvatar?: string
  sidebarExtra?: ReactNode
}

function NavIcon({ icon }: { icon: ReactNode | string }) {
  if (typeof icon === 'string') {
    return <span className="p-dlay__img" aria-hidden style={{ '--src': `url("${icon}")` } as CSSProperties} />
  }
  return <>{icon}</>
}

/** Cadrul paginii demo: sidebar cu un grup pliabil, antet cu firimituri, sertar pe telefon. */
export function DashboardLayout({
  children,
  navItems,
  activeId,
  onNavClick,
  onLogout,
  userName = 'Utilizator',
  userRole = 'Admin',
  userAvatar,
  sidebarExtra,
}: DashboardLayoutProps) {
  const isMdUp = useIsDesktop()
  const [drawerToggled, setMobileOpen] = useState(false)
  const mobileOpen = drawerToggled && !isMdUp
  const [isStandalone] = useState(
    () =>
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone) ||
      document.referrer.includes('android-app://'),
  )

  const activeParentItem = navItems.find((n) => n.subItems?.some((s) => s.id === activeId))
  const activeItem = navItems.find((n) => n.id === activeId) ?? activeParentItem
  const activeSubItem = activeParentItem?.subItems?.find((s) => s.id === activeId)

  const [openGroups, setOpenGroups] = useState<string[]>(() => (activeParentItem ? [activeParentItem.id] : []))
  const toggleGroup = (id: string) =>
    setOpenGroups((prev) => (prev.includes(id) ? prev.filter((g) => g !== id) : [...prev, id]))

  const go = (id: string) => {
    onNavClick(id)
    if (!isMdUp) setMobileOpen(false)
  }

  const sidebarContent = (
    <div className="p-dlay__side">
      <div className="p-dlay__brand">
        <img src={logo} alt="RIDElance" />
      </div>

      <nav className="p-side__scroll" aria-label="Meniu principal">
        <div className="p-side__label">Meniu principal</div>
        <ul className="p-dnav">
          {navItems.map((item) => {
            const isActive = activeId === item.id || Boolean(item.subItems?.some((s) => s.id === activeId))
            if (item.subItems) {
              const open = openGroups.includes(item.id)
              const listId = `demo-group-${item.id}`
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className={cx('p-nav p-dnav__group', isActive && 'is-active')}
                    aria-expanded={open}
                    aria-controls={listId}
                    onClick={() => toggleGroup(item.id)}
                  >
                    <NavIcon icon={item.icon} />
                    <span style={{ flex: 1, minWidth: 0 }}>{item.label}</span>
                    <LuChevronDown aria-hidden className={cx('p-dnav__chev', !open && 'is-closed')} />
                  </button>
                  {open && (
                    <ul id={listId} className="p-dnav__children">
                      {item.subItems.map((sub) => (
                        <li key={sub.id}>
                          <button
                            type="button"
                            className="p-nav p-dnav__sub"
                            aria-current={activeId === sub.id ? 'page' : undefined}
                            onClick={() => go(sub.id)}
                          >
                            <span className="p-ellipsis">{sub.label}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              )
            }
            return (
              <li key={item.id}>
                <button type="button" className="p-nav" aria-current={isActive ? 'page' : undefined} onClick={() => go(item.id)}>
                  <NavIcon icon={item.icon} />
                  <span className="p-ellipsis">{item.label}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </nav>

      {sidebarExtra && <div className="p-dlay__extra">{sidebarExtra}</div>}

      <div className="p-side__foot">
        <div className="p-dlay__user">
          {userAvatar ? (
            <img className="p-avatar" src={userAvatar} alt="" />
          ) : (
            <span className="p-avatar" aria-hidden>
              {userName[0]}
            </span>
          )}
          <span className="p-dlay__who">
            <strong className="p-ellipsis">{userName}</strong>
            <small>{userRole}</small>
          </span>
          <IconButton icon={LuLogOut} label="Deconectare" size="sm" outline className="p-dlay__logout" onClick={onLogout} />
        </div>
      </div>
    </div>
  )

  const bottomValue = activeParentItem ? activeParentItem.id : activeId

  return (
    <div className="p-dlay">
      <aside className="p-dlay__fixed">{sidebarContent}</aside>
      {!isMdUp && (
        <Sheet open={mobileOpen} onClose={() => setMobileOpen(false)} side="left" width={290} label="Meniu" className="p-dlay__drawer">
          {sidebarContent}
        </Sheet>
      )}

      <div className={cx('p-dlay__main', isStandalone && !isMdUp && 'p-dlay__main--tabs')}>
        <header className="p-top p-dlay__top">
          {!isMdUp && !isStandalone && (
            <IconButton icon={LuMenu} label="Deschide meniul" outline aria-expanded={mobileOpen} onClick={() => setMobileOpen(!mobileOpen)} />
          )}
          <h1 className="p-dtop__title p-ellipsis">
            {activeItem?.label}
            {activeParentItem && <span className="p-dlay__slash">/</span>}
            {activeSubItem?.label}
          </h1>
          <div className="p-top__actions">
            <NotificationsBell />
            <IconButton icon={LuCircleHelp} label="Ajutor" outline />
          </div>
        </header>
        <main className="p-dlay__content">{children}</main>
      </div>

      {isStandalone && !isMdUp && (
        <nav className="p-tabbar p-dlay__tabbar" aria-label="Navigare">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-current={bottomValue === item.id ? 'page' : undefined}
              onClick={() => onNavClick(item.subItems?.length ? item.subItems[0].id : item.id)}
            >
              <NavIcon icon={item.icon} />
              {item.label}
            </button>
          ))}
        </nav>
      )}
    </div>
  )
}
