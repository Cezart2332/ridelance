import { useEffect, useRef, type ReactNode } from 'react'

import { useMediaQuery } from '../dashboard/pfa-ui'
import './onboarding.css'

/**
 * Acțiunea principală a unui panou. Pe telefon se lipește de marginea de jos, ca să rămână în
 * treimea inferioară a ecranului — acolo ajunge degetul mare fără să muți mâna.
 */
export function PanelActions({ children }: { children: ReactNode }) {
  const isMobile = useMediaQuery('(max-width: 899.95px)')

  if (!isMobile) return <div className="o-actions">{children}</div>

  return (
    <>
      {/* Spacer, ca bara fixată să nu acopere ultimul câmp din formular. */}
      <div className="o-actions__spacer" />
      <div className="o-actions o-actions--fixed">{children}</div>
    </>
  )
}

/**
 * Cardul standard din zona de conținut. Un singur tratament, folosit de toate panourile.
 * Nu are subtitlu: dacă un card are nevoie de o explicație ca să se înțeleagă, titlul lui
 * e greșit.
 */
export function PanelCard({ title, action, children }: { title?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="o-pcard">
      {title && (
        <div className="o-pcard__head">
          <h2 className="o-pcard__title">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

/**
 * Antetul unui pas: titlul, atât. Primește focus la fiecare schimbare de pas, ca cititorul de
 * ecran să anunțe unde a ajuns userul (spec §10).
 */
export function PanelHeading({ title }: { title: string }) {
  const ref = useRef<HTMLHeadingElement | null>(null)

  useEffect(() => {
    ref.current?.focus()
  }, [title])

  return (
    <h1 ref={ref} tabIndex={-1} className="o-heading">
      {title}
    </h1>
  )
}
