import asigurari from '../assets/partners/asigurari.png'
import benefitEdenred from '../assets/partners/benefit_edenred.svg'
import eldrive from '../assets/partners/eldrive.png'
import zeusService from '../assets/partners/zeus-service.png'

/**
 * Beneficiile de partener, așa cum le vede un client în dashboard.
 *
 * Sunt separate de `partners.ts` intenționat: acolo stă prezentarea publică a partenerului, aici
 * stă ce primește concret cineva care e deja client. Aceleași logouri, alt conținut.
 *
 * Modelul e mic pe scop: un partener are un text de intro, opțional o evidențiere (bonusul), și
 * blocuri. Un bloc e o listă de bife SAU un tabel de valori SAU un contact — niciunul nu are nevoie
 * de o componentă proprie, deci nu primește una.
 */

export interface BenefitRow {
  label: string
  value: string
}

export interface BenefitContact {
  name: string
  email: string
  phone: string
}

export interface BenefitLink {
  label: string
  /** Link extern (se deschide în tab nou) sau secțiune de dashboard (`section:asigurari`). */
  href: string
}

/** Contact prin WhatsApp: numărul afișat și cel din link (`wa.me`), plus mesajul precompletat. */
export interface BenefitWhatsApp {
  display: string
  /** Format internațional, doar cifre: `40785093336`. */
  number: string
  message: string
}

export interface BenefitBlock {
  badge?: string
  title: string
  text?: string
  checks?: string[]
  rows?: BenefitRow[]
  contact?: BenefitContact
  whatsapp?: BenefitWhatsApp
  link?: BenefitLink
}

export type BenefitAudience = 'pfa' | 'srl'

export interface PartnerBenefit {
  slug: string
  name: string
  image: string
  /** Lipsește la partenerii pentru care n-avem încă textul lor. */
  tagline?: string
  website?: string
  intro?: string
  /** Cutia de bonus din capul panoului. Doar unde există chiar un bonus în bani. */
  highlight?: { amount: string; title: string; note?: string }
  /** Ofertele BCR, care au două variante și merită comparate — restul partenerilor n-au așa ceva. */
  showBcrOffers?: boolean
  /**
   * Dashboardurile în care partenerul apare doar ca „în curând": se vede în rând, dar panoul lui
   * nu arată nicio ofertă, fiindcă pentru acel tip de cont încă nu există una.
   */
  comingSoonFor?: BenefitAudience[]
  blocks: BenefitBlock[]
}

export const partnerBenefits: PartnerBenefit[] = [
  {
    slug: 'bcr',
    name: 'BCR',
    image: '/logobcr.jpeg',
    tagline: 'Contul George pentru afacerea ta: banking 100% online, fără comisioane la încasări și plăți electronice.',
    website: 'https://www.bcr.ro',
    intro:
      'Dacă ești șofer Uber sau Bolt, contul George pentru afacerea ta îți oferă administrarea afacerii direct din telefon, încasări și plăți electronice fără comisioane, card Business inclus și, dacă ești la început de drum, 12 luni fără comision de administrare.',
    // Sumele sunt cele din campania BCR × RIDElance (`data/bcrOffer.ts`), nu un al doilea bonus.
    // Scria „+100 lei" și stătea deasupra unei secțiuni care spune 300 lei — pe același ecran,
    // două cifre diferite pentru același beneficiu.
    highlight: {
      amount: '−50 lei',
      title: 'Reducere lunară la abonamentul RIDElance, 6 luni',
      note: 'până la 300 lei economie, pentru cont deschis prin RIDElance',
    },
    showBcrOffers: true,
    blocks: [],
  },
  {
    slug: 'asigurari-ro',
    name: 'asigurari.ro',
    image: asigurari,
    tagline: 'Asigurări 100% online, comparație rapidă și suport RIDElance.',
    website: 'https://www.asigurari.ro',
    blocks: [
      {
        badge: '100% online',
        title: 'Compari ofertele dintr-un singur loc',
        text: 'Vezi polițele disponibile și compari prețuri de la asigurători din România, cu plată online și emitere digitală.',
        checks: [
          'Compari singur ofertele online',
          'Plată online, totul digital',
          'Suport RIDElance pentru generarea polițelor',
        ],
        link: { label: 'Deschide secțiunea Asigurări', href: 'section:asigurari' },
      },
      {
        badge: 'Suport inclus',
        title: 'Ai nevoie de ajutor?',
        text: 'Dacă nu vrei să emiți singur polița, îți spunem noi ce ți se potrivește și te ajutăm cu documentele.',
        link: { label: 'Scrie-ne în Chat & Suport', href: 'section:support' },
      },
    ],
  },
  {
    slug: 'eldrive',
    name: 'eldrive',
    image: eldrive,
    tagline: 'Tarife preferențiale la încărcarea mașinilor electrice.',
    website: 'https://eldrive.eu',
    intro:
      'Perfect pentru PFA-urile și SRL-urile care lucrează cu mașini electrice: tarif preferențial la încărcare, cu prețul de zi și de noapte și stațiile eligibile din rețea.',
    // Tarifele vin din `EldriveOffer`, aceeași componentă ca în pagina publică de Parteneri; aici
    // se adaugă doar contactul pentru ofertă. Pentru SRL oferta nu e încă disponibilă.
    comingSoonFor: ['srl'],
    blocks: [
      {
        badge: 'Contact eldrive',
        title: 'Obține oferta prin RIDElance',
        text: 'Scrie-i pe WhatsApp persoanei de contact eldrive și spune că vii prin RIDElance.',
        whatsapp: {
          display: '0785 093 336',
          number: '40785093336',
          message: 'Bună ziua! Vin prin RIDElance și aș vrea oferta eldrive pentru încărcare.',
        },
      },
    ],
  },
  {
    slug: 'benefit-edenred',
    name: 'Benefit Edenred',
    image: benefitEdenred,
    tagline: 'Partener activ · Inclus în abonamentul tău PFA',
    website: 'https://benefit.edenred.ro',
    // Accesul e inclus doar în abonamentul PFA; pentru SRL partenerul apare ca „în curând".
    comingSoonFor: ['srl'],
    blocks: [],
  },
  {
    slug: 'zeus-service',
    name: 'Zeus Service',
    image: zeusService,
    tagline: 'Case de marcat fiscale avizate ANAF, cu instalare, service și suport tehnic.',
    website: 'https://www.zeusservice.ro',
    intro:
      'Zeus Service este importator și distribuitor de case de marcat fiscale. Dacă încasezi numerar de la pasageri, de la ei îți iei casa de marcat, gata configurată, cu service și suport tehnic.',
    blocks: [
      {
        badge: 'Case de marcat',
        title: 'Ce primești de la Zeus Service',
        checks: [
          'Case de marcat Daisy și Beko avizate ANAF',
          'Aplicație Android gratuită pentru ridesharing, compatibilă cu toate casele Daisy',
          'Echipamente livrate preconfigurate, cu instalare și instruire',
          'Service și suport tehnic după punerea în funcțiune',
        ],
      },
    ],
  },
]

export const getPartnerBenefit = (slug: string) =>
  partnerBenefits.find((partner) => partner.slug === slug)

/**
 * Ordinea în care partenerii apar oriunde în aplicație.
 *
 * Se citește din lista de beneficii, nu se scrie a doua oară: aveam trei liste de parteneri
 * (aici, `constants.partnerLogos`, `partners.ts`) cu trei ordini diferite, pentru că fiecare era
 * ordonată de mână. Derivată, ordinea nu mai poate să divergă — un partener adăugat aici își ia
 * locul singur peste tot.
 */
export const partnerOrder = partnerBenefits.map((partner) => partner.slug)

/**
 * Așază o listă de parteneri în ordinea de mai sus. Cine nu are pagină de beneficii rămâne la
 * coadă, în ordinea în care a fost scris.
 */
export function sortByPartnerOrder<T extends { slug: string }>(items: readonly T[]): T[] {
  const rank = (slug: string) => {
    const index = partnerOrder.indexOf(slug)
    return index === -1 ? partnerOrder.length : index
  }
  return [...items].sort((a, b) => rank(a.slug) - rank(b.slug))
}
