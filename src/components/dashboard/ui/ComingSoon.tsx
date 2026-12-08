import type { ReactNode } from 'react'
import { LuHourglass } from 'react-icons/lu'

export type ComingSoonProps = {
  title: string
  description: string
  /** Ce va putea face pagina. Enumerarea rămâne scurtă — e o promisiune, nu o specificație. */
  upcoming?: string[]
  icon?: ReactNode
}

/**
 * Ecranul unic pentru paginile care există ca rută, dar nu încă și ca funcționalitate.
 * Ruta e navigabilă, item-ul rămâne în meniu, iar pagina nu face niciun fetch (spec §11).
 */
export function ComingSoon({ title, description, upcoming, icon }: ComingSoonProps) {
  return (
    <div className="p-d-soon">
      <section className="p-d-soon__card">
        <span className="p-d-soon__icon">{icon ?? <LuHourglass />}</span>
        <h2 className="p-d-soon__title">{title}</h2>
        <p className="p-d-soon__desc">{description}</p>
        {upcoming && upcoming.length > 0 && (
          <ul className="p-d-soon__list">
            {upcoming.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
