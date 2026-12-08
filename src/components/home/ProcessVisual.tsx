import type { CSSProperties } from 'react'
import type { IconType } from 'react-icons'
import {
  MdAssignment,
  MdBusiness,
  MdCalculate,
  MdDashboard,
  MdDirectionsCar,
  MdLockOpen,
  MdNoCrash,
  MdPublic,
  MdReceiptLong,
  MdSettings,
} from 'react-icons/md'

/**
 * Tot procesul, ca o orbită: zece pași împrăștiați pe arce concentrice. Pozițiile sunt în
 * procente din zona desenului — `x`/`y` pe ecran lat, `mx`/`my` pe telefon, unde zona e înaltă.
 */
interface ProcessItem {
  label: string
  icon: IconType
  x: number
  y: number
  mx: number
  my: number
}

const ITEMS: ProcessItem[] = [
  { label: 'Deschidere PFA', icon: MdBusiness, x: 18, y: 55, mx: 20, my: 15 },
  { label: 'Autorizații ARR', icon: MdAssignment, x: 28, y: 35, mx: 75, my: 20 },
  { label: 'TVA intracomunitar', icon: MdPublic, x: 40, y: 20, mx: 25, my: 35 },
  { label: 'Deschidere conturi Fleet Uber si Bolt', icon: MdDirectionsCar, x: 52, y: 15, mx: 80, my: 40 },
  { label: 'Gestionare conturi Fleet', icon: MdSettings, x: 65, y: 20, mx: 20, my: 55 },
  { label: 'Deschidere si management cont SPV', icon: MdLockOpen, x: 77, y: 35, mx: 75, my: 60 },
  { label: 'Trimiterea facturilor asociate fiecarei curse, direct in SPV', icon: MdReceiptLong, x: 87, y: 55, mx: 25, my: 75 },
  { label: 'Contabilitate completă pentru PFA', icon: MdCalculate, x: 35, y: 65, mx: 80, my: 80 },
  { label: 'Dashboard pentru încărcarea cheltuielilor și documentelor', icon: MdDashboard, x: 52, y: 60, mx: 30, my: 90 },
  { label: 'Acces la mașini de închiriat', icon: MdNoCrash, x: 70, y: 65, mx: 75, my: 95 },
]

export function ProcessVisual() {
  return (
    <section className="s-orbit">
      <div className="s-container">
        <div className="s-orbit__head">
          <h2 className="s-orbit__title">Tot procesul, intr-un singur loc</h2>
          <p className="s-orbit__lede">Acoperim pasii esentiali, de la inceput pana la activitate</p>
        </div>

        <div className="s-orbit__stage">
          <div className="s-orbit__rings" aria-hidden>
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <span key={i} style={{ '--i': i } as CSSProperties} />
            ))}
          </div>

          <ul className="s-orbit__items">
            {ITEMS.map(({ label, icon: IconCmp, x, y, mx, my }) => (
              <li key={label} style={{ '--x': `${x}%`, '--y': `${y}%`, '--mx': `${mx}%`, '--my': `${my}%` } as CSSProperties}>
                <span className="s-orbit__icon">
                  <IconCmp aria-hidden />
                </span>
                <span className="s-orbit__label">{label}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
