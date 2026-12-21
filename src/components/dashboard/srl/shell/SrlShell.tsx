import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { LuBadgeCheck, LuBell, LuBuilding2, LuChevronLeft, LuChevronRight, LuChevronsUpDown, LuFlaskConical, LuLayoutGrid, LuLogOut, LuMoon, LuPlus, LuSettings2, LuSun, LuX } from 'react-icons/lu'

import darkLogo from '../../../../assets/logo-on-dark.svg'
import lightLogo from '../../../../assets/logo.svg'
import {
  SRL_ACCOUNT_PATHS,
  SRL_MOBILE_TABS,
  SRL_NAV,
  SRL_NAV_FOOTER,
  SRL_PATHS,
  SRL_QUICK_ACTIONS,
  activeSrlNavItem,
  type SrlNavItem,
} from '../../../../config/srlNavigation'
import type { CompanyProfile } from '../../../../services/company.service'
import { OwnerAvatar } from '../../../common/OwnerAvatar'
import { IS_DARK_SKIN, setDashboardThemeMode } from '../../dashboardSkin'
import { Button, IconButton, MenuItem, Popover, useIsDesktop, useMenu } from '../../pfa-ui'
import { IS_SAMPLE, setSampleMode } from '../data/sampleMode'
import { useSrlHome } from '../data/useFleet'

const logo = IS_DARK_SKIN ? darkLogo : lightLogo

interface SrlShellProps {
  company: CompanyProfile | null
  onLogout: () => void
  children: ReactNode
}

function NavLink({ item, active, count }: { item: SrlNavItem; active: boolean; count?: number }) {
  const Icon = item.icon
  return (
    <Link to={item.path} className="p-nav" aria-current={active ? 'page' : undefined}>
      <Icon aria-hidden />
      <span className="p-ellipsis">{item.label}</span>
      {!!count && <span className="p-nav__count">{count}</span>}
    </Link>
  )
}

/** Firma, în subsolul meniului: cine ești, plus tot ce ține de cont. */
function CompanyCard({ company, onLogout, active }: { company: CompanyProfile | null; onLogout: () => void; active: boolean }) {
  const menu = useMenu()
  const navigate = useNavigate()
  const go = (path: string) => () => {
    menu.close()
    navigate(path)
  }
  return (
    <>
      <button type="button" className="p-nav p-srlfirm" onClick={menu.toggle} aria-expanded={menu.open} aria-current={active ? 'page' : undefined}>
        {company ? (
          <OwnerAvatar name={company.legalName} logoUrl={company.logoUrl} size={32} />
        ) : (
          <span className="p-avatar" aria-hidden>
            <LuBuilding2 />
          </span>
        )}
        <span className="p-srlfirm__text">
          <strong className="p-ellipsis">{company?.legalName ?? 'Completează profilul'}</strong>
          {company?.isVerified && (
            <small>
              <LuBadgeCheck aria-hidden /> Verificată
            </small>
          )}
        </span>
        <LuChevronsUpDown aria-hidden />
      </button>
      <Popover anchor={menu.anchor} onClose={menu.close} width={236} align="start" label="Cont">
        <MenuItem icon={LuSettings2} onClick={go(SRL_PATHS.profile)}>
          Cont și preferințe
        </MenuItem>
        <MenuItem icon={LuFlaskConical} onClick={() => setSampleMode(!IS_SAMPLE)}>
          {IS_SAMPLE ? 'Oprește datele exemplu' : 'Vezi cu date exemplu'}
        </MenuItem>
        <div className="p-menu-sep" />
        <MenuItem icon={LuLogOut} danger onClick={onLogout}>
          Deconectare
        </MenuItem>
      </Popover>
    </>
  )
}

function QuickAdd({ compact }: { compact: boolean }) {
  const menu = useMenu()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  return (
    <>
      {compact ? (
        <IconButton icon={LuPlus} label="Acțiuni rapide" outline onClick={menu.toggle} aria-expanded={menu.open} />
      ) : (
        <Button variant="primary" icon={LuPlus} onClick={menu.toggle} aria-expanded={menu.open} aria-haspopup="menu">
          Adaugă
        </Button>
      )}
      <Popover anchor={menu.anchor} onClose={menu.close} width={228} label="Acțiuni rapide">
        {SRL_QUICK_ACTIONS.filter((action) => IS_SAMPLE || !action.sampleOnly).map((action) => (
          <MenuItem
            key={action.id}
            icon={action.icon}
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

/** Rândurile din pagina de meniu de pe telefon: aceeași ordine ca în sidebar. */
function MenuList({ items, alerts }: { items: SrlNavItem[]; alerts: number }) {
  return (
    <ul className="p-card p-list">
      {items.map((item) => {
        const Icon = item.icon
        return (
          <li key={item.id} style={{ padding: 0 }}>
            <Link to={item.path} className="p-menurow">
              <span className="p-item__icon">
                <Icon aria-hidden />
              </span>
              <span className="p-strong" style={{ flex: 1 }}>{item.label}</span>
              {item.id === 'alerts' && alerts > 0 && <span className="p-nav__count">{alerts}</span>}
              <LuChevronRight aria-hidden style={{ color: 'var(--ink-3)' }} />
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

function MobileMenuPage({ alerts, onLogout }: { alerts: number; onLogout: () => void }) {
  return (
    <div className="p-page p-enter">
      {SRL_NAV.map((section) => (
        <section key={section.id} className="p-stack p-stack--sm" aria-label={section.label ?? 'Principal'}>
          {section.label && <div className="p-side__label" style={{ padding: '0 4px' }}>{section.label}</div>}
          <MenuList items={section.items} alerts={alerts} />
        </section>
      ))}
      <MenuList items={[...SRL_NAV_FOOTER, { id: 'account', label: 'Cont și preferințe', path: SRL_PATHS.profile, icon: LuSettings2 }]} alerts={0} />
      <Button icon={IS_DARK_SKIN ? LuSun : LuMoon} onClick={() => setDashboardThemeMode(IS_DARK_SKIN ? 'light' : 'dark')} block>
        {IS_DARK_SKIN ? 'Temă deschisă' : 'Temă închisă'}
      </Button>
      <Button icon={LuFlaskConical} onClick={() => setSampleMode(!IS_SAMPLE)} block>
        {IS_SAMPLE ? 'Oprește datele exemplu' : 'Vezi cu date exemplu'}
      </Button>
      <Button variant="danger" icon={LuLogOut} onClick={onLogout} block>
        Deconectare
      </Button>
    </div>
  )
}

/** Cadrul dashboardului SRL: aceleași clase ca la PFA (`PfaShell`), cu meniul flotei. */
export function SrlShell({ company, onLogout, children }: SrlShellProps) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const desktop = useIsDesktop()
  const content = useRef<HTMLElement | null>(null)
  const { data: home } = useSrlHome()
  const alerts = home?.attention?.length ?? 0

  const active = activeSrlNavItem(pathname)
  const section = SRL_NAV.find((entry) => active && entry.items.includes(active))
  const isMenu = pathname === SRL_PATHS.menu
  const isAccount = SRL_ACCOUNT_PATHS.includes(pathname)

  useEffect(() => {
    if (desktop && isMenu) navigate(SRL_PATHS.home, { replace: true })
  }, [desktop, isMenu, navigate])

  // Conținutul derulează în `main`, nu în fereastră: fără reset, o pagină nouă s-ar deschide la jumătate.
  useEffect(() => {
    content.current?.scrollTo({ top: 0 })
  }, [pathname])

  useEffect(() => {
    const previous = document.title
    document.title = 'RIDElance — Dashboard SRL'
    return () => {
      document.title = previous
    }
  }, [])

  const [today] = useState(() => new Date().toLocaleDateString('ro-RO', { weekday: 'long', day: 'numeric', month: 'long' }))
  const title = isMenu ? 'Meniu' : isAccount ? 'Cont și preferințe' : (active?.label ?? 'Dashboard SRL')
  const isHome = pathname === SRL_PATHS.home
  const tabActive = (path: string) => active?.path === path
  const isTab = isMenu || SRL_MOBILE_TABS.some((tab) => tab.path === pathname)

  const goBack = () => {
    // `idx` e poziția în istoricul aplicației. La 0 pagina a fost deschisă direct și merge la meniu.
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) navigate(-1)
    else navigate(SRL_PATHS.menu)
  }

  return (
    <div className="p-shell">
      <aside className="p-side">
        <div className="p-side__brand">
          <Link to={SRL_PATHS.home} aria-label="Acasă">
            <img src={logo} alt="RIDElance" />
          </Link>
          <span className="p-side__plan">SRL</span>
        </div>
        <nav className="p-side__scroll" aria-label="Meniu principal">
          {SRL_NAV.map((entry) => (
            <div key={entry.id}>
              {entry.label && <div className="p-side__label">{entry.label}</div>}
              {entry.items.map((item) => (
                <NavLink key={item.id} item={item} active={active?.id === item.id} count={item.id === 'alerts' ? alerts : undefined} />
              ))}
            </div>
          ))}
        </nav>
        <div className="p-side__foot">
          {SRL_NAV_FOOTER.map((item) => (
            <NavLink key={item.id} item={item} active={active?.id === item.id} />
          ))}
          <CompanyCard company={company} onLogout={onLogout} active={isAccount} />
        </div>
      </aside>

      <div className="p-main">
        <header className="p-top">
          {!desktop && !isTab && <IconButton icon={LuChevronLeft} label="Înapoi" outline onClick={goBack} />}
          {!desktop && isHome ? (
            <img src={logo} alt="RIDElance" style={{ height: 22 }} />
          ) : (
            <nav className="p-crumbs" aria-label="Unde ești">
              {isHome ? (
                <span className="p-crumbs__day">{today}</span>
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
            {IS_SAMPLE && (
              <button type="button" className="p-samplepill" onClick={() => setSampleMode(false)} aria-label="Date exemplu. Oprește">
                <LuFlaskConical aria-hidden />
                <span>Date exemplu</span>
                <LuX aria-hidden />
              </button>
            )}
            <span className="p-desktop-only">
              <IconButton
                icon={IS_DARK_SKIN ? LuSun : LuMoon}
                label={IS_DARK_SKIN ? 'Temă deschisă' : 'Temă închisă'}
                outline
                onClick={() => setDashboardThemeMode(IS_DARK_SKIN ? 'light' : 'dark')}
              />
            </span>
            <QuickAdd compact={!desktop} />
            <IconButton icon={LuBell} label={alerts ? `Alerte: ${alerts}` : 'Alerte'} outline count={alerts} onClick={() => navigate(SRL_PATHS.alerts)} />
          </div>
        </header>
        <main ref={content} className="p-content">
          {isMenu && !desktop ? <MobileMenuPage alerts={alerts} onLogout={onLogout} /> : children}
        </main>
      </div>

      <nav className="p-tabbar" aria-label="Navigare">
        {SRL_MOBILE_TABS.map((tab) => {
          const Icon = tab.icon
          return (
            <Link key={tab.path} to={tab.path} aria-current={tabActive(tab.path) ? 'page' : undefined}>
              <Icon aria-hidden />
              {tab.label}
            </Link>
          )
        })}
        <Link to={SRL_PATHS.menu} aria-current={!SRL_MOBILE_TABS.some((tab) => tabActive(tab.path)) ? 'page' : undefined}>
          <LuLayoutGrid aria-hidden />
          Meniu
        </Link>
      </nav>
    </div>
  )
}
