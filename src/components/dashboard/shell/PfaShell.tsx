import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { LuChevronLeft, LuChevronRight, LuLayoutGrid, LuLogOut, LuMoon, LuPlus, LuSun, LuUser } from 'react-icons/lu'

import lightLogo from '../../../assets/logo.svg'
import darkLogo from '../../../assets/logo-on-dark.svg'
import {
  PFA_MENU_PATH,
  PFA_MOBILE_TABS,
  PFA_PATHS,
  PFA_QUICK_ACTIONS,
  activePfaNavItem,
  pfaNavFooterFor,
  pfaNavFor,
  type PfaNavItem,
  type PfaNavSection,
} from '../../../config/pfaNavigation'
import { userService } from '../../../services/user.service'
import { IS_DARK_SKIN, setDashboardThemeMode } from '../dashboardSkin'
import { Button, IconButton, MenuItem, Popover, ToastProvider, cx, useMenu } from '../pfa-ui'
import { NotificationsMenu } from './NotificationsMenu'

interface PfaShellProps {
  children: ReactNode
  onLogout: () => void
  managesOwnBooks: boolean
  planName?: string | null
  banner?: ReactNode
}

const logo = IS_DARK_SKIN ? darkLogo : lightLogo

function useIsDesktop() {
  const query = '(min-width: 900px)'
  const [desktop, setDesktop] = useState(() => typeof window === 'undefined' || window.matchMedia(query).matches)
  useEffect(() => {
    const media = window.matchMedia(query)
    const update = () => setDesktop(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  return desktop
}

function useProfileName() {
  const [name, setName] = useState<{ first: string; last: string; email: string } | null>(null)
  useEffect(() => {
    let cancelled = false
    userService
      .getProfile()
      .then((p) => !cancelled && setName({ first: p.firstName ?? '', last: p.lastName ?? '', email: p.email ?? '' }))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])
  return name
}

function NavLink({ item, active, onNavigate }: { item: PfaNavItem; active: boolean; onNavigate?: () => void }) {
  const Icon = item.icon
  return (
    <Link to={item.path} className="p-nav" aria-current={active ? 'page' : undefined} onClick={onNavigate}>
      <Icon aria-hidden />
      <span className="p-ellipsis">{item.label}</span>
    </Link>
  )
}

function NavSections({ sections, active, onNavigate }: { sections: PfaNavSection[]; active?: PfaNavItem; onNavigate?: () => void }) {
  return (
    <>
      {sections
        .filter((section) => section.items.length)
        .map((section) => (
          <div key={section.id}>
            {section.label && <div className="p-side__label">{section.label}</div>}
            {section.items.map((item) => (
              <NavLink key={item.id} item={item} active={active?.id === item.id} onNavigate={onNavigate} />
            ))}
          </div>
        ))}
    </>
  )
}

function QuickAdd({ managesOwnBooks, compact }: { managesOwnBooks: boolean; compact: boolean }) {
  const menu = useMenu()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const actions = PFA_QUICK_ACTIONS.filter((action) => !(action.plan === 'accountant' && managesOwnBooks))
  return (
    <>
      {compact ? (
        <IconButton icon={LuPlus} label="Acțiuni rapide" outline onClick={menu.toggle} aria-expanded={menu.open} />
      ) : (
        <Button variant="primary" icon={LuPlus} onClick={menu.toggle} aria-expanded={menu.open} aria-haspopup="menu">
          Adaugă
        </Button>
      )}
      <Popover anchor={menu.anchor} onClose={menu.close} width={264} label="Acțiuni rapide">
        {actions.map((action) => (
          <MenuItem
            key={action.id}
            icon={action.icon}
            hint={action.hint}
            onClick={() => {
              menu.close()
              navigate(action.to(pathname))
            }}
          >
            {action.label}
          </MenuItem>
        ))}
      </Popover>
    </>
  )
}

function ThemeToggle() {
  return (
    <IconButton
      icon={IS_DARK_SKIN ? LuSun : LuMoon}
      label={IS_DARK_SKIN ? 'Temă deschisă' : 'Temă închisă'}
      outline
      onClick={() => setDashboardThemeMode(IS_DARK_SKIN ? 'light' : 'dark')}
    />
  )
}

function UserCard({ planName, onLogout }: { planName?: string | null; onLogout: () => void }) {
  const profile = useProfileName()
  const menu = useMenu()
  const navigate = useNavigate()
  const initials = profile ? `${profile.first.charAt(0)}${profile.last.charAt(0)}`.toUpperCase() : ''
  return (
    <>
      <button type="button" className="p-nav" style={{ height: 48, padding: '0 8px' }} onClick={menu.toggle} aria-expanded={menu.open}>
        <span className="p-avatar" aria-hidden>
          {initials || <LuUser />}
        </span>
        <span style={{ minWidth: 0, flex: 1 }}>
          <span className="p-ellipsis" style={{ display: 'block', color: 'var(--ink)', fontWeight: 600, fontSize: 13 }}>
            {profile ? `${profile.first} ${profile.last}` : 'Contul meu'}
          </span>
          {planName && <span className="p-ellipsis p-subtle" style={{ display: 'block', fontSize: 12 }}>{planName}</span>}
        </span>
        <LuChevronRight aria-hidden />
      </button>
      <Popover anchor={menu.anchor} onClose={menu.close} width={220} align="start" label="Cont">
        <MenuItem
          icon={LuUser}
          onClick={() => {
            menu.close()
            navigate(PFA_PATHS.profile)
          }}
        >
          Profil și setări
        </MenuItem>
        <div className="p-menu-sep" />
        <MenuItem icon={LuLogOut} danger onClick={onLogout}>
          Deconectare
        </MenuItem>
      </Popover>
    </>
  )
}

/** Pagina „Meniu” de pe telefon: tot meniul, în aceeași ordine ca sidebar-ul. */
function MobileMenuPage({ sections, footer, onLogout }: { sections: PfaNavSection[]; footer: PfaNavItem[]; onLogout: () => void }) {
  return (
    <div className="p-page p-enter">
      {sections
        .filter((section) => section.items.length)
        .map((section) => (
          <section key={section.id} className="p-stack p-stack--sm">
            {section.label && <div className="p-side__label" style={{ padding: '0 4px' }}>{section.label}</div>}
            <ul className="p-card p-list">
              {section.items.map((item) => {
                const Icon = item.icon
                return (
                  <li key={item.id} style={{ padding: 0 }}>
                    <Link to={item.path} className="p-row" style={{ padding: '12px 14px', width: '100%', color: 'var(--ink)', textDecoration: 'none', gap: 12 }}>
                      <span className="p-item__icon" style={{ width: 30, height: 30 }}>
                        <Icon aria-hidden />
                      </span>
                      <span className="p-strong" style={{ flex: 1 }}>{item.label}</span>
                      <LuChevronRight aria-hidden style={{ color: 'var(--ink-3)' }} />
                    </Link>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      <ul className="p-card p-list">
        {[...footer, { id: 'profile', label: 'Profil', path: PFA_PATHS.profile, icon: LuUser }].map((item) => {
          const Icon = item.icon
          return (
            <li key={item.id} style={{ padding: 0 }}>
              <Link to={item.path} className="p-row" style={{ padding: '12px 14px', width: '100%', color: 'var(--ink)', textDecoration: 'none', gap: 12 }}>
                <span className="p-item__icon" style={{ width: 30, height: 30 }}>
                  <Icon aria-hidden />
                </span>
                <span className="p-strong" style={{ flex: 1 }}>{item.label}</span>
                <LuChevronRight aria-hidden style={{ color: 'var(--ink-3)' }} />
              </Link>
            </li>
          )
        })}
      </ul>
      <Button variant="danger" icon={LuLogOut} onClick={onLogout} block>
        Deconectare
      </Button>
    </div>
  )
}

export function PfaShell({ children, onLogout, managesOwnBooks, planName, banner }: PfaShellProps) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const desktop = useIsDesktop()
  const content = useRef<HTMLDivElement | null>(null)

  const sections = useMemo(() => pfaNavFor(managesOwnBooks), [managesOwnBooks])
  const footer = useMemo(() => pfaNavFooterFor(), [])
  const allItems = useMemo(() => [...sections.flatMap((s) => s.items), ...footer], [sections, footer])
  const active = activePfaNavItem(allItems, pathname)
  const section = sections.find((s) => active && s.items.includes(active))
  const isMenu = pathname === PFA_MENU_PATH
  const isProfile = pathname.startsWith(PFA_PATHS.profile)

  useEffect(() => {
    if (desktop && isMenu) navigate(PFA_PATHS.home, { replace: true })
  }, [desktop, isMenu, navigate])

  useEffect(() => {
    content.current?.scrollTo({ top: 0 })
  }, [pathname])

  useEffect(() => {
    const previous = document.title
    document.title = 'RIDElance — Dashboard PFA'
    return () => {
      document.title = previous
    }
  }, [])

  const today = new Date().toLocaleDateString('ro-RO', { weekday: 'long', day: 'numeric', month: 'long' })
  const title = isMenu ? 'Meniu' : isProfile ? 'Profil' : active?.label ?? 'Dashboard'
  const isTab = PFA_MOBILE_TABS.some((tab) => tab.path === pathname) || isMenu
  const goBack = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) navigate(-1)
    else navigate(PFA_MENU_PATH)
  }

  const tabActive = (tab: (typeof PFA_MOBILE_TABS)[number]) =>
    tab.path === pathname || (!!tab.match && (pathname === tab.match || pathname.startsWith(`${tab.match}/`)))
  const moreActive = !PFA_MOBILE_TABS.some(tabActive)

  return (
    <ToastProvider>
      <div className="p-shell">
        <aside className="p-side" aria-label="Meniu principal">
          <div className="p-side__brand">
            <Link to={PFA_PATHS.home} aria-label="Acasă">
              <img src={logo} alt="RIDElance" />
            </Link>
            <span className="p-side__plan">PFA</span>
          </div>
          <nav className="p-side__scroll">
            <NavSections sections={sections} active={active} />
          </nav>
          <div className="p-side__foot">
            {footer.map((item) => (
              <NavLink key={item.id} item={item} active={active?.id === item.id} />
            ))}
            <div style={{ height: 6 }} />
            <UserCard planName={planName} onLogout={onLogout} />
          </div>
        </aside>

        <div className="p-main">
          <header className="p-top">
            {!desktop && !isTab && <IconButton icon={LuChevronLeft} label="Înapoi" outline onClick={goBack} />}
            {!desktop && pathname === PFA_PATHS.home ? (
              <img src={logo} alt="RIDElance" style={{ height: 22 }} />
            ) : (
              <nav className="p-crumbs" aria-label="Unde ești">
                {pathname === PFA_PATHS.home ? (
                  <span style={{ textTransform: 'capitalize' }}>{today}</span>
                ) : (
                  <>
                    {section?.label && <span className="p-desktop-only">{section.label}</span>}
                    {section?.label && <LuChevronRight aria-hidden className="p-desktop-only" />}
                    <b className="p-ellipsis">{title}</b>
                  </>
                )}
              </nav>
            )}
            <div className="p-top__actions">
              <ThemeToggle />
              <QuickAdd managesOwnBooks={managesOwnBooks} compact={!desktop} />
              <NotificationsMenu />
            </div>
          </header>
          <main ref={content} className="p-content">
            {banner}
            {isMenu && !desktop ? <MobileMenuPage sections={sections} footer={footer} onLogout={onLogout} /> : children}
          </main>
        </div>

        <nav className="p-tabbar" aria-label="Navigare">
          {PFA_MOBILE_TABS.map((tab) => {
            const Icon = tab.icon
            return (
              <Link key={tab.path} to={tab.path} aria-current={tabActive(tab) ? 'page' : undefined}>
                <Icon aria-hidden />
                {tab.label}
              </Link>
            )
          })}
          <Link to={PFA_MENU_PATH} aria-current={moreActive ? 'page' : undefined} className={cx()}>
            <LuLayoutGrid aria-hidden />
            Meniu
          </Link>
        </nav>
      </div>
    </ToastProvider>
  )
}
