import type { ReactNode } from 'react'

import { cx } from '../dashboard/pfa-ui'

/**
 * Un bloc de conținut: titlu, o acțiune opțională, conținut.
 *
 * `flush` scoate padding-ul de pe conținut, pentru liste care merg cap la cap (rândurile își
 * pun singure padding-ul). `bare` scoate cu totul cardul, ca să nu ajungem cu card în card
 * atunci când secțiunea stă deja într-o suprafață.
 */
export function Section({ title, action, children, flush = false, bare = false }: { title?: string; action?: ReactNode; children: ReactNode; flush?: boolean; bare?: boolean }) {
  return (
    <section className={cx('p-asec', bare && 'p-asec--bare', flush && 'p-asec--flush', !title && 'p-asec--untitled')}>
      {title && (
        <div className="p-asec__head">
          <h2>{title}</h2>
          {action}
        </div>
      )}
      <div className="p-asec__body">{children}</div>
    </section>
  )
}
