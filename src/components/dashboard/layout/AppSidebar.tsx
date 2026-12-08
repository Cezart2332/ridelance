import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link as RouterLink, useLocation } from 'react-router-dom'
import { LuChevronDown, LuLogOut } from 'react-icons/lu'

import {
  findActiveGroupId,
  findActiveLeaf,
  type DashboardNavConfig,
  type NavEntry,
  type NavLeaf,
} from '../../../config/dashboardNav'
import lightLogo from '../../../assets/logo.svg'
import darkLogo from '../../../assets/logo-on-dark.svg'
import { IS_DARK_SKIN } from '../dashboardSkin'
import { cx } from '../pfa-ui'

const logo = IS_DARK_SKIN ? darkLogo : lightLogo

interface AppSidebarProps {
  /** Meniul de randat. Sidebar-ul nu cunoaște niciun dashboard anume. */
  nav: DashboardNavConfig
  onLogout?: () => void
  /** Bloc opțional deasupra deconectării — identitatea contului (SRL-ul pune firma, spec §2.1). */
  footer?: ReactNode
}

function readStoredOpenGroups(storageKey: string): string[] {
  try {
    const raw = window.localStorage.getItem(storageKey)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : []
  } catch {
    // localStorage indisponibil (mod privat, cotă plină) — meniul funcționează și fără memorie.
    return []
  }
}

function persistOpenGroups(storageKey: string, ids: string[]) {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(ids))
  } catch {
    /* pierderea preferinței de expand nu merită să rupă navigarea */
  }
}

function ComingSoonBadge() {
  return <span className="p-dnav__soon">În curând</span>
}

function SubPageLink({ leaf, isActive }: { leaf: NavLeaf; isActive: boolean }) {
  return (
    <li>
      <RouterLink to={leaf.path} className="p-nav p-dnav__sub" aria-current={isActive ? 'page' : undefined}>
        <span className="p-ellipsis">{leaf.label}</span>
        {leaf.badge === 'coming-soon' && <ComingSoonBadge />}
      </RouterLink>
    </li>
  )
}

function TopLevelLink({ entry, isActive }: { entry: Extract<NavEntry, { kind: 'link' }>; isActive: boolean }) {
  const Icon = entry.icon
  return (
    <li>
      <RouterLink to={entry.path} className="p-nav" aria-current={isActive ? 'page' : undefined}>
        <Icon aria-hidden />
        <span className="p-ellipsis">{entry.label}</span>
      </RouterLink>
    </li>
  )
}

function NavGroup({
  entry,
  isExpanded,
  containsActiveRoute,
  activeLeafPath,
  onToggle,
}: {
  entry: Extract<NavEntry, { kind: 'group' }>
  isExpanded: boolean
  containsActiveRoute: boolean
  activeLeafPath?: string
  onToggle: () => void
}) {
  const Icon = entry.icon
  const listId = `nav-group-${entry.id}`

  return (
    <li>
      <button
        type="button"
        className={cx('p-nav p-dnav__group', containsActiveRoute && 'is-active')}
        onClick={onToggle}
        aria-expanded={isExpanded}
        aria-controls={listId}
      >
        <Icon aria-hidden />
        <span className="p-ellipsis" style={{ flex: 1 }}>
          {entry.label}
        </span>
        <LuChevronDown aria-hidden className={cx('p-dnav__chev', !isExpanded && 'is-closed')} />
      </button>

      {isExpanded && (
        <ul id={listId} className="p-dnav__children">
          {entry.children.map((child) => (
            <SubPageLink key={child.id} leaf={child} isActive={activeLeafPath === child.path} />
          ))}
        </ul>
      )}
    </li>
  )
}

/** Sidebar-ul dashboardurilor de business. Pe telefon nu se randează: acolo meniul e o pagină. */
export default function AppSidebar({ nav, onLogout, footer }: AppSidebarProps) {
  const { pathname } = useLocation()

  const activeGroupId = useMemo(() => findActiveGroupId(nav, pathname), [nav, pathname])
  const activeLeafPath = useMemo(() => findActiveLeaf(nav, pathname)?.path, [nav, pathname])
  const [openGroups, setOpenGroups] = useState<string[]>(() => readStoredOpenGroups(nav.storageKey))

  useEffect(() => {
    persistOpenGroups(nav.storageKey, openGroups)
  }, [nav.storageKey, openGroups])

  /**
   * Categoriile închise manual **cât timp** conțin ruta curentă. Categoria activă se deschide
   * singură, dar închiderea ei trebuie să funcționeze. `key` e categoria activă la închidere:
   * când navighezi în altă categorie, lista se golește de la sine.
   */
  const [collapsed, setCollapsed] = useState<{ key: string; ids: string[] }>({ key: '', ids: [] })
  const activeKey = activeGroupId ?? ''
  const collapsedIds = collapsed.key === activeKey ? collapsed.ids : []

  const isGroupExpanded = useCallback(
    (id: string) => {
      if (collapsedIds.includes(id)) return false
      return id === activeGroupId || openGroups.includes(id)
    },
    [activeGroupId, collapsedIds, openGroups],
  )

  const toggleGroup = useCallback(
    (id: string) => {
      if (id === activeGroupId) {
        setCollapsed((prev) => {
          const ids = prev.key === activeKey ? prev.ids : []
          return { key: activeKey, ids: ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id] }
        })
        return
      }
      setOpenGroups((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]))
    },
    [activeGroupId, activeKey],
  )

  const navHeadingId = `${nav.ownerType.toLowerCase()}-nav-heading`

  return (
    <aside className="p-side p-dside">
      <div className="p-side__brand">
        <RouterLink to={nav.root} aria-label="Acasă">
          <img src={logo} alt="RIDElance" />
        </RouterLink>
      </div>

      <nav className="p-side__scroll" aria-label="Meniu principal">
        <h2 id={navHeadingId} className="p-side__label">
          {nav.menuLabel}
        </h2>
        <ul aria-labelledby={navHeadingId} className="p-dnav">
          {nav.entries.map((entry) => {
            if (entry.kind === 'separator') {
              return (
                <li key={entry.id} aria-hidden>
                  <hr className="p-dnav__sep" />
                </li>
              )
            }
            // Deconectarea stă în subsolul fix, nu în lista de navigare.
            if (entry.kind === 'action') return null
            if (entry.kind === 'group') {
              return (
                <NavGroup
                  key={entry.id}
                  entry={entry}
                  isExpanded={isGroupExpanded(entry.id)}
                  containsActiveRoute={activeGroupId === entry.id}
                  activeLeafPath={activeLeafPath}
                  onToggle={() => toggleGroup(entry.id)}
                />
              )
            }
            return <TopLevelLink key={entry.id} entry={entry} isActive={activeLeafPath === entry.path} />
          })}
        </ul>
      </nav>

      <div className="p-side__foot p-dside__foot">
        {nav.bottomEntries && nav.bottomEntries.length > 0 && (
          // Landmark propriu: Setările sunt tot navigație, doar că nu stau în lista principală.
          <nav aria-label="Meniu secundar">
            <ul className="p-dnav">
              {nav.bottomEntries.map((entry) =>
                entry.kind === 'link' ? (
                  <TopLevelLink key={entry.id} entry={entry} isActive={activeLeafPath === entry.path} />
                ) : null,
              )}
            </ul>
          </nav>
        )}
        {footer}
        <button type="button" className="p-nav p-nav--danger" onClick={onLogout}>
          <LuLogOut aria-hidden />
          Deconectare
        </button>
      </div>
    </aside>
  )
}
