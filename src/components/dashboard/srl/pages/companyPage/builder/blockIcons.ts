import type { IconType } from 'react-icons'
import {
  LuBadgeCheck, LuBanknote, LuCar, LuChartNoAxesColumn, LuCircleHelp, LuClock, LuFileText, LuImages,
  LuLayoutTemplate, LuListOrdered, LuMapPin, LuMegaphone, LuMessageCircle, LuPhone, LuQuote,
} from 'react-icons/lu'

import type { CompanyPageBlockType } from '../../../../../../services/company.service'

export const BLOCK_ICONS: Record<CompanyPageBlockType, IconType> = {
  hero: LuLayoutTemplate,
  despre: LuMessageCircle,
  avantaje: LuBadgeCheck,
  flota: LuCar,
  program: LuClock,
  intrebari: LuCircleHelp,
  locatie: LuMapPin,
  contact: LuPhone,
  text: LuFileText,
  galerie: LuImages,
  cifre: LuChartNoAxesColumn,
  pasi: LuListOrdered,
  recenzii: LuQuote,
  tarife: LuBanknote,
  banner: LuMegaphone,
}
