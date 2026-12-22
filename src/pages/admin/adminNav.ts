import {
  LuBadgePercent,
  LuBuilding2,
  LuCalendarDays,
  LuCar,
  LuHouse,
  LuMessagesSquare,
  LuReceipt,
  LuScale,
  LuShield,
  LuShoppingBag,
  LuTrophy,
  LuUsers,
  LuUsersRound,
  LuZap,
} from 'react-icons/lu'

import type { Icon } from '../../components/dashboard/pfa-ui'

/**
 * Meniul adminului. Din cele douăzeci de intrări de la început:
 *  - „Onboarding”, „Clienți PFA” (cu „Conturi / Fișe contabile / Declarații”), „SRL înrolate” și
 *    „Sarcini” erau patru drumuri spre aceiași oameni → „Clienți”, cu fișa unică a clientului;
 *  - „Rezumat”, „Cod TVA”, „ANAF”, „Reguli fiscale” și „Declarații” → „Contabilitate”, cu taburi;
 *  - „Notificări” → clopoțelul din bara de sus; sarcinile → „Acasă”.
 *
 * Adresele rămân în query string (`/admin?tab=…`): notificările, e-mailurile și modulul de
 * contabilitate construiesc legături așa. Id-urile vechi se citesc mai departe (`viewOf`).
 */

export type AdminView =
  | 'home'
  | 'clients'
  | 'messages'
  | 'accounting'
  | 'masini'
  | 'pagini_firme'
  | 'servicii'
  | 'asigurari'
  | 'eldrive'
  | 'facturare'
  | 'reduceri'
  | 'developer_rewards'
  | 'calendar'
  | 'echipa'
  | 'notificari'

export interface AdminNavItem {
  view: AdminView
  /** Valoarea lui `tab` din adresă. */
  tab: string
  label: string
  icon: Icon
}

export interface AdminNavSection {
  id: string
  label?: string
  items: AdminNavItem[]
}

/** Tabul modulului de contabilitate care e „lista de clienți”: duce în fișa unică a clientului. */
export const CLIENTS_TAB = 'clienti'

/** Taburile „Contabilitate”; id-urile sunt cele pe care le folosește modulul comun cu contabilul. */
export const ACCOUNTING_TABS = {
  today: 'contab_azi',
  pfa: CLIENTS_TAB,
  declarations: 'contab_declaratii',
  vat: 'contab_cod_tva',
  anaf: 'contab_anaf',
  rules: 'contab_reguli',
}

export const ACCOUNTING_HUB_TABS = [
  { value: ACCOUNTING_TABS.today, label: 'Rezumat', view: 'today' },
  { value: ACCOUNTING_TABS.declarations, label: 'Declarații', view: 'declarations' },
  { value: ACCOUNTING_TABS.vat, label: 'Cod TVA', view: 'vat' },
  { value: ACCOUNTING_TABS.anaf, label: 'ANAF', view: 'anaf' },
  { value: ACCOUNTING_TABS.rules, label: 'Reguli fiscale', view: 'rules' },
] as const

export const ADMIN_NAV: AdminNavSection[] = [
  {
    id: 'main',
    items: [
      { view: 'home', tab: 'overview', label: 'Acasă', icon: LuHouse },
      { view: 'clients', tab: CLIENTS_TAB, label: 'Clienți', icon: LuUsers },
      { view: 'messages', tab: 'chat', label: 'Mesaje', icon: LuMessagesSquare },
      { view: 'accounting', tab: ACCOUNTING_TABS.today, label: 'Contabilitate', icon: LuScale },
    ],
  },
  {
    id: 'commerce',
    label: 'Comercial',
    items: [
      { view: 'masini', tab: 'masini', label: 'Mașini', icon: LuCar },
      { view: 'pagini_firme', tab: 'pagini_firme', label: 'Pagini firme', icon: LuBuilding2 },
      { view: 'servicii', tab: 'servicii', label: 'Servicii', icon: LuShoppingBag },
      { view: 'asigurari', tab: 'asigurari', label: 'Asigurări', icon: LuShield },
      { view: 'eldrive', tab: 'eldrive', label: 'Eldrive', icon: LuZap },
    ],
  },
  {
    id: 'finance',
    label: 'Finanțe',
    items: [
      { view: 'facturare', tab: 'facturare', label: 'Facturi', icon: LuReceipt },
      { view: 'reduceri', tab: 'reduceri', label: 'Reduceri', icon: LuBadgePercent },
      { view: 'developer_rewards', tab: 'developer_rewards', label: 'Developer Rewards', icon: LuTrophy },
    ],
  },
  {
    id: 'team',
    label: 'Echipă',
    items: [
      { view: 'calendar', tab: 'calendar', label: 'Calendar birou', icon: LuCalendarDays },
      { view: 'echipa', tab: 'contabili', label: 'Echipă', icon: LuUsersRound },
    ],
  },
]

export const ADMIN_NAV_ITEMS = ADMIN_NAV.flatMap((section) => section.items)

/** Telefon: patru taburi jos, restul în „Meniu”. */
export const ADMIN_MOBILE_TABS: AdminView[] = ['home', 'clients', 'messages', 'accounting']

/** `tab` din adresă → ecranul. Id-urile vechi duc în locul nou. */
export function viewOf(tab: string | null): AdminView {
  switch (tab) {
    case null:
    case '':
    case 'overview':
    case 'sarcini':
      return 'home'
    case CLIENTS_TAB:
    case 'pfa':
    case 'pfa_inrolate':
    case 'srl_inrolate':
    case 'contab_pfa':
      return 'clients'
    case 'chat':
    case 'mesaje':
      return 'messages'
    case 'contabili':
    case 'echipa':
      return 'echipa'
    case 'meniu':
      return 'home'
  }
  if (tab.startsWith('contab_')) return 'accounting'
  return (ADMIN_NAV_ITEMS.find((item) => item.tab === tab)?.view ?? (tab === 'notificari' ? 'notificari' : 'home')) as AdminView
}

export const navItemOf = (view: AdminView) => ADMIN_NAV_ITEMS.find((item) => item.view === view)
