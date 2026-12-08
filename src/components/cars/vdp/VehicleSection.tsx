import { type ReactNode } from 'react'

/**
 * O secțiune din coloana stângă: titlu, conținut, linie. Ritmul vertical al paginii vine din
 * faptul că toate secțiunile trec pe aici.
 */
interface VehicleSectionProps {
  /** Ancora pentru bara de secțiuni. */
  id: string
  title: string
  /** Ultima secțiune nu are linie dedesubt. */
  last?: boolean
  children: ReactNode
}

export function VehicleSection({ id, title, last = false, children }: VehicleSectionProps) {
  return (
    <section id={id} className="s-vdp__section">
      <h2 className="s-vdp__h2">{title}</h2>
      {children}
      {!last && <hr className="s-vdp__rule" />}
    </section>
  )
}
