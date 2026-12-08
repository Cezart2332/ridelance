import type { ReactNode } from 'react'

import { cx } from '../pfa-ui'

export interface PanelProps {
  title?: string
  subtitle?: string
  /** Colțul din dreapta sus — buton, chip, toggle. */
  action?: ReactNode
  /** Conținutul umple pe verticală tot spațiul rămas (grafice, liste cu scroll intern). */
  fill?: boolean
  /** Padding mai mic, pentru panouri dense sau nested. */
  dense?: boolean
  children: ReactNode
}

/**
 * Cardul standard al dashboardului. Umple celula de grilă (`height: 100%`), dar nu coboară
 * niciodată sub conținut (`min-height: fit-content`) — într-o coloană flex, fără asta, tabelul
 * dinăuntru curgea peste panoul următor.
 */
export function Panel({ title, subtitle, action, fill, dense, children }: PanelProps) {
  return (
    <section className={cx('p-d-panel', dense && 'p-d-panel--dense')}>
      {(title || action) && (
        <div className="p-d-panel__head">
          <div className="p-d-panel__titles">
            {title && <h2 className="p-d-panel__title">{title}</h2>}
            {subtitle && <p className="p-d-panel__sub">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      <div className={cx('p-d-panel__body', fill && 'p-d-panel__body--fill')}>{children}</div>
    </section>
  )
}

export default Panel
