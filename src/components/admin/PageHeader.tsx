import type { ReactNode } from 'react'
import { LuArrowLeft } from 'react-icons/lu'

import { Button } from '../dashboard/pfa-ui'
import { ActionMenu, type ActionMenuItem } from './ActionMenu'

/**
 * Antetul unei pagini de detaliu: unde ești, cine e clientul, ce poți face.
 *
 * O singură acțiune primară vizibilă. Restul intră în „⋯" — o bară de șase butoane cu aceeași
 * greutate nu spune care e lucrul de făcut acum.
 */
export function PageHeader({
  backLabel,
  onBack,
  avatarText,
  title,
  /** O singură linie de identificatori, separați prin `·`. Lipsurile intră ca text estompat. */
  subtitle,
  primaryAction,
  menuItems = [],
  status,
  /** Butoane secundare lângă acțiunea primară (ex. reîmprospătare). */
  extraActions,
}: {
  backLabel: string
  onBack: () => void
  avatarText: string
  title: string
  subtitle: ReactNode
  primaryAction?: { label: string; onClick: () => void; disabled?: boolean }
  menuItems?: ActionMenuItem[]
  status?: ReactNode
  extraActions?: ReactNode
}) {
  return (
    <div className="p-dhead">
      <button type="button" className="p-dhead__back" onClick={onBack}>
        <LuArrowLeft aria-hidden />
        {backLabel}
      </button>

      <div className="p-dhead__row">
        <span className="p-dhead__avatar">{avatarText}</span>

        <div className="p-dhead__title">
          <div>
            <h1>{title}</h1>
            {status}
          </div>
          <p>{subtitle}</p>
        </div>

        <div className="p-dhead__actions">
          {extraActions}
          {primaryAction && (
            <Button variant="primary" onClick={primaryAction.onClick} disabled={primaryAction.disabled}>
              {primaryAction.label}
            </Button>
          )}
          <ActionMenu items={menuItems} />
        </div>
      </div>
    </div>
  )
}
