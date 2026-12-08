import type { IconType } from 'react-icons'
import {
  LuBuilding2,
  LuCalendarCheck,
  LuCar,
  LuFilePenLine,
  LuFileUp,
  LuFolder,
  LuGift,
  LuGlobe,
  LuHeadset,
  LuHouse,
  LuLandmark,
  LuLayoutGrid,
  LuLink,
  LuMegaphone,
  LuReceipt,
  LuSettings,
  LuUserPlus,
  LuWrench,
} from 'react-icons/lu'

import { IS_NATIVE_APP } from '../native/platform'
import { withIntent, type DashboardNavConfig, type NavEntry, type QuickActionsMenu } from './dashboardNav'

/**
 * Navigația Dashboard-ului SRL. Aceleași reguli ca la PFA (`pfaNavigation.ts`): fișierul e
 * doar date, iar layout-ul le randează fără să știe ce dashboard servește.
 *
 * Structura urmează spec §2.1. Itemii ale căror pagini încă nu există poartă
 * `badge: 'coming-soon'` și randează `ComingSoon` — spec-ul le presupunea construite (vezi
 * `NOTES-srl-restructure.md` §6.1), dar un meniu care ascunde faptul că pagina e goală e mai
 * rău decât unul care o spune.
 */

/**
 * Rădăcina rutelor SRL.
 *
 * Spec-ul §1.1 cerea `/dashboard/srl/*`, dar `/dashboard` e deja ocupat de un redirect public
 * către `/demo` (`components/layout/AppLayout.tsx`), iar dashboard-ul PFA stă pe `/app/dashboard`.
 * Paritatea reală cere prefixul `/app`. Vezi `NOTES-srl-restructure.md` §6.2.
 */
export const SRL_ROOT = '/app/dashboard-srl'

/** Ruta de dinainte de mutarea sub `/app`. Rămâne ca redirect — sesiuni deschise, linkuri trimise. */
export const SRL_LEGACY_ROOT = '/poster'

/**
 * Segmentul de dinainte de redenumirea „Contabilitate" → „Financiar". Rămâne ca redirect, ca
 * linkurile deja salvate în bara de adrese să nu ducă în gol.
 */
export const SRL_LEGACY_ACCOUNTING_SEGMENT = 'contabilitate'

const at = (segment: string) => `${SRL_ROOT}/${segment}`

export const SRL_PATHS = {
  home: SRL_ROOT,

  // ── Flotă ──
  cars: at('masini'),
  addCar: at('masini/adauga'),
  /** Pagina unei mașini. `:carId` se înlocuiește la navigare — vezi `carPath`. */
  car: at('masini/:carId'),
  rentals: at('inchirieri'),
  maintenance: at('mentenanta'),

  // ── Firmă ──
  profile: at('profil'),
  companyPage: at('pagina-firmei'),
  companyDocuments: at('documente-societate'),
  services: at('servicii'),

  // ── Financiar ──
  //
  // Nu „Contabilitate": SRL-ul n-are contabil în platformă, spre deosebire de PFA. Ce rămâne aici
  // sunt unelte pe care firma le folosește singură — contul din care se încasează chiriile.
  // Facturarea prin Oblio a fost scoasă. Termenele declarative, regimul fiscal și chatul cu contabilul au
  // fost scoase: le ține contabilul firmei, iar o pagină care le arată aici promite un serviciu
  // care nu există.
  finance: at('financiar'),
  bankAccount: at('financiar/cont-bancar'),
  invoices: at('financiar/facturi'),

  // ── Platformă ──
  connections: at('conexiuni'),
  benefits: at('beneficii'),
  referrals: at('recomandari'),
  support: at('suport'),

  settings: at('setari'),
} as const

export type SrlPath = (typeof SRL_PATHS)[keyof typeof SRL_PATHS]

/** Calea către pagina unei mașini. Într-un singur loc, ca ruta și linkurile să nu poată diverge. */
export const srlCarPath = (carId: string) => SRL_PATHS.car.replace(':carId', carId)

export const SRL_NAV: NavEntry[] = [
  {
    kind: 'link',
    id: 'home',
    label: 'Acasă',
    icon: LuHouse,
    path: SRL_PATHS.home,
    hint: 'Cum merge flota',
  },

  {
    kind: 'group',
    id: 'fleet',
    label: 'Mașini',
    icon: LuCar,
    children: [
      { id: 'cars', label: 'Mașinile mele', path: SRL_PATHS.cars, hint: 'Flota și acțiunile pe fiecare mașină' },
      // Cele două de mai jos sunt istoric la nivel de flotă: se operează din pagina mașinii.
      { id: 'rentals', label: 'Închirieri', path: SRL_PATHS.rentals, hint: 'Istoricul contractelor' },
      { id: 'maintenance', label: 'Mentenanță', path: SRL_PATHS.maintenance, hint: 'Istoric service și costuri' },
    ],
  },

  {
    kind: 'group',
    id: 'company',
    label: 'Firmă',
    icon: LuBuilding2,
    children: [
      { id: 'profile', label: 'Profil', path: SRL_PATHS.profile, hint: 'Datele și identitatea firmei' },
      { id: 'company-page', label: 'Pagina firmei', path: SRL_PATHS.companyPage, hint: 'Mini-site-ul public: text, culori, secțiuni' },
      { id: 'company-documents', label: 'Documente societate', path: SRL_PATHS.companyDocuments, hint: 'Actele firmei' },
      // În aplicația mobilă pagina are doar asigurările: serviciile se cumpără, iar acolo nu se plătește nimic.
      IS_NATIVE_APP
        ? { id: 'services', label: 'Asigurări', path: SRL_PATHS.services, hint: 'Oferte prin asigurari.ro' }
        : { id: 'services', label: 'Servicii', path: SRL_PATHS.services, hint: 'Ce poți cumpăra prin RIDElance' },
    ],
  },

  {
    kind: 'group',
    id: 'finance',
    label: 'Financiar',
    icon: LuLandmark,
    children: [
      { id: 'bank-account', label: 'Cont bancar', path: SRL_PATHS.bankAccount, hint: 'Cont conectat și tranzacții' },
    ],
  },

  { kind: 'separator', id: 'sep-1' },

  {
    kind: 'link',
    id: 'connections',
    label: 'Conexiuni',
    icon: LuLink,
    path: SRL_PATHS.connections,
    hint: 'Bancă'
  },
  {
    kind: 'link',
    id: 'benefits',
    label: 'Beneficii',
    icon: LuGift,
    path: SRL_PATHS.benefits,
    hint: 'Oferte de la partenerii RIDElance',
  },
  {
    kind: 'link',
    id: 'referrals',
    label: 'Recomandări',
    icon: LuUserPlus,
    path: SRL_PATHS.referrals,
    hint: 'Codul tău și invitațiile trimise',
  },
]

/**
 * Ies din lista principală, dar rămân itemi de navigație (spec §2.1). Suportul coboară aici
 * lângă Setări: și el e despre cont, nu despre activitatea flotei.
 */
const SRL_BOTTOM_NAV: NavEntry[] = [
  {
    kind: 'link',
    id: 'support',
    label: 'Suport',
    icon: LuHeadset,
    path: SRL_PATHS.support,
    hint: 'Ajutor din partea RIDElance',
  },
  {
    kind: 'link',
    id: 'settings',
    label: 'Setări',
    icon: LuSettings,
    path: SRL_PATHS.settings,
    hint: 'Preferințe operaționale',
  },
]

/** Iconițele per pagină, pentru antet și pentru hub-ul mobil. */
export const SRL_LEAF_ICONS: Record<string, IconType> = {
  [SRL_PATHS.cars]: LuCar,
  [SRL_PATHS.rentals]: LuReceipt,
  [SRL_PATHS.maintenance]: LuWrench,
  [SRL_PATHS.services]: LuLayoutGrid,
  [SRL_PATHS.bankAccount]: LuLandmark,
  [SRL_PATHS.invoices]: LuReceipt,
}

/** Mașina deschisă acum, dacă ești pe pagina uneia. `masini/adauga` e formularul, nu o mașină. */
function carIdIn(pathname: string): string | null {
  const prefix = `${SRL_PATHS.cars}/`
  if (!pathname.startsWith(prefix)) return null
  const id = pathname.slice(prefix.length)
  return id && !id.includes('/') && id !== 'adauga' ? id : null
}

/**
 * Meniul „+” al SRL-ului. Acțiunile legate de o mașină rămân pe mașina deschisă: pe pagina ei,
 * „Generează contract” sau „Înregistrează închiriere” nu mai cer să alegi mașina.
 */
const SRL_QUICK_ACTIONS: QuickActionsMenu = {
  title: 'Dashboard SRL',
  subtitle: 'Administrarea mașinilor firmei',
  icon: LuBuilding2,
  items: [
    {
      id: 'add-car',
      label: 'Adaugă mașină',
      hint: 'Înregistrează un vehicul nou',
      icon: LuCar,
      primary: true,
      to: () => SRL_PATHS.addCar,
    },
    {
      id: 'publish',
      label: 'Publică anunț',
      hint: 'Listează o mașină în marketplace',
      icon: LuMegaphone,
      to: () => withIntent(SRL_PATHS.cars, 'anunt'),
    },
    {
      id: 'contract',
      label: 'Generează contract',
      hint: 'Pregătește un contract de închiriere',
      icon: LuFilePenLine,
      to: (pathname) => {
        const carId = carIdIn(pathname)
        return withIntent(carId ? srlCarPath(carId) : SRL_PATHS.cars, 'contract')
      },
    },
    {
      id: 'rental',
      label: 'Înregistrează închiriere',
      hint: 'Asociază clientul, mașina și perioada',
      icon: LuCalendarCheck,
      to: (pathname) => {
        const carId = carIdIn(pathname)
        return withIntent(carId ? srlCarPath(carId) : SRL_PATHS.cars, 'inchiriere')
      },
    },
    {
      id: 'document',
      label: 'Încarcă document',
      hint: 'Documente auto, firmă sau colaboratori',
      icon: LuFileUp,
      // Pe o mașină: dosarul ei. Altfel: actele firmei.
      to: (pathname) => {
        const carId = carIdIn(pathname)
        return withIntent(carId ? srlCarPath(carId) : SRL_PATHS.companyDocuments, 'document')
      },
    },
  ],
}

export const SRL_NAV_CONFIG: DashboardNavConfig = {
  ownerType: 'Srl',
  root: SRL_ROOT,
  menuLabel: 'SRL',
  entries: SRL_NAV,
  bottomEntries: SRL_BOTTOM_NAV,
  storageKey: 'ridelance.srl.nav.v1',
  mobileTabs: [
    { path: SRL_PATHS.home, label: 'Acasă', icon: LuHouse },
    // Pagina unei mașini și adăugarea stau sub `masini/`: tab-ul rămâne aprins pe ele.
    { path: SRL_PATHS.cars, label: 'Mașini', icon: LuCar, matchPrefix: SRL_PATHS.cars },
    { path: SRL_PATHS.rentals, label: 'Închirieri', icon: LuReceipt },
  ],
  leafIcons: {
    ...SRL_LEAF_ICONS,
    [SRL_PATHS.profile]: LuBuilding2,
    [SRL_PATHS.companyPage]: LuGlobe,
    [SRL_PATHS.companyDocuments]: LuFolder,
    [SRL_PATHS.support]: LuHeadset,
    [SRL_PATHS.settings]: LuSettings,
    [SRL_PATHS.connections]: LuLink,
    [SRL_PATHS.benefits]: LuGift,
    [SRL_PATHS.referrals]: LuUserPlus,
  },
  fallbackTitle: 'Dashboard SRL',
  quickActions: SRL_QUICK_ACTIONS,
  documentTitle: 'RIDElance — Dashboard SRL',
}
