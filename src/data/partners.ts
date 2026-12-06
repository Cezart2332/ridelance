// Logourile de partener trăiesc în `src/assets`, nu în `public`: așa trec prin build, primesc hash
// și nu pot rămâne în cache-ul browserului cu o versiune veche după o înlocuire.
import asigurari from '../assets/partners/asigurari.png'
import benefitEdenred from '../assets/partners/benefit_edenred.svg'
import eldrive from '../assets/partners/eldrive.png'
import zeusService from '../assets/partners/zeus-service.png'
import { sortByPartnerOrder } from './benefits'

export interface Partner {
  slug: string
  name: string
  image: string
  /** Short text shown on the partners list card. Omitted for partners with no copy yet. */
  tagline?: string
  /** Full description shown on the partner's own page. Omitted for partners with no copy yet. */
  description?: string
  website?: string
}

export const BCR_GEORGE_MESSAGE =
  'Dacă ești șofer Uber sau Bolt, contul George pentru afacerea ta îți oferă administrarea afacerii direct din telefon, încasări și plăți electronice fără comisioane, card Business inclus și, dacă ești la început de drum, 12 luni fără comision de administrare. Practic, mai puține costuri și mai mult control asupra veniturilor tale.'

/**
 * Deschiderea contului George — o singură definiție pentru toate locurile în care apare
 * (onboarding, dashboard, pagina de parteneri).
 *
 * Linkul și QR-ul stau împreună intenționat: erau în două locuri, iar ecranul de onboarding
 * ajunsese să arate doar butonul. Codul QR e imaginea furnizată de BCR pentru **acest** link —
 * dacă `url` se schimbă, `qrImage` trebuie înlocuit în aceeași modificare.
 */
export const BCR_ACCOUNT = {
  // Linkul de partener, cu RIDElance ca etichetă de canal. Codul QR de mai jos îl conține deja pe acesta.
  url: 'https://george.bcr.ro/business-onboarding-start/?entity=0785&productId=GeorgeBusinessAccount&productId=GeorgeBusiness&channelType=gboPartnerWeb&channelLabel=RIDElance',
  qrImage: '/codqrbcr.jpeg',
  qrLabel: 'Scanează pentru a deschide contul de pe telefon',
  ctaLabel: 'Deschide cont la BCR',
} as const

export const BCR_ONBOARDING_URL = BCR_ACCOUNT.url

/**
 * Ce se vede pe pagina de parteneri și în Beneficii nu mai stă aici.
 *
 * Grila de comisioane, perioadele fără comision, condițiile de reducere și campania de 50 lei/lună
 * sunt în `data/bcrOffer.ts`, randate de `components/partners/BcrOffer.tsx` pe ambele suprafețe.
 * Aici rămâne doar identitatea partenerului și linkul de deschidere a contului, de care are nevoie
 * și onboardingul.
 */

const partnersUnordered: Partner[] = [
  {
    slug: 'bcr',
    name: 'BCR',
    image: '/logobcr.jpeg',
    tagline: 'Contul George pentru afacerea ta: banking 100% online, fără comisioane la încasări și plăți electronice.',
    description: BCR_GEORGE_MESSAGE,
    website: 'https://www.bcr.ro',
  },
  {
    slug: 'asigurari-ro',
    name: 'asigurari.ro',
    image: asigurari,
    tagline: 'Oferte online rapide pentru RCA, CASCO și orice alt tip de asigurare.',
    description:
      'asigurari.ro este platforma online prin care poți compara și obține rapid oferte pentru toate tipurile de asigurări: RCA, CASCO, locuință, sănătate, călătorie și multe altele. Prin parteneriatul cu RIDElance, șoferii primesc ofertele direct online, fără drumuri și fără birocrație.',
    website: 'https://www.asigurari.ro',
  },
  {
    slug: 'benefit-edenred',
    name: 'Benefit Edenred',
    image: benefitEdenred,
    tagline: 'Partener activ · Inclus în abonamentul tău PFA',
    website: 'https://benefit.edenred.ro',
  },
  {
    slug: 'eldrive',
    name: 'eldrive',
    image: eldrive,
    tagline: 'Tarife preferențiale la încărcarea mașinilor electrice.',
    description:
      'Beneficiu dedicat PFA-urilor și SRL-urilor RIDElance care folosesc mașini electrice. În platformă vezi direct stațiile incluse în ofertă, tariful de zi și de noapte, plus acces rapid către navigare.',
    website: 'https://eldrive.eu',
  },
  {
    slug: 'zeus-service',
    name: 'Zeus Service',
    image: zeusService,
    tagline: 'Case de marcat fiscale avizate ANAF, cu instalare, service și suport tehnic.',
    description:
      'Zeus Service este importator și distribuitor de case de marcat fiscale și soluții fiscale complete în România. Pentru șoferii care încasează numerar, are case de marcat Daisy și Beko avizate ANAF, plus o aplicație Android gratuită pentru ridesharing care funcționează cu toate casele Daisy. Echipamentele vin configurate, iar tehnicienii Zeus se ocupă de instalare, instruire, service și suport tehnic.',
    website: 'https://www.zeusservice.ro',
  },
]

/** Ordinea e cea din Beneficii; cine n-are pagină de beneficii rămâne la coadă. */
export const partners: Partner[] = sortByPartnerOrder(partnersUnordered)

export const getPartnerBySlug = (slug: string) =>
  partners.find((partner) => partner.slug === slug)
