/**
 * Paginile de partener, cu textul materialelor primite de la fiecare (Benefit Edenred), păstrat
 * cuvânt cu cuvânt.
 *
 * Materialele veneau ca pagini HTML de sine stătătoare, fiecare cu stilul ei. Aici stă doar
 * conținutul lor, în ordinea din pagină, iar `PartnerShowcase` îl desenează cu tokenii noștri — la
 * fel pe pagina publică de Parteneri și în Beneficii. Textul NU se reformulează aici: e al
 * partenerului, iar o modificare pleacă de la materialul lui.
 *
 * Din HTML-uri lipsește doar bara de sus cu logoul RIDElance: pe site o ține deja antetul nostru.
 */

/** Iconițele disponibile, mapate pe componente MUI în `PartnerShowcase`. */
export type ShowcaseIcon =
  | 'account'
  | 'bank'
  | 'build'
  | 'business'
  | 'card'
  | 'carWash'
  | 'cloud'
  | 'document'
  | 'fuel'
  | 'gift'
  | 'heart'
  | 'insights'
  | 'link'
  | 'location'
  | 'percent'
  | 'receipt'
  | 'register'
  | 'road'
  | 'savings'
  | 'security'
  | 'shopping'
  | 'signature'
  | 'sport'
  | 'speed'
  | 'support'
  | 'sync'
  | 'sun'
  | 'verified'
  | 'wifi'

/** Text cu fragmente îngroșate sau linkuri, exact cum erau marcate în material. */
export type RichPart = string | { strong: string } | { link: string; href: string }
export type Rich = string | RichPart[]

export interface ShowcaseStat {
  value: string
  label: string
}

/**
 * Un buton: spre o secțiune a paginii (`section`), spre site-ul partenerului (`href`, tab nou) sau
 * spre o pagină RIDElance (`to`, în același tab).
 */
export type ShowcaseAction =
  | { label: string; section: string }
  | { label: string; href: string }
  | { label: string; to: string }

/** Cartea din dreapta hero-ului. Fiecare material o desena altfel, deci câmpurile sunt opționale. */
export interface ShowcaseHeroCard {
  top?: string
  status?: string
  label?: string
  title?: string
  /** Suma mare: „de la” · „550” · „lei”. */
  amount?: { prefix?: string; value: string; unit?: string }
  text?: Rich
  chips?: string[]
  stats?: ShowcaseStat[]
  /** Rânduri de tranzacții (Smart Fintech). */
  rows?: { title: string; text: string; amount: string; positive?: boolean }[]
  lines?: string[]
  /** Bife sub text (cardul de acces Benefit). */
  checks?: string[]
  note?: { title: string; text: string }
}

export interface ShowcaseCard {
  icon: ShowcaseIcon
  title: string
  text: string
  value?: string
  /** Cheia filtrului din care face parte, când secțiunea are filtre. */
  category?: string
}

export interface ShowcaseProduct {
  label: string
  name: string
  description: string
  price: string
  unit: string
  taxNote: string
  features: string[]
  firstYear: { title: string; subtitle: string; prefix: string; value: string; unit: string }
  cta: { label: string; href: string }
}

export type ShowcaseSection =
  | {
      kind: 'cards'
      id?: string
      eyebrow?: string
      title?: string
      lead?: string
      /** Filtre deasupra cardurilor; „toate” e implicit primul. */
      filters?: { all: string; items: { key: string; label: string }[] }
      cards: ShowcaseCard[]
      note?: string
    }
  /** Cifre mari pe un rând (0 lei · 24/7 · 100%). */
  | { kind: 'stats'; items: { value: string; title: string; text: string }[] }
  /** Pași numerotați, fără panoul „despre”. */
  | { kind: 'steps'; id?: string; eyebrow?: string; title: string; lead?: string; items: { title: string; text: string }[] }
  /** Un argument în stânga, un card cu oferta în dreapta. */
  | {
      kind: 'spotlight'
      id?: string
      icon?: ShowcaseIcon
      eyebrow?: string
      title: string
      paragraphs: string[]
      checks?: string[]
      note?: string
      card: ShowcaseHeroCard
    }
  | {
      kind: 'faq'
      eyebrow?: string
      title: string
      lead?: string
      link?: { label: string; href: string }
      items: { q: string; a: string }[]
    }
  | {
      kind: 'aboutSteps'
      id?: string
      title?: string
      lead?: string
      about: {
        icon: ShowcaseIcon
        title: string
        paragraphs: string[]
        link?: { label: string; href: string }
        labels?: string[]
        stats?: ShowcaseStat[]
      }
      steps: { title: string; text: string }[]
    }
  | { kind: 'chain'; id?: string; title: string; lead: string; items: { icon: ShowcaseIcon; title: string; text: string }[] }
  | { kind: 'locations'; title: string; lead: string; price: string; items: { city: string; county: string }[] }
  | { kind: 'callout'; title: string; text: string; badge: string }
  | { kind: 'products'; id?: string; title: string; lead: string; items: ShowcaseProduct[]; footnote: string }
  | { kind: 'notes'; items: { label?: string; title?: string; titleUnit?: string; text: Rich }[] }

export interface PartnerShowcase {
  slug: string
  /** Eticheta din bara de sus a materialului; devine descrierea scurtă a partenerului. */
  tagline: string
  /** Paragraful de deasupra hero-ului, unde materialul îl are. */
  intro?: Rich
  hero: {
    eyebrow: string
    headline: string
    lead: Rich
    actions: ShowcaseAction[]
    /** Rândul mic de sub butoane: „Fără taxă de acces”. */
    micro?: string[]
    card: ShowcaseHeroCard
  }
  sections: ShowcaseSection[]
  cta?: { title: string; text: string; action: ShowcaseAction }
  footer: { left: string; right?: string; link?: { label: string; href: string } }
}

export const partnerShowcases: PartnerShowcase[] = [
  {
    slug: 'benefit-edenred',
    tagline: 'Partener activ · Inclus în abonamentul tău PFA',
    hero: {
      eyebrow: 'Inclus în abonamentul tău PFA',
      headline: 'Lucrezi pe cont propriu. Te bucuri de beneficii în echipă.',
      lead: 'Cu RIDElance, ai acces gratuit la Benefit Edenred: oferte speciale, reduceri și cashback pentru viața ta de zi cu zi. Pe toată durata abonamentului tău activ.',
      actions: [
        { label: 'Vreau acces la beneficii', section: 'activare' },
        { label: 'Descoperă avantajele', section: 'avantaje' },
      ],
      micro: ['Fără taxă de acces', 'Fără abonament separat la Benefit'],
      card: {
        top: 'Acces prin RIDElance',
        status: '● Acces inclus',
        label: 'BENEFIT CLUB',
        title: 'Mai mult pentru tine. În fiecare zi.',
        text: 'Beneficiile tale, într-un singur loc.',
        chips: ['Timp pentru tine', 'Shopping & oferte'],
        note: { title: '0 lei pentru acces', text: 'Inclus prin RIDElance · Abonament PFA' },
      },
    },
    sections: [
      {
        kind: 'stats',
        items: [
          { value: '0 lei', title: 'Taxă suplimentară de acces', text: 'Beneficiu inclus în abonamentul PFA' },
          { value: '24/7', title: 'Beneficiile, la îndemână', text: 'Le explorezi când ai nevoie' },
          { value: '100%', title: 'Pe durata abonamentului', text: 'Acces cât timp abonamentul este activ' },
        ],
      },
      {
        kind: 'cards',
        id: 'avantaje',
        eyebrow: 'Dincolo de volan',
        title: 'Tu alegi ce îți face ziua mai bună.',
        lead: 'Descoperă în Benefit Club oferte pentru mii de produse și servicii, online și în locațiile participante.',
        filters: {
          all: 'Toate avantajele',
          items: [
            { key: 'shopping', label: 'Cumpărături' },
            { key: 'lifestyle', label: 'Stil de viață' },
            { key: 'savings', label: 'Economii' },
          ],
        },
        cards: [
          { icon: 'shopping', category: 'shopping', title: 'Shopping & fashion', text: 'Haine, accesorii și produse de beauty. Descoperă ofertele înainte să cumperi.', value: 'Mai mult pentru bugetul tău' },
          { icon: 'sport', category: 'lifestyle', title: 'Sport & stare de bine', text: 'Explorează ofertele disponibile pentru mișcare, activități și timp pentru tine.', value: 'Investește în tine' },
          { icon: 'savings', category: 'savings', title: 'Cashback la cumpărături', text: 'Primești înapoi o parte din valoarea cumpărăturilor eligibile, conform ofertei.', value: 'Cumpărături care îți dau înapoi' },
          { icon: 'sun', category: 'lifestyle', title: 'Experiențe & timp liber', text: 'Idei pentru pauzele dintre zilele aglomerate: activități, relaxare și distracție.', value: 'Și viața de după program contează' },
          { icon: 'gift', category: 'shopping', title: 'Cadouri & surprize', text: 'Alege ceva pentru cei dragi și verifică ofertele din platformă înainte de achiziție.', value: 'Bucurii pentru tine și ai tăi' },
          { icon: 'percent', category: 'savings', title: 'Vouchere de reducere', text: 'Folosește discounturile disponibile la parteneri, urmând pașii fiecărei oferte.', value: 'Avantaje simplu de folosit' },
        ],
        note: 'Categoriile sunt orientative. Comercianții, ofertele, procentele de cashback și condițiile de utilizare sunt cele afișate în contul tău Benefit și se pot modifica.',
      },
      {
        kind: 'spotlight',
        eyebrow: 'Independent, cu avantaje în plus',
        title: 'Beneficii întâlnite în companii. Acum și pentru PFA-ul tău.',
        paragraphs: [
          'Benefit Edenred aduce într-o singură platformă avantaje pentru viața de zi cu zi. Prin parteneriatul RIDElance, ai acces la zona de oferte, reduceri și cashback, chiar dacă lucrezi pe cont propriu.',
        ],
        checks: [
          'Acces inclus pentru clienții PFA cu abonament plătit',
          'Un cont Benefit pe care îl folosești în ritmul tău',
          'Fără o taxă de intrare sau un abonament Benefit separat',
        ],
        card: {
          label: 'Beneficiul tău RIDElance',
          amount: { value: '0', unit: 'lei în plus pentru acces' },
          text: 'Pe toată durata abonamentului RIDElance activ.',
          checks: ['Oferte speciale și reduceri', 'Cashback la achizițiile eligibile', 'Vouchere de discount'],
          lines: ['Accesul este gratuit. Produsele și serviciile alese se achită separat, în condițiile ofertelor.'],
        },
      },
      {
        kind: 'steps',
        id: 'activare',
        eyebrow: 'Simplu, de la început',
        title: 'Un abonament. Mai multe motive de bucurie.',
        lead: 'Accesul Benefit face parte din experiența ta de client RIDElance.',
        items: [
          { title: 'Devii client RIDElance', text: 'Îți activezi abonamentul PFA prin plata acestuia. Accesul Benefit este inclus.' },
          { title: 'Îți este creat contul Benefit', text: 'RIDElance facilitează crearea contului tău în cadrul parteneriatului cu Benefit Edenred.' },
          { title: 'Alegi ce ți se potrivește', text: 'Intri în platformă și folosești ofertele disponibile, cât timp abonamentul RIDElance este activ.' },
        ],
      },
      {
        kind: 'callout',
        title: 'Un parteneriat care crește în ambele direcții.',
        text: 'Pe viitor, RIDElance va aduce propriile reduceri și beneficii în ecosistemul Benefit Edenred, pentru clienții acestuia. Vom anunța aici noile avantaje la lansare.',
        badge: 'În pregătire',
      },
      {
        kind: 'faq',
        eyebrow: 'Bine de știut',
        title: 'Întrebări mici. Răspunsuri clare.',
        lead: 'Tot ce trebuie să știi despre accesul tău Benefit prin RIDElance.',
        link: { label: 'Descoperă Benefit Edenred ↗', href: 'https://benefit.edenred.ro/' },
        items: [
          { q: 'Cine primește acces gratuit?', a: 'Orice utilizator PFA care devine client RIDElance cu un abonament plătit. Accesul este inclus pe toată durata în care abonamentul rămâne activ.' },
          { q: 'Plătesc ceva în plus pentru contul Benefit?', a: 'Nu. Nu ai taxă de intrare și nu trebuie să plătești un abonament separat către Benefit pentru accesul inclus prin RIDElance. Achizițiile făcute în platformă se plătesc separat, conform ofertelor alese.' },
          { q: 'Primesc un buget de cheltuit sau un abonament la sală gratuit?', a: 'Beneficiul inclus este accesul la ofertele, reducerile și cashback-ul disponibile în cont. Nu include automat un buget de cumpărături, bani încărcați în cont sau abonamente gratuite la servicii. Verifici în Benefit condițiile fiecărei oferte, inclusiv pentru sport și fitness.' },
          { q: 'Cum funcționează reducerile și cashback-ul?', a: 'Deschizi oferta în Benefit și urmezi instrucțiunile afișate. Reducerea, eligibilitatea pentru cashback, validarea și utilizarea acestuia depind de condițiile comerciantului și ale programului. Consultă oferta înainte să faci achiziția.' },
          { q: 'Ce se întâmplă dacă abonamentul RIDElance nu mai este activ?', a: 'Accesul oferit prin acest parteneriat este legat de abonamentul RIDElance activ. Dacă acesta încetează, beneficiul de acces nu mai este inclus. Pentru achiziții deja efectuate sau cashback în curs se aplică regulile Benefit și ale ofertei respective.' },
        ],
      },
    ],
    cta: {
      title: 'Pe cont propriu. Cu RIDElance de partea ta.',
      text: 'Adaugă mai multe avantaje zilelor tale, cu Benefit Edenred.',
      action: { label: 'Vreau beneficiile RIDElance', to: '/abonamente-preturi' },
    },
    footer: {
      left: 'Benefit Edenred · Partener al ecosistemului RIDElance',
      right: 'Condițiile accesului prin RIDElance sunt prezentate conform parteneriatului.',
      link: { label: 'Descrierea ofertelor Benefit Club ↗', href: 'https://benefit.edenred.ro/' },
    },
  },
]

export const getPartnerShowcase = (slug: string) => partnerShowcases.find((item) => item.slug === slug)
