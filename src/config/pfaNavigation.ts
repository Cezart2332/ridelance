import type { IconType } from 'react-icons'
import {
  LuArrowLeftRight,
  LuBadgeCheck,
  LuBookOpen,
  LuCalculator,
  LuCar,
  LuCarFront,
  LuChartColumn,
  LuFileUp,
  LuFolderOpen,
  LuGift,
  LuInbox,
  LuLandmark,
  LuLayoutDashboard,
  LuLifeBuoy,
  LuMessagesSquare,
  LuPlug,
  LuReceipt,
  LuShieldCheck,
  LuShoppingBag,
  LuUserPlus,
} from 'react-icons/lu'

import { IS_NATIVE_APP } from '../native/platform'

/**
 * Sursa unică de adevăr pentru navigația Dashboard-ului PFA.
 *
 * Regula: orice link către o pagină de dashboard pleacă de aici. Un `<Link to="/app/dashboard/...">`
 * cu cale scrisă de mână într-o componentă e un bug, nu un scurtcircuit — când se schimbă un slug,
 * el rămâne în urmă și devine rută moartă.
 *
 * Fișierul alimentează, în ordine: sidebar-ul, tabelul de rute, bara de jos de pe mobil,
 * hub-ul de meniu mobil și titlurile din antet.
 */

/** Prefixul real al dashboard-ului PFA. Nu e `/dashboard` — acela redirecționează la `/demo`. */
export const DASHBOARD_ROOT = '/app/dashboard'

const at = (segment: string) => `${DASHBOARD_ROOT}/${segment}`

export const PFA_PATHS = {
  home: DASHBOARD_ROOT,

  accounting: at('contabilitate'),
  financialOverview: at('contabilitate/situatie-financiara'),
  transactions: at('contabilitate/tranzactii'),
  registers: at('contabilitate/registre'),
  anaf: at('contabilitate/spv-efactura'),
  expenses: at('contabilitate/cheltuieli'),
  taxes: at('contabilitate/taxe-declaratii'),
  ownDeclarations: at('contabilitate/declaratii'),
  fiscalProfile: at('contabilitate/profil-fiscal'),
  bankAccount: at('contabilitate/cont-bancar'),
  invoices: at('contabilitate/facturi'),
  cashRegister: at('contabilitate/casa-de-marcat'),
  accountantChat: at('contabilitate/chat-contabil'),

  documents: at('documente'),
  docsPersonal: at('documente/personale'),
  docsPfa: at('documente/pfa'),
  docsVehicle: at('documente/masina'),
  docsTransport: at('documente/transport'),
  docsRecurring: at('documente/recurente'),

  connections: at('conexiuni'),
  connBolt: at('conexiuni/bolt'),
  connUber: at('conexiuni/uber'),
  connBank: at('conexiuni/banca'),
  connEldrive: at('conexiuni/eldrive'),

  benefits: at('beneficii'),
  referrals: at('recomandari'),

  services: at('servicii'),
  svcCars: at('servicii/masini'),
  svcSubscriptions: at('servicii/abonamente'),
  svcIndividual: at('servicii/servicii-individuale'),
  svcInsurance: at('servicii/asigurari'),

  support: at('suport'),
  profile: at('profil'),

  /**
   * Istoricul plăților trăiește ca secțiune în Profil (spec §10.4), nu ca pagină separată.
   * Ancora e destinația reală; calea rămâne definită doar ca țintă pentru linkurile deja
   * plecate în notificări, care redirecționează aici.
   */
  paymentHistoryAnchor: `${at('profil')}#plati`,
  paymentHistory: at('profil/istoric-plati'),
} as const

export type PfaPath = (typeof PFA_PATHS)[keyof typeof PFA_PATHS]

/** Pagina unei mașini din „Servicii → Mașini”, fără să iasă din dashboard. */
export const pfaCarPath = (slug: string) => `${PFA_PATHS.svcCars}/${slug}`


/* ── Meniul ──────────────────────────────────────────────────────────────── */

export type PfaNavItem = {
  id: string
  label: string
  path: string
  icon: IconType
  /** Și subpaginile marchează itemul (ex. `Documente` pentru `documente/pfa`). */
  match?: readonly string[]
  /** Doar pentru un plan: PFAlone își ține registrele, PFA Full are contabil. */
  plan?: 'own-books' | 'accountant'
  /** Nu există în aplicația mobilă (se plătește ceva). */
  paid?: boolean
}

export type PfaNavSection = { id: string; label?: string; items: PfaNavItem[] }

export const PFA_NAV_SECTIONS: PfaNavSection[] = [
  {
    id: 'main',
    items: [{ id: 'home', label: 'Acasă', path: PFA_PATHS.home, icon: LuLayoutDashboard }],
  },
  {
    id: 'accounting',
    label: 'Contabilitate',
    items: [
      { id: 'financial-overview', label: 'Situație financiară', path: PFA_PATHS.financialOverview, icon: LuChartColumn },
      { id: 'transactions', label: 'Încasări și plăți', path: PFA_PATHS.transactions, icon: LuArrowLeftRight },
      { id: 'expenses', label: 'Cheltuieli', path: PFA_PATHS.expenses, icon: LuReceipt },
      {
        id: 'taxes',
        label: 'Taxe și declarații',
        path: PFA_PATHS.taxes,
        icon: LuLandmark,
        match: [PFA_PATHS.ownDeclarations, PFA_PATHS.fiscalProfile],
      },
      { id: 'invoices', label: 'Facturi curse', path: PFA_PATHS.invoices, icon: LuCar },
      { id: 'anaf', label: 'SPV și e-Factura', path: PFA_PATHS.anaf, icon: LuInbox },
      { id: 'cash-register', label: 'Casă de marcat', path: PFA_PATHS.cashRegister, icon: LuCalculator },
      { id: 'registers', label: 'Registre', path: PFA_PATHS.registers, icon: LuBookOpen, plan: 'own-books' },
      { id: 'accountant-chat', label: 'Chat contabil', path: PFA_PATHS.accountantChat, icon: LuMessagesSquare, plan: 'accountant' },
    ],
  },
  {
    id: 'account',
    label: 'Acte și conturi',
    items: [
      { id: 'documents', label: 'Documente', path: PFA_PATHS.documents, icon: LuFolderOpen, match: [PFA_PATHS.documents] },
      {
        id: 'connections',
        label: 'Conexiuni',
        path: PFA_PATHS.connections,
        icon: LuPlug,
        match: [PFA_PATHS.connections, PFA_PATHS.bankAccount],
      },
    ],
  },
  {
    id: 'services',
    label: 'Servicii',
    items: [
      { id: 'svc-cars', label: 'Mașini de închiriat', path: PFA_PATHS.svcCars, icon: LuCarFront, match: [PFA_PATHS.svcCars] },
      { id: 'svc-insurance', label: 'Asigurări', path: PFA_PATHS.svcInsurance, icon: LuShieldCheck },
      { id: 'svc-individual', label: 'Servicii individuale', path: PFA_PATHS.svcIndividual, icon: LuShoppingBag, paid: true },
      { id: 'benefits', label: 'Beneficii', path: PFA_PATHS.benefits, icon: LuGift },
      { id: 'referrals', label: 'Recomandări', path: PFA_PATHS.referrals, icon: LuUserPlus },
    ],
  },
]

/** Lângă profil, jos: nu sunt destinații de lucru. */
export const PFA_NAV_FOOTER: PfaNavItem[] = [
  { id: 'support', label: 'Suport', path: PFA_PATHS.support, icon: LuLifeBuoy },
  { id: 'subscription', label: 'Abonament', path: PFA_PATHS.svcSubscriptions, icon: LuBadgeCheck, paid: true },
]

/** Meniul după plan și platformă. */
export function pfaNavFor(managesOwnBooks: boolean): PfaNavSection[] {
  return PFA_NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter(
      (item) =>
        !(item.paid && IS_NATIVE_APP) &&
        !(item.plan === 'own-books' && !managesOwnBooks) &&
        !(item.plan === 'accountant' && managesOwnBooks),
    ),
  }))
}

export function pfaNavFooterFor(): PfaNavItem[] {
  return PFA_NAV_FOOTER.filter((item) => !(item.paid && IS_NATIVE_APP))
}

/** Itemul activ: cel mai lung prefix potrivit. Rădăcina doar exact. */
export function activePfaNavItem(items: PfaNavItem[], pathname: string): PfaNavItem | undefined {
  const matches = (path: string) => pathname === path || pathname.startsWith(`${path}/`)
  let best: PfaNavItem | undefined
  let bestLength = -1
  for (const item of items) {
    const candidates = item.path === PFA_PATHS.home ? [] : [item.path, ...(item.match ?? [])]
    if (item.path === PFA_PATHS.home && pathname === PFA_PATHS.home) return item
    for (const candidate of candidates) {
      if (matches(candidate) && candidate.length > bestLength) {
        best = item
        bestLength = candidate.length
      }
    }
  }
  return best
}

/** Bara de jos de pe telefon. Restul paginilor se deschid din „Meniu”. */
export const PFA_MOBILE_TABS: ReadonlyArray<{ path: string; label: string; icon: IconType; match?: string }> = [
  { path: PFA_PATHS.home, label: 'Acasă', icon: LuLayoutDashboard },
  { path: PFA_PATHS.financialOverview, label: 'Bani', icon: LuChartColumn, match: PFA_PATHS.accounting },
  { path: PFA_PATHS.documents, label: 'Documente', icon: LuFolderOpen, match: PFA_PATHS.documents },
]

export const PFA_MENU_PATH = `${DASHBOARD_ROOT}/meniu`

/* ── Acțiuni rapide („+ Adaugă”) ─────────────────────────────────────────── */

export const QUICK_ACTION_PARAM = 'actiune'
export const withIntent = (path: string, intent: string): string => `${path}?${QUICK_ACTION_PARAM}=${intent}`

export type PfaQuickAction = { id: string; label: string; hint: string; icon: IconType; to: (pathname: string) => string; plan?: 'accountant' }

export const PFA_QUICK_ACTIONS: PfaQuickAction[] = [
  { id: 'expense', label: 'Cheltuială', hint: 'Bon, factură, combustibil', icon: LuReceipt, to: () => withIntent(PFA_PATHS.expenses, 'cheltuiala') },
  { id: 'z-report', label: 'Raport Z', hint: 'Numerarul zilei', icon: LuCalculator, to: () => withIntent(PFA_PATHS.cashRegister, 'raport-z') },
  {
    id: 'document',
    label: 'Document',
    hint: 'Act personal, PFA, mașină',
    icon: LuFileUp,
    to: (pathname) => (pathname.startsWith(PFA_PATHS.documents) ? pathname : PFA_PATHS.documents),
  },
  { id: 'accountant', label: 'Mesaj contabilului', hint: 'Conversație nouă', icon: LuMessagesSquare, to: () => PFA_PATHS.accountantChat, plan: 'accountant' },
  { id: 'support', label: 'Cerere de asistență', hint: 'Tichet către RIDElance', icon: LuLifeBuoy, to: () => withIntent(PFA_PATHS.support, 'asistenta') },
]

/**
 * Rutele vechi, dinainte ca dashboard-ul să aibă rute reale. Nu se șterg: linkurile
 * `?section=` au plecat deja în notificări push și e-mailuri, iar acelea trebuie să
 * aterizeze corect și peste un an.
 */
export const LEGACY_SECTION_ROUTES: Record<string, string> = {
  home: PFA_PATHS.home,
  more: PFA_PATHS.home,
  banca: PFA_PATHS.bankAccount,
  expenses: PFA_PATHS.expenses,
  doc_recurring: PFA_PATHS.docsRecurring,
  documents: PFA_PATHS.docsPersonal,
  support: PFA_PATHS.support,
  profile: PFA_PATHS.profile,
  istoric_plati: PFA_PATHS.paymentHistoryAnchor,
  cars: PFA_PATHS.svcCars,
  abonamente: PFA_PATHS.svcSubscriptions,
  servicii: PFA_PATHS.svcIndividual,
  asigurari: PFA_PATHS.svcInsurance,
  beneficii: PFA_PATHS.benefits,
  bolt_integration: PFA_PATHS.connBolt,
  platforms: PFA_PATHS.connBolt,
}

/**
 * Paginile prin care se plătește ceva: abonamentul și serviciile individuale. Aplicația mobilă nu le
 * are (vezi `native/platform.ts`), deci nici meniul ei.
 */
export const PFA_PAID_PATHS: readonly string[] = [PFA_PATHS.svcSubscriptions, PFA_PATHS.svcIndividual]

