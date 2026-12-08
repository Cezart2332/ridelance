import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import type { IconType } from 'react-icons'
import { LuChevronRight, LuLogOut } from 'react-icons/lu'

import { cx } from '../pfa-ui'
import type { DashboardNavConfig, NavEntry, NavGroupEntry, NavLeaf } from '../../../config/dashboardNav'

/**
 * Meniul de pe telefon: o pagină cu tot ce are dashboardul, nu un sertar cu lista din sidebar.
 * Categoriile apar ca grile de iconițe, iar ce ține de cont stă dedesubt, ca listă. Structura vine
 * integral din config: aceeași pagină servește PFA-ul și SRL-ul.
 */
interface MobileMenuProps {
  nav: DashboardNavConfig
  onLogout?: () => void
  /** Identitatea contului, dacă dashboardul o are (SRL-ul își arată firma). */
  header?: ReactNode
}

export function MobileMenu({ nav, onLogout, header }: MobileMenuProps) {
  const navigate = useNavigate()
  const tabPaths = new Set(nav.mobileTabs.map((tab) => tab.path))

  const groups = nav.entries.filter((entry): entry is NavGroupEntry => entry.kind === 'group')
  // Linkurile de nivel unu care nu sunt deja în bara de jos, apoi cele din subsol.
  const links = [...nav.entries, ...(nav.bottomEntries ?? [])].filter(
    (entry): entry is Extract<NavEntry, { kind: 'link' }> => entry.kind === 'link' && !tabPaths.has(entry.path),
  )

  const iconFor = (path: string, fallback: IconType) => nav.leafIcons?.[path] ?? fallback

  return (
    <div className="p-dmenu">
      {header && <div>{header}</div>}

      {groups.map((group) => (
        <section key={group.id} aria-labelledby={`menu-${group.id}`}>
          <h2 id={`menu-${group.id}`} className="p-dmenu__label">
            {group.label}
          </h2>
          <div className="p-dmenu__tiles">
            {group.children.map((leaf) => (
              <MenuTile key={leaf.id} leaf={leaf} icon={iconFor(leaf.path, group.icon)} onClick={() => navigate(leaf.path)} />
            ))}
          </div>
        </section>
      ))}

      {(links.length > 0 || onLogout) && (
        <section aria-label="Cont și ajutor">
          <h2 className="p-dmenu__label">Cont și ajutor</h2>
          <div className="p-dmenu__rows">
            {links.map((link) => (
              <MenuRow
                key={link.id}
                label={link.label}
                hint={link.hint}
                icon={iconFor(link.path, link.icon)}
                onClick={() => navigate(link.path)}
              />
            ))}
            {onLogout && <MenuRow label="Deconectare" icon={LuLogOut} tone="danger" onClick={onLogout} />}
          </div>
        </section>
      )}
    </div>
  )
}

function MenuTile({ leaf, icon: Icon, onClick }: { leaf: NavLeaf; icon: IconType; onClick: () => void }) {
  return (
    <button type="button" className="p-dmenu__tile" onClick={onClick}>
      <span className="p-dmenu__tile-icon">
        <Icon aria-hidden />
      </span>
      <span className="p-dmenu__tile-label">{leaf.label}</span>
      {leaf.badge === 'coming-soon' && <span className="p-dmenu__soon">În curând</span>}
    </button>
  )
}

function MenuRow({
  label,
  hint,
  icon: Icon,
  tone = 'default',
  onClick,
}: {
  label: string
  hint?: string
  icon: IconType
  tone?: 'default' | 'danger'
  onClick: () => void
}) {
  return (
    <button type="button" className={cx('p-dmenu__row', tone === 'danger' && 'is-danger')} onClick={onClick}>
      <span className="p-dmenu__row-icon">
        <Icon aria-hidden />
      </span>
      <span className="p-dmenu__row-text">
        <strong>{label}</strong>
        {hint && <small className="p-ellipsis">{hint}</small>}
      </span>
      {tone !== 'danger' && <LuChevronRight aria-hidden className="p-dmenu__row-chev" />}
    </button>
  )
}
