import { useState, type ReactNode } from 'react'
import { LuEllipsis } from 'react-icons/lu'

import { IconButton, Popover } from '../dashboard/pfa-ui'

export interface ActionMenuItem {
  key: string
  label: string
  onClick: () => void
  /** Acțiune distructivă: text roșu. Nu buton roșu — culoarea marchează, nu strigă. */
  destructive?: boolean
  disabled?: boolean
  icon?: ReactNode
  /** Linie de separare deasupra acestui element. */
  dividerBefore?: boolean
}

/**
 * Dropdown-ul „⋯". Ține acțiunile secundare în afara ecranului până sunt cerute, ca pe rând să
 * rămână un singur lucru de citit.
 */
export function ActionMenu({ items, label = 'Mai multe acțiuni' }: { items: ActionMenuItem[]; label?: string; size?: 'small' | 'medium' }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)

  if (items.length === 0) return null

  return (
    <>
      <IconButton icon={LuEllipsis} label={label} title={label} size="sm" onClick={(e) => setAnchor(anchor ? null : e.currentTarget)} />
      <Popover anchor={anchor} onClose={() => setAnchor(null)} label={label}>
        {items.map((item) => (
          <div key={item.key}>
            {item.dividerBefore && <hr className="p-menu-sep" />}
            <button
              type="button"
              role="menuitem"
              className="p-menu-item"
              disabled={item.disabled}
              style={item.destructive ? { color: 'var(--neg)' } : undefined}
              onClick={() => {
                setAnchor(null)
                item.onClick()
              }}
            >
              {item.icon}
              <span style={{ minWidth: 0 }}>{item.label}</span>
            </button>
          </div>
        ))}
      </Popover>
    </>
  )
}
