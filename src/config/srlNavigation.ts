import type { IconType } from 'react-icons'
import {
  LuArrowLeftRight,
  LuBanknote,
  LuBell,
  LuCalendarCheck,
  LuCalendarClock,
  LuCar,
  LuChartColumn,
  LuCreditCard,
  LuFilePenLine,
  LuFileText,
  LuFileUp,
  LuFolderOpen,
  LuGift,
  LuGlobe,
  LuHandCoins,
  LuKeyRound,
  LuLayoutDashboard,
  LuLifeBuoy,
  LuMegaphone,
  LuPlug,
  LuReceipt,
  LuShoppingBag,
  LuUserPlus,
  LuUsers,
  LuWallet,
  LuWrench,
} from 'react-icons/lu'

import { withIntent } from './dashboardNav'

/**
 * Sursa unică a navigației Dashboard-ului SRL: sidebar, rute, bara de jos și pagina de meniu de pe
 * telefon, acțiunile rapide și firimiturile din antet. Aceleași reguli ca la PFA: niciun link cu
 * cale scrisă de mână în componente.
 */

/** Rădăcina rutelor SRL. `/dashboard` e ocupat de un redirect public către `/demo`. */
export const SRL_ROOT = '/app/dashboard-srl'

/** Ruta de dinainte de mutarea sub `/app`. Rămâne ca redirect — sesiuni deschise, linkuri trimise. */
export const SRL_LEGACY_ROOT = '/poster'

/** Segmentul de dinainte de „Financiar”. Rămâne ca redirect, ca linkurile salvate să nu ducă în gol. */
export const SRL_LEGACY_ACCOUNTING_SEGMENT = 'contabilitate'

const at = (segment: string) => `${SRL_ROOT}/${segment}`

export const SRL_PATHS = {
  home: SRL_ROOT,
  menu: at('meniu'),
  alerts: at('alerte'),

  // ── Flotă ──
  cars: at('masini'),
  addCar: at('masini/adauga'),
  /** Pagina unei mașini. `:carId` se înlocuiește la navigare — vezi `srlCarPath`. */
  car: at('masini/:carId'),
  clients: at('clienti'),
  rentals: at('inchirieri'),
  handovers: at('predari'),
  maintenance: at('mentenanta'),

  // ── Financiar ──
  finance: at('financiar'),
  financialOverview: at('financiar/situatie'),
  wallet: at('financiar/sold'),
  transactions: at('financiar/tranzactii'),
  bankAccount: at('financiar/cont-bancar'),
  dues: at('financiar/scadente'),
  invoices: at('financiar/facturi'),
  spv: at('financiar/spv-efactura'),
  expenses: at('financiar/cheltuieli'),
  payments: at('financiar/plati-online'),

  // ── Firmă ──
  companyDocuments: at('documente-societate'),
  carDocuments: at('documente-masini'),
  companyPage: at('pagina-firmei'),
  connections: at('conexiuni'),

  // ── Cont ──
  profile: at('profil'),
  settings: at('setari'),
  team: at('echipa'),

  // ── Platformă ──
  services: at('servicii'),
  benefits: at('beneficii'),
  referrals: at('recomandari'),
  support: at('suport'),
} as const

/** Calea către pagina unei mașini. Într-un singur loc, ca ruta și linkurile să nu poată diverge. */
export const srlCarPath = (carId: string) => SRL_PATHS.car.replace(':carId', carId)

export interface SrlNavItem {
  id: string
  label: string
  path: string
  icon: IconType
  /** Alte rute care țin de aceeași pagină (taburile ei): itemul rămâne aprins pe ele. */
  also?: readonly string[]
}

export interface SrlNavSection {
  id: string
  label?: string
  items: SrlNavItem[]
}

export const SRL_NAV: SrlNavSection[] = [
  {
    id: 'main',
    items: [
      { id: 'home', label: 'Acasă', path: SRL_PATHS.home, icon: LuLayoutDashboard },
      { id: 'alerts', label: 'Alerte și expirări', path: SRL_PATHS.alerts, icon: LuBell },
    ],
  },
  {
    id: 'fleet',
    label: 'Flotă',
    items: [
      { id: 'cars', label: 'Mașini și anunțuri', path: SRL_PATHS.cars, icon: LuCar },
      { id: 'clients', label: 'Clienți', path: SRL_PATHS.clients, icon: LuUsers },
      { id: 'rentals', label: 'Contracte', path: SRL_PATHS.rentals, icon: LuFileText },
      { id: 'handovers', label: 'Predări și returnări', path: SRL_PATHS.handovers, icon: LuKeyRound },
      { id: 'maintenance', label: 'Istoric service', path: SRL_PATHS.maintenance, icon: LuWrench },
    ],
  },
  {
    id: 'finance',
    label: 'Financiar',
    items: [
      { id: 'overview', label: 'Situație financiară', path: SRL_PATHS.financialOverview, icon: LuChartColumn },
      { id: 'transactions', label: 'Tranzacții', path: SRL_PATHS.transactions, icon: LuArrowLeftRight, also: [SRL_PATHS.bankAccount] },
      { id: 'dues', label: 'Scadențe', path: SRL_PATHS.dues, icon: LuCalendarClock },
      { id: 'invoices', label: 'Facturi și SPV', path: SRL_PATHS.invoices, icon: LuReceipt, also: [SRL_PATHS.spv] },
      { id: 'expenses', label: 'Cheltuieli', path: SRL_PATHS.expenses, icon: LuHandCoins },
      { id: 'wallet', label: 'Sold și retrageri', path: SRL_PATHS.wallet, icon: LuWallet },
      { id: 'payments', label: 'Plăți online', path: SRL_PATHS.payments, icon: LuCreditCard },
    ],
  },
  {
    id: 'company',
    label: 'Firmă',
    items: [
      { id: 'documents', label: 'Documente', path: SRL_PATHS.companyDocuments, icon: LuFolderOpen, also: [SRL_PATHS.carDocuments] },
      { id: 'company-page', label: 'Pagina firmei', path: SRL_PATHS.companyPage, icon: LuGlobe },
      { id: 'connections', label: 'Conexiuni', path: SRL_PATHS.connections, icon: LuPlug },
    ],
  },
  {
    id: 'platform',
    label: 'RIDElance',
    items: [
      { id: 'services', label: 'Servicii', path: SRL_PATHS.services, icon: LuShoppingBag },
      { id: 'benefits', label: 'Beneficii', path: SRL_PATHS.benefits, icon: LuGift },
      { id: 'referrals', label: 'Recomandări', path: SRL_PATHS.referrals, icon: LuUserPlus },
    ],
  },
]

export const SRL_NAV_FOOTER: SrlNavItem[] = [{ id: 'support', label: 'Suport', path: SRL_PATHS.support, icon: LuLifeBuoy }]

/** Paginile contului: se deschid din cardul firmei, nu din listă. */
export const SRL_ACCOUNT_PATHS: readonly string[] = [SRL_PATHS.profile, SRL_PATHS.settings, SRL_PATHS.team]

const ALL_ITEMS: SrlNavItem[] = [...SRL_NAV.flatMap((section) => section.items), ...SRL_NAV_FOOTER]

/** Potrivire pe segmente: `/financiar/tranzactii` nu e revendicat de un prefix textual. */
const matches = (pathname: string, path: string) => pathname === path || (path !== SRL_ROOT && pathname.startsWith(`${path}/`))

export function activeSrlNavItem(pathname: string): SrlNavItem | undefined {
  return ALL_ITEMS.find((item) => [item.path, ...(item.also ?? [])].some((path) => matches(pathname, path)))
}

export const SRL_MOBILE_TABS: ReadonlyArray<{ label: string; path: string; icon: IconType }> = [
  { label: 'Acasă', path: SRL_PATHS.home, icon: LuLayoutDashboard },
  { label: 'Mașini', path: SRL_PATHS.cars, icon: LuCar },
  { label: 'Contracte', path: SRL_PATHS.rentals, icon: LuFileText },
  { label: 'Tranzacții', path: SRL_PATHS.transactions, icon: LuArrowLeftRight },
]

/** Mașina deschisă acum, dacă ești pe pagina uneia. `masini/adauga` e formularul, nu o mașină. */
function carIdIn(pathname: string): string | null {
  const prefix = `${SRL_PATHS.cars}/`
  if (!pathname.startsWith(prefix)) return null
  const id = pathname.slice(prefix.length)
  return id && !id.includes('/') && id !== 'adauga' ? id : null
}

export interface SrlQuickAction {
  id: string
  label: string
  icon: IconType
  /** Pagina curentă contează: pe o mașină, închirierea și documentul rămân pe ea. */
  to: (pathname: string) => string
  /** Modulul nu are încă server: apare doar cu datele exemplu pornite. */
  sampleOnly?: boolean
}

export const SRL_QUICK_ACTIONS: SrlQuickAction[] = [
  { id: 'add-car', label: 'Mașină', icon: LuCar, to: () => SRL_PATHS.addCar },
  { id: 'publish', label: 'Publică anunț', icon: LuMegaphone, to: () => withIntent(SRL_PATHS.cars, 'anunt') },
  {
    id: 'rental',
    label: 'Închiriere',
    icon: LuCalendarCheck,
    to: (pathname) => {
      const carId = carIdIn(pathname)
      return withIntent(carId ? srlCarPath(carId) : SRL_PATHS.rentals, 'inchiriere')
    },
  },
  {
    id: 'contract',
    label: 'Generează contract',
    icon: LuFilePenLine,
    to: (pathname) => {
      const carId = carIdIn(pathname)
      return withIntent(carId ? srlCarPath(carId) : SRL_PATHS.cars, 'contract')
    },
  },
  { id: 'payment', label: 'Încasare', icon: LuBanknote, to: () => withIntent(SRL_PATHS.transactions, 'incasare') },
  { id: 'service', label: 'Intervenție service', icon: LuWrench, to: () => withIntent(SRL_PATHS.maintenance, 'service') },
  {
    id: 'document',
    label: 'Document',
    icon: LuFileUp,
    // Pe o mașină: dosarul ei. Altfel: actele firmei.
    to: (pathname) => {
      const carId = carIdIn(pathname)
      return withIntent(carId ? srlCarPath(carId) : SRL_PATHS.companyDocuments, 'document')
    },
  },
  { id: 'invoice', label: 'Factură', icon: LuReceipt, to: () => withIntent(SRL_PATHS.invoices, 'factura'), sampleOnly: true },
  { id: 'expense', label: 'Cheltuială', icon: LuHandCoins, to: () => withIntent(SRL_PATHS.expenses, 'cheltuiala'), sampleOnly: true },
]
