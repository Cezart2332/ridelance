import { LuChevronDown, LuChevronRight, LuPlus } from 'react-icons/lu'
import { useLocation, useNavigate } from 'react-router-dom'

import type { QuickActionsMenu } from '../../../config/dashboardNav'
import { Button, IconButton, Popover, Sheet, cx, useIsDesktop, useMenu } from '../pfa-ui'

/**
 * Butonul „+” din antet, cu acțiunile rapide ale dashboardului.
 *
 * Fiecare acțiune duce la pagina care o face și îi cere, prin adresă, să deschidă formularul
 * (`?actiune=…`, vezi `useQuickActionIntent`). Meniul nu are formulare proprii.
 *
 * Pe desktop meniul se deschide sub buton; pe telefon urcă de jos, ca foaia de acțiuni a unei aplicații.
 */
export function QuickActionsButton({ menu }: { menu: QuickActionsMenu }) {
  const isMdUp = useIsDesktop()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const state = useMenu()

  const HeaderIcon = menu.icon

  const content = (
    <div className="p-quick">
      <div className="p-quick__head">
        <span className="p-quick__icon">
          <HeaderIcon aria-hidden />
        </span>
        <span className="p-quick__who">
          <strong>{menu.title}</strong>
          <small>{menu.subtitle}</small>
        </span>
        <span className="p-quick__count">{menu.items.length} acțiuni</span>
      </div>

      <h2 className="p-quick__title">Acțiuni rapide</h2>

      <ul className="p-quick__list">
        {menu.items.map((item) => {
          const Icon = item.icon
          return (
            <li key={item.id}>
              <button
                type="button"
                className="p-quick__item"
                onClick={() => {
                  state.close()
                  navigate(item.to(pathname))
                }}
              >
                <span className={cx('p-quick__item-icon', item.primary && 'is-primary')}>
                  <Icon aria-hidden />
                </span>
                <span className="p-quick__item-text">
                  <span className="p-quick__item-label">
                    <strong>{item.label}</strong>
                    {item.primary && <span className="p-quick__main">Principală</span>}
                  </span>
                  <small>{item.hint}</small>
                </span>
                <LuChevronRight aria-hidden className="p-quick__chev" />
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )

  return (
    <>
      {isMdUp ? (
        <Button
          variant="primary"
          icon={LuPlus}
          onClick={state.toggle}
          aria-haspopup="true"
          aria-expanded={state.open}
          iconRight={LuChevronDown}
          className={cx('p-quick__trigger', state.open && 'is-open')}
        >
          Adaugă
        </Button>
      ) : (
        <IconButton icon={LuPlus} label="Acțiuni rapide" className="p-quick__fab" onClick={state.toggle} aria-haspopup="true" aria-expanded={state.open} />
      )}

      {isMdUp ? (
        <Popover anchor={state.anchor} onClose={state.close} width={400} label={menu.title}>
          {content}
        </Popover>
      ) : (
        <Sheet open={state.open} onClose={state.close} side="bottom" label="Acțiuni rapide" className="p-quick__sheet">
          {content}
        </Sheet>
      )}
    </>
  )
}
