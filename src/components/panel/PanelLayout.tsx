import { useState, type CSSProperties, type ReactNode } from 'react'
import { LuChevronDown, LuLogOut, LuMenu, LuMoon, LuPanelLeftClose, LuPanelLeftOpen, LuSun, LuX } from 'react-icons/lu'

import logoOnDark from '../../assets/logo-on-dark.svg'
import logo from '../../assets/logo.svg'
import { IconButton, Sheet, cx } from '../dashboard/pfa-ui'
import { NotificationsBell } from '../notifications/NotificationsBell'
import { usePanelTheme } from './panelThemeContext'
import { TrailContext } from './panelTrail'

export interface PanelNavItem {
  id: string
  label: string
  group: string
  icon: ReactNode
  /** Un număr mic lângă etichetă (de ex. documente nealocate). */
  count?: number
}

/** Grupurile strânse de utilizator, ținute per panou: adminul și contabilul au meniuri diferite. */
function readClosedGroups(workspace: string): string[] {
  try {
    const raw = localStorage.getItem(`rl-panel-closed-groups:${workspace}`)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []
  } catch {
    return []
  }
}

function writeClosedGroups(workspace: string, groups: string[]) {
  try { localStorage.setItem(`rl-panel-closed-groups:${workspace}`, JSON.stringify(groups)) } catch { /* Stocarea este opțională. */ }
}

/**
 * Titlul unui grup care se poate strânge. Strâns, arată totalul contoarelor din el, ca un
 * document nealocat să nu dispară din vedere odată cu grupul.
 */
function GroupToggle({ group, open, count, controls, onToggle }: { group: string; open: boolean; count: number; controls: string; onToggle: () => void }) {
  return (
    <button type="button" className="p-side__label p-panel__group" onClick={onToggle} aria-expanded={open} aria-controls={controls}>
      <h2>{group}</h2>
      {!open && count > 0 && <span className="p-panel__count">{count}</span>}
      <LuChevronDown aria-hidden className={cx('p-panel__chev', !open && 'is-closed')} />
    </button>
  )
}

function NavButton({ item, active, compact, onClick }: { item: PanelNavItem; active: boolean; compact: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      className="p-nav"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      aria-label={compact ? item.label : undefined}
      title={compact ? item.label : undefined}
    >
      {item.icon}
      {!compact && <span className="p-ellipsis" style={{ flex: 1, minWidth: 0 }}>{item.label}</span>}
      {!compact && item.count ? <span className="p-nav__count p-panel__navcount">{item.count}</span> : null}
    </button>
  )
}

/**
 * Cadrul panourilor Admin și Contabil: bara laterală cu grupuri, bara de sus cu breadcrumb,
 * notificări și tema, apoi conținutul. Bara laterală se poate strânge la iconițe (și se strânge
 * singură între 900 și 1200 px); pe telefon devine sertar.
 */
export function PanelLayout({
  children,
  workspace,
  navItems,
  activeId,
  onNavClick,
  onLogout,
  userName,
  userRole,
  actions,
  collapsibleGroups = false,
}: {
  children: ReactNode
  /** Primul pas din breadcrumb: „Admin” sau „Contabil”. */
  workspace: string
  navItems: PanelNavItem[]
  activeId: string
  onNavClick: (id: string) => void
  onLogout: () => void
  userName: string
  userRole: string
  actions?: ReactNode
  /** Grupurile din bara laterală devin dropdown-uri care se pot strânge. */
  collapsibleGroups?: boolean
}) {
  const { mode, toggle } = usePanelTheme()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem('rl-panel-collapsed') === 'true' } catch { return false }
  })
  const toggleSidebar = () => {
    setCollapsed((value) => {
      try { localStorage.setItem('rl-panel-collapsed', String(!value)) } catch { /* Stocarea este opțională. */ }
      return !value
    })
  }
  const [trail, setTrail] = useState<string[]>([])
  const active = navItems.find((item) => item.id === activeId)
  const groups = [...new Set(navItems.map((item) => item.group))]
  const crumbs = [workspace, active?.group, active?.label, ...trail].filter((part): part is string => Boolean(part))

  const [closedGroups, setClosedGroups] = useState(() => readClosedGroups(workspace))
  const toggleGroup = (group: string) => {
    const next = closedGroups.includes(group) ? closedGroups.filter((item) => item !== group) : [...closedGroups, group]
    setClosedGroups(next)
    writeClosedGroups(workspace, next)
  }

  // Grupul paginii deschise se desface singur când se ajunge la ea din altă parte (link din
  // notificare, sarcină, privirea de ansamblu): altfel pagina activă ar sta ascunsă în meniu.
  // Ajustat în timpul randării, nu într-un efect, ca să nu existe un cadru cu grupul strâns.
  const activeGroup = active?.group ?? null
  // Pornește de la `null`, ca regula să se aplice și la prima randare (link deschis direct).
  const [revealedGroup, setRevealedGroup] = useState<string | null>(null)
  if (activeGroup !== revealedGroup) {
    setRevealedGroup(activeGroup)
    if (activeGroup && closedGroups.includes(activeGroup)) {
      setClosedGroups(closedGroups.filter((item) => item !== activeGroup))
    }
  }

  const brand = (compact: boolean) =>
    compact ? <span className="p-panel__mark">R</span> : <img src={mode === 'dark' ? logoOnDark : logo} alt="RIDElance" />

  const navList = (compact: boolean, mobile: boolean) => (
    <nav aria-label={`Navigare ${workspace.toLowerCase()}`} className="p-side__scroll">
      {groups.map((group) => {
        const items = navItems.filter((item) => item.group === group)
        const buttons = items.map((item) => (
          <NavButton
            key={item.id}
            item={item}
            active={item.id === activeId}
            compact={compact}
            onClick={() => {
              onNavClick(item.id)
              setMobileOpen(false)
            }}
          />
        ))

        if (compact) {
          return (
            <section key={group}>
              <hr className="p-panel__sep" />
              {buttons}
            </section>
          )
        }

        // Un grup cu o singură intrare n-are ce strânge.
        if (!collapsibleGroups || items.length < 2) {
          return (
            <section key={group}>
              <h2 className="p-side__label">{group}</h2>
              {buttons}
            </section>
          )
        }

        const open = !closedGroups.includes(group)
        const listId = `panel-group-${mobile ? 'm' : 'd'}-${group.replace(/\W+/g, '-')}`
        return (
          <section key={group}>
            <GroupToggle
              group={group}
              open={open}
              count={items.reduce((sum, item) => sum + (item.count ?? 0), 0)}
              controls={listId}
              onToggle={() => toggleGroup(group)}
            />
            <div id={listId} hidden={!open}>
              {buttons}
            </div>
          </section>
        )
      })}
    </nav>
  )

  const userFoot = (compact: boolean) => (
    <div className={cx('p-side__foot p-panel__user', compact && 'is-compact')}>
      <span className="p-avatar" aria-hidden>
        {userName.charAt(0).toUpperCase()}
      </span>
      {!compact && (
        <span style={{ flex: 1, minWidth: 0 }}>
          <span className="p-ellipsis p-panel__name">{userName}</span>
          <span className="p-ellipsis p-panel__role">{userRole}</span>
        </span>
      )}
      <IconButton icon={LuLogOut} label="Deconectare" title="Deconectare" size="sm" onClick={onLogout} />
    </div>
  )

  return (
    <TrailContext.Provider value={setTrail}>
      <div className="p-root" data-theme={mode}>
        <a href="#panel-content" className="p-skip">
          Sari la conținut
        </a>
        <div className={cx('p-shell p-panel', collapsed && 'is-collapsed')} style={{ '--sidebar-w': collapsed ? '64px' : '240px' } as CSSProperties}>
          <aside className="p-side" aria-label="Meniu principal">
            {/* Bara lată și bara de iconițe: CSS-ul o alege pe cea potrivită lățimii ecranului. */}
            <div className="p-panel__wide">
              <div className="p-side__brand">{brand(false)}</div>
              {navList(false, false)}
              {userFoot(false)}
            </div>
            <div className="p-panel__rail">
              <div className="p-side__brand">{brand(true)}</div>
              {navList(true, false)}
              {userFoot(true)}
            </div>
          </aside>

          <div className="p-main">
            <header className="p-top">
              <span className="p-panel__menu">
                <IconButton icon={LuMenu} label="Deschide meniul" title="Deschide meniul" aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)} />
              </span>
              <span className="p-panel__collapse">
                <IconButton
                  icon={collapsed ? LuPanelLeftOpen : LuPanelLeftClose}
                  label={collapsed ? 'Extinde meniul' : 'Restrânge meniul'}
                  title={collapsed ? 'Extinde meniul' : 'Restrânge meniul'}
                  aria-expanded={!collapsed}
                  onClick={toggleSidebar}
                />
              </span>
              <nav aria-label="Breadcrumb" className="p-crumbs p-panel__crumbs">
                {crumbs.map((crumb, index) => {
                  const last = index === crumbs.length - 1
                  return last ? <b key={`${crumb}-${index}`}>{crumb}</b> : <span key={`${crumb}-${index}`}>{crumb}</span>
                })}
              </nav>
              <div className="p-top__actions">
                {actions}
                <IconButton icon={mode === 'dark' ? LuSun : LuMoon} label="Schimbă tema" title={mode === 'dark' ? 'Temă deschisă' : 'Temă întunecată'} outline onClick={toggle} />
                <NotificationsBell />
              </div>
            </header>
            <main id="panel-content" tabIndex={-1} className="p-content">
              <div className="p-panel__page">{children}</div>
            </main>
          </div>
        </div>

        <Sheet
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          side="left"
          width={272}
          label="Meniu"
          className="p-panel__drawer"
          head={
            <div className="p-side__brand">
              {brand(false)}
              <span style={{ marginLeft: 'auto' }}>
                <IconButton icon={LuX} label="Închide meniul" size="sm" onClick={() => setMobileOpen(false)} />
              </span>
            </div>
          }
        >
          {navList(false, true)}
          {userFoot(false)}
        </Sheet>
      </div>
    </TrailContext.Provider>
  )
}
