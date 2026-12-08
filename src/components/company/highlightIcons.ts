import type { IconType } from 'react-icons'
import {
  MdBolt,
  MdBuild,
  MdCheckCircle,
  MdDirectionsCarFilled,
  MdMap,
  MdPhone,
  MdSchedule,
  MdStar,
  MdVerifiedUser,
  MdWallet,
} from 'react-icons/md'

import type { HighlightIconKey } from '../../services/company.service'

/**
 * Iconițele pentru avantajele de pe mini-site.
 *
 * Lista e închisă și e dublată pe server, în `CompanyPageIcons.Allowed` — cele două trebuie
 * ținute sincronizate. O cheie adăugată doar aici nu poate fi salvată niciodată; una adăugată
 * doar pe server ajunge pe pagină ca bifă.
 */
export const HIGHLIGHT_ICONS: Record<HighlightIconKey, IconType> = {
  check: MdCheckCircle,
  shield: MdVerifiedUser,
  clock: MdSchedule,
  wallet: MdWallet,
  car: MdDirectionsCarFilled,
  phone: MdPhone,
  star: MdStar,
  wrench: MdBuild,
  map: MdMap,
  bolt: MdBolt,
}

/** Cheile în ordinea în care se arată în editor. */
export const HIGHLIGHT_ICON_KEYS = Object.keys(HIGHLIGHT_ICONS) as HighlightIconKey[]

export function highlightIcon(key: string): IconType {
  return HIGHLIGHT_ICONS[key as HighlightIconKey] ?? MdCheckCircle
}
