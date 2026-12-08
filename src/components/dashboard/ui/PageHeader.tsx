import type { ReactNode } from 'react'

import { cx } from '../pfa-ui'

export interface PageHeaderProps {
  title: string
  subtitle?: string
  /** Butoane / toggle-uri aliniate dreapta. */
  actions?: ReactNode
  /**
   * Titlul rămâne și pe telefon. Implicit dispare acolo: antetul aplicației scrie deja numele
   * paginii. Rămâne doar unde spune altceva decât antetul — pe pagina unei mașini, titlul e mașina.
   */
  keepTitleOnMobile?: boolean
  /** Acțiunile se văd și pe telefon. Fals unde meniul „+” din antet face deja același lucru. */
  actionsOnMobile?: boolean
}

/** Antetul unei secțiuni. Aceeași greutate și aceeași spațiere pe toate paginile. */
export function PageHeader({ title, subtitle, actions, keepTitleOnMobile = false, actionsOnMobile = true }: PageHeaderProps) {
  const mobileActions = Boolean(actions) && actionsOnMobile

  return (
    <header
      className={cx(
        'p-d-head',
        keepTitleOnMobile && 'p-d-head--keep',
        // Pe telefon, fără titlu și fără acțiuni, antetul nu mai are ce arăta.
        !keepTitleOnMobile && !mobileActions && 'p-d-head--desk',
      )}
    >
      <div className="p-d-head__text">
        <h1 className="p-d-head__title">{title}</h1>
        {subtitle && <p className="p-d-head__sub">{subtitle}</p>}
      </div>
      {actions && <div className={cx('p-d-head__actions', !actionsOnMobile && 'p-d-head__actions--desk')}>{actions}</div>}
    </header>
  )
}

export default PageHeader
