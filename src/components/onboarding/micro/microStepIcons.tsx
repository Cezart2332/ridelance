import { LuCar, LuCircleCheck, LuFolder, LuIdCard, LuShieldCheck, LuUser } from 'react-icons/lu'

import type { Icon } from '../../dashboard/pfa-ui'
import type { MicroStepIcon } from '../microStepTypes'

/** Config-ul referă iconițele prin cheie, ca fișierele de date să nu importe componente. */
export const ICON_MAP: Record<MicroStepIcon, Icon> = {
  user: LuUser,
  idCard: LuIdCard,
  car: LuCar,
  shield: LuShieldCheck,
  checkCircle: LuCircleCheck,
  folder: LuFolder,
}
