import type { IconType } from 'react-icons'
import {
  LuBandage,
  LuCar,
  LuCarTaxiFront,
  LuExternalLink,
  LuHeartPulse,
  LuHouse,
  LuHousePlus,
  LuLuggage,
  LuPiggyBank,
  LuPlane,
  LuShield,
  LuStethoscope,
  LuTruck,
  LuWrench,
} from 'react-icons/lu'

import { cx } from '../dashboard/pfa-ui'

const insuranceUrl = (slug: string) => `https://www.asigurari.ro/asigurare/${slug}/p/r1d3l@`

interface InsuranceLink {
  slug: string
  label: string
  description: string
  icon: IconType
}

const INSURANCE_LINKS: InsuranceLink[] = [
  {
    slug: 'rca',
    label: 'RCA',
    description: 'Asigurarea auto obligatorie de răspundere civilă.',
    icon: LuCar,
  },
  {
    slug: 'casco',
    label: 'CASCO',
    description: 'Asigurare auto facultativă cu acoperire completă.',
    icon: LuShield,
  },
  {
    slug: 'casco_econom',
    label: 'CASCO Econom',
    description: 'Varianta accesibilă a asigurării CASCO.',
    icon: LuPiggyBank,
  },
  {
    slug: 'home',
    label: 'Locuință',
    description: 'Asigurare facultativă pentru locuință și bunuri.',
    icon: LuHouse,
  },
  {
    slug: 'pad',
    label: 'PAD',
    description: 'Asigurarea obligatorie a locuinței împotriva dezastrelor.',
    icon: LuHousePlus,
  },
  {
    slug: 'travel',
    label: 'Călătorie',
    description: 'Asigurare de călătorie pentru vacanțe și deplasări.',
    icon: LuPlane,
  },
  {
    slug: 'malpraxis',
    label: 'Malpraxis',
    description: 'Asigurare de răspundere civilă profesională.',
    icon: LuStethoscope,
  },
  {
    slug: 'breakdown',
    label: 'Asistență rutieră',
    description: 'Ajutor rapid în caz de defecțiuni pe drum.',
    icon: LuWrench,
  },
  {
    slug: 'health',
    label: 'Sănătate',
    description: 'Asigurare privată de sănătate.',
    icon: LuHeartPulse,
  },
  {
    slug: 'accidents',
    label: 'Accidente persoane',
    description: 'Protecție financiară în caz de accidente.',
    icon: LuBandage,
  },
  {
    slug: 'accidents_taxi',
    label: 'Accidente taxi & ridesharing',
    description: 'Asigurare de accidente pentru șoferi și pasageri.',
    icon: LuCarTaxiFront,
  },
  {
    slug: 'accidents_traveler',
    label: 'Accidente călători',
    description: 'Asigurare de accidente pentru pasageri pe durata călătoriei.',
    icon: LuLuggage,
  },
  {
    slug: 'cmr',
    label: 'CMR',
    description: 'Asigurare pentru mărfurile transportate.',
    icon: LuTruck,
  },
]

interface InsuranceLinksGridProps {
  /** Carduri mai mici, pentru dashboard. */
  compact?: boolean
  /** Doar categoriile cu aceste slug-uri, în ordinea din catalog. Implicit: toate. */
  only?: readonly string[]
}

export function InsuranceLinksGrid({ compact = false, only }: InsuranceLinksGridProps) {
  const items = only ? INSURANCE_LINKS.filter((item) => only.includes(item.slug)) : INSURANCE_LINKS

  return (
    <div className={cx('p-insure', compact && 'p-insure--compact')}>
      {items.map(({ slug, label, description, icon: IconCmp }) => (
        <a key={slug} href={insuranceUrl(slug)} target="_blank" rel="noopener noreferrer" className="p-insure__card">
          <span className="p-insure__icon">
            <IconCmp aria-hidden />
          </span>
          <span className="p-insure__label">{label}</span>
          <span className="p-insure__text">{description}</span>
          <span className="p-insure__go">
            Vezi oferta pe asigurari.ro
            <LuExternalLink aria-hidden />
          </span>
        </a>
      ))}
    </div>
  )
}
