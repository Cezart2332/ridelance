import type { IconType } from 'react-icons'
import {
  LuArrowUpRight,
  LuBriefcaseMedical,
  LuCar,
  LuCarTaxiFront,
  LuHeartPulse,
  LuHouse,
  LuLuggage,
  LuPiggyBank,
  LuPlane,
  LuShield,
  LuShieldPlus,
  LuTruck,
  LuWrench,
  LuHousePlus,
} from 'react-icons/lu'

import { INSURANCE_CATEGORIES as INSURANCE_LINKS, insuranceUrl } from '../../../insurance/insuranceCategories'
import { Page, PageHeader } from '../../pfa-ui'

const ICONS: Record<string, IconType> = {
  rca: LuCar,
  casco: LuShield,
  casco_econom: LuPiggyBank,
  home: LuHouse,
  pad: LuHousePlus,
  travel: LuPlane,
  malpraxis: LuBriefcaseMedical,
  breakdown: LuWrench,
  health: LuHeartPulse,
  accidents: LuShieldPlus,
  accidents_taxi: LuCarTaxiFront,
  accidents_traveler: LuLuggage,
  cmr: LuTruck,
}

/** Ce contează pentru un șofer vine primul; restul rămâne la un clic. */
const FOR_DRIVERS = ['rca', 'casco', 'accidents_taxi', 'breakdown']

/** Asigurări: oferte prin asigurari.ro, deschise în fila partenerului. */
export function InsurancePage() {
  const primary = INSURANCE_LINKS.filter((l) => FOR_DRIVERS.includes(l.slug)).sort((a, b) => FOR_DRIVERS.indexOf(a.slug) - FOR_DRIVERS.indexOf(b.slug))
  const rest = INSURANCE_LINKS.filter((l) => !FOR_DRIVERS.includes(l.slug))

  return (
    <Page>
      <PageHeader title="Asigurări" />
      <div className="p-section-label">Pentru mașină</div>
      <div className="p-tiles">
        {primary.map((link) => {
          const Icon = ICONS[link.slug] ?? LuShield
          return (
            <a key={link.slug} className="p-tile" href={insuranceUrl(link.slug)} target="_blank" rel="noopener noreferrer">
              <span className="p-tile__icon">
                <Icon aria-hidden />
              </span>
              <span className="p-tile__title">{link.label}</span>
              <span className="p-tile__text">{link.description}</span>
              <LuArrowUpRight className="p-tile__go" aria-hidden />
            </a>
          )
        })}
      </div>
      <div className="p-section-label">Alte asigurări</div>
      <div className="p-card" style={{ padding: 0 }}>
        <ul className="p-list">
          {rest.map((link) => {
            const Icon = ICONS[link.slug] ?? LuShield
            return (
              <li key={link.slug}>
                <a className="p-list__link" href={insuranceUrl(link.slug)} target="_blank" rel="noopener noreferrer">
                  <span className="p-item__icon">
                    <Icon aria-hidden />
                  </span>
                  <span className="p-item__main">
                    <span className="p-item__title">{link.label}</span>
                    <span className="p-item__sub p-ellipsis">{link.description}</span>
                  </span>
                  <LuArrowUpRight className="p-subtle" aria-hidden />
                </a>
              </li>
            )
          })}
        </ul>
      </div>
    </Page>
  )
}
