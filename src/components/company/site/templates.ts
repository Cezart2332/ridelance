import type {
  CompanyPageBlock,
  CompanyPageBlockItem,
  CompanyPageBlockType,
  CompanyPageContent,
  CompanyPageSite,
  CompanyPageStyle,
  CompanyPageTheme,
} from '../../../services/company.service'
import { DEFAULT_COMPANY_THEME } from '../companyTheme'
import { blockDefinition, freeId, newBlock, newItem } from './blocks'
import { normalizeStyle } from './style'

/**
 * Template-urile site-ului de firmă. Folosite doar în constructor: pagina publică nu le încarcă.
 *
 * Un template e un aranjament de blocuri, un stil și o paletă. Diferă toate trei, dinadins: câteva
 * recolorări ale aceleiași pagini ar fi fost un singur template. Textele din ele sunt neutre — nu
 * promit nimic în numele firmei, iar cifrele, tarifele și recenziile rămân goale, de completat.
 */

export interface Palette {
  id: string
  label: string
  theme: CompanyPageTheme
}

const palette = (
  id: string,
  label: string,
  [accent, background, surface, text, buttonText]: [string, string, string, string, string],
  heroOverlay: string,
  heroOverlayOpacity = 30,
): Palette => ({ id, label, theme: { accent, background, surface, text, buttonText, heroOverlay, heroOverlayOpacity } })

export const PALETTES: Palette[] = [
  { id: 'ridelance', label: 'RIDElance', theme: DEFAULT_COMPANY_THEME },
  palette('ocean', 'Ocean', ['#0B6E99', '#FFFFFF', '#F0F7FA', '#0F2A3A', '#FFFFFF'], '#062634'),
  palette('noapte', 'Noapte', ['#7DD3FC', '#0F172A', '#16233C', '#E8EEF9', '#0B1220'], '#020617', 45),
  palette('smarald', 'Smarald', ['#0B7A55', '#FFFFFF', '#F0FAF5', '#12241C', '#FFFFFF'], '#052E22'),
  palette('padure', 'Pădure', ['#C8E07A', '#14251D', '#1C3228', '#EFF5E9', '#14251D'], '#0A1610', 40),
  palette('chihlimbar', 'Chihlimbar', ['#B45309', '#FFFDF8', '#FBF1E0', '#2A1C08', '#FFFFFF'], '#2A1C08'),
  palette('grafit', 'Grafit', ['#D13328', '#F7F7F8', '#FFFFFF', '#1B1B1F', '#FFFFFF'], '#101014', 35),
  palette('indigo', 'Indigo', ['#4F46E5', '#FBFBFF', '#F1F0FE', '#191735', '#FFFFFF'], '#191735'),
  palette('nisip', 'Nisip', ['#8A5A2B', '#F6F0E6', '#FFFBF3', '#2E2419', '#FFFFFF'], '#2E2419'),
  palette('hartie', 'Hârtie', ['#1F4D3A', '#F4F1EA', '#FFFFFF', '#1C1B18', '#FFFFFF'], '#1C1B18'),
  palette('mono', 'Alb-negru', ['#111111', '#FFFFFF', '#F4F4F4', '#111111', '#FFFFFF'], '#000000'),
  palette('carbon', 'Carbon', ['#FFFFFF', '#0E0E10', '#19191C', '#F4F4F5', '#0E0E10'], '#000000', 35),
  palette('neon', 'Neon', ['#C6FF3D', '#0B0D0A', '#151912', '#F3F7EC', '#0B0D0A'], '#0B0D0A', 40),
  palette('rubin', 'Rubin', ['#FF5470', '#130A0E', '#1F1217', '#FBEFF2', '#130A0E'], '#130A0E', 40),
  palette('portocala', 'Portocală', ['#C2410C', '#FFFFFF', '#FFF1E8', '#1D130C', '#FFFFFF'], '#1D130C'),
  palette('lamaie', 'Lămâie', ['#17160F', '#FFD600', '#FFE24D', '#17160F', '#FFD600'], '#17160F'),
  palette('lavanda', 'Lavandă', ['#7C3AED', '#FCFAFF', '#F3EDFF', '#251A3A', '#FFFFFF'], '#251A3A'),
  palette('coral', 'Coral', ['#C2412D', '#FFF8F4', '#FFECE4', '#3A1D16', '#FFFFFF'], '#3A1D16'),
]

const themeOf = (id: string): CompanyPageTheme => PALETTES.find((entry) => entry.id === id)!.theme

export interface SiteTemplate {
  id: string
  label: string
  style: CompanyPageStyle
  theme: CompanyPageTheme
  blocks: CompanyPageBlock[]
}

type Draft = [type: CompanyPageBlockType, variant: string, extra?: Partial<CompanyPageBlock>]

function build(blocks: Draft[]): CompanyPageBlock[] {
  const done: CompanyPageBlock[] = []
  for (const [type, variant, extra] of blocks) {
    done.push(newBlock(type, { id: freeId(type, done), variant, ...extra }))
  }
  return done
}

const template = (id: string, label: string, theme: string, style: Partial<CompanyPageStyle>, blocks: Draft[]): SiteTemplate => ({
  id,
  label,
  theme: themeOf(theme),
  style: normalizeStyle(style),
  blocks: build(blocks),
})

const STEPS: Partial<CompanyPageBlock> = {
  title: 'Cum închiriezi',
  items: [
    newItem({ title: 'Alegi mașina', text: 'Vezi mașinile și prețul pe săptămână.' }),
    newItem({ title: 'Trimiți cererea', text: 'Ne scrii direct sau din anunțul mașinii.' }),
    newItem({ title: 'Ridici mașina', text: 'Semnăm contractul și primești cheile.' }),
  ],
}

const ASK: Partial<CompanyPageBlock> = { title: 'Cauți o mașină pentru ridesharing?', buttonLabel: 'Scrie-ne', buttonTarget: 'contact' }

export const TEMPLATES: SiteTemplate[] = [
  template('clasic', 'Clasic', 'ocean', {}, [
    ['hero', 'impartit'], ['despre', 'card'], ['avantaje', 'carduri'], ['flota', 'harta'],
    ['program', 'tabel'], ['intrebari', 'acordeon'], ['locatie', 'impartit'], ['contact', 'card'],
  ]),
  template('nocturn', 'Nocturn', 'noapte', { font: 'sport', corners: 'discret', titles: 'majuscule', nav: 'contrast', cards: 'plin' }, [
    ['hero', 'acoperire'], ['cifre', 'rand', { tone: 'suprafata' }], ['flota', 'grila'], ['pasi', 'carduri', STEPS],
    ['avantaje', 'lista'], ['banner', 'bloc', ASK], ['intrebari', 'acordeon'], ['locatie', 'harta'], ['contact', 'impartit', { tone: 'suprafata' }],
  ]),
  template('atelier', 'Atelier', 'nisip', { font: 'elegant', corners: 'drept', cards: 'linie', buttons: 'linie', align: 'centru', nav: 'centrat', width: 'normal', spacing: 'aerisit' }, [
    ['hero', 'centrat'], ['despre', 'citat'], ['flota', 'lista'], ['galerie', 'mozaic'],
    ['program', 'tabel', { tone: 'suprafata' }], ['recenzii', 'citat'], ['contact', 'centrat'],
  ]),
  template('energie', 'Energie', 'portocala', { font: 'puternic', corners: 'discret', buttons: 'colt', titles: 'majuscule', cards: 'plin', spacing: 'compact' }, [
    ['hero', 'panou'], ['pasi', 'carduri', STEPS], ['flota', 'banda'], ['avantaje', 'numere', { tone: 'contrast' }],
    ['tarife', 'carduri'], ['banner', 'bloc', ASK], ['program', 'carduri'], ['contact', 'impartit'],
  ]),
  template('esenta', 'Esență', 'mono', { font: 'modern', corners: 'drept', cards: 'linie', buttons: 'linie', nav: 'minimal', spacing: 'aerisit' }, [
    ['hero', 'tipografic'], ['flota', 'lista'], ['despre', 'coloane'], ['avantaje', 'lista'], ['intrebari', 'coloane'], ['contact', 'impartit'],
  ]),
  template('revista', 'Revistă', 'hartie', { font: 'editorial', corners: 'drept', cards: 'linie', nav: 'centrat', width: 'normal', spacing: 'aerisit' }, [
    ['hero', 'revista'], ['despre', 'coloane'], ['text', 'dreapta', { title: 'Mașinile noastre', buttonLabel: 'Vezi flota', buttonTarget: 'flota' }],
    ['flota', 'grila'], ['galerie', 'banda'], ['recenzii', 'citat', { tone: 'accent' }], ['locatie', 'impartit'], ['contact', 'centrat'],
  ]),
  template('prieten', 'Prietenos', 'lavanda', { font: 'prietenos', corners: 'moale', buttons: 'pastila', cards: 'umbra', nav: 'plutitor', pattern: 'degrade' }, [
    ['hero', 'colaj'], ['avantaje', 'iconite'], ['pasi', 'carduri', STEPS], ['flota', 'grila'],
    ['recenzii', 'carduri', { tone: 'suprafata' }], ['intrebari', 'coloane'], ['banner', 'bloc', ASK], ['contact', 'card'],
  ]),
  template('volt', 'Volt', 'neon', { font: 'tehnic', corners: 'rotunjit', buttons: 'pastila', cards: 'contur', nav: 'plutitor', pattern: 'grila' }, [
    ['hero', 'tipografic'], ['cifre', 'carduri'], ['flota', 'banda'], ['pasi', 'linie', STEPS],
    ['avantaje', 'carduri'], ['locatie', 'harta'], ['contact', 'centrat', { tone: 'accent' }],
  ]),
  template('catalog', 'Catalog', 'grafit', { font: 'modern', corners: 'discret', cards: 'umbra', spacing: 'compact' }, [
    ['flota', 'grila'], ['tarife', 'lista'], ['program', 'tabel', { tone: 'suprafata' }], ['intrebari', 'acordeon'], ['locatie', 'impartit'], ['contact', 'card'],
  ]),
  template('cartier', 'De cartier', 'smarald', { font: 'expresiv', corners: 'moale', buttons: 'contur', cards: 'plin', titles: 'marcat', width: 'normal' }, [
    ['hero', 'impartit'], ['locatie', 'impartit'], ['program', 'carduri'], ['flota', 'grila'],
    ['text', 'stanga', { title: 'Cine suntem' }], ['pasi', 'linie', { ...STEPS, tone: 'suprafata' }], ['contact', 'card'],
  ]),
  template('premium', 'Premium', 'carbon', { font: 'editorial', corners: 'drept', buttons: 'contur', cards: 'linie', align: 'centru', nav: 'centrat', spacing: 'aerisit' }, [
    ['hero', 'acoperire'], ['despre', 'citat'], ['flota', 'grila'], ['galerie', 'grila'], ['avantaje', 'iconite'], ['contact', 'centrat', { tone: 'contrast' }],
  ]),
  template('terminal', 'Terminal', 'padure', { font: 'mono', corners: 'drept', cards: 'contur', titles: 'bara', nav: 'bara', pattern: 'puncte', width: 'normal' }, [
    ['hero', 'revista'], ['flota', 'lista'], ['avantaje', 'numere'], ['tarife', 'lista'], ['intrebari', 'acordeon'], ['contact', 'impartit'],
  ]),
  template('pop', 'Pop', 'lamaie', { font: 'puternic', corners: 'moale', buttons: 'pastila', cards: 'contur', titles: 'marcat', align: 'centru', spacing: 'normal' }, [
    ['hero', 'centrat', { tone: 'accent' }], ['avantaje', 'iconite'], ['flota', 'banda'], ['pasi', 'carduri', { ...STEPS, tone: 'contrast' }],
    ['galerie', 'mozaic'], ['intrebari', 'acordeon'], ['contact', 'centrat'],
  ]),
  template('cartevizita', 'Carte de vizită', 'indigo', { font: 'tehnic', corners: 'rotunjit', cards: 'plin', nav: 'minimal', width: 'ingust' }, [
    ['hero', 'panou'], ['flota', 'banda'], ['contact', 'card'],
  ]),
]

/** Un site gol: omul pune fiecare bloc. */
export const BLANK: SiteTemplate = { id: 'zero', label: 'De la zero', style: normalizeStyle({ font: 'modern' }), theme: themeOf('mono'), blocks: [] }

const textOf = (block: CompanyPageBlock) => JSON.stringify([block.title, block.text, block.buttonLabel, block.items.map(itemText)])
const itemText = (item: CompanyPageBlockItem) => [item.title, item.text, item.value, item.imageUrl]
const DEFAULT_TEXTS = new Set(TEMPLATES.flatMap((entry) => entry.blocks).map((block) => `${block.type}${textOf(block)}`))

/** A scris omul ceva în bloc, sau e tot ce a venit cu un template? */
function isOwnWork(block: CompanyPageBlock): boolean {
  return Boolean(block.imageUrl) || !DEFAULT_TEXTS.has(`${block.type}${textOf(block)}`)
}

/**
 * Trece site-ul pe alt template fără să piardă ce a scris omul.
 *
 * Blocurile legate își au textul în câmpurile paginii, deci rămâne oricum. Un bloc liber completat
 * ia locul celui de același fel din template, iar dacă template-ul nu are unul, intră înainte de
 * contact.
 */
export function applyTemplate(site: CompanyPageSite | null | undefined, next: SiteTemplate): CompanyPageSite {
  if (next.id === BLANK.id) return { template: next.id, style: next.style, blocks: [] }

  const current = site?.blocks ?? []
  const own = current.filter((block) => !blockDefinition(block.type)?.bound && isOwnWork(block))
  const blocks = next.blocks.map((block) => {
    if (blockDefinition(block.type)?.bound) {
      const old = current.find((entry) => entry.type === block.type)
      return old
        ? { ...block, title: old.title, buttonLabel: old.buttonLabel, buttonTarget: old.buttonTarget, buttonUrl: old.buttonUrl, hidden: old.hidden }
        : block
    }
    const index = own.findIndex((entry) => entry.type === block.type)
    if (index < 0) return block
    const [mine] = own.splice(index, 1)
    return { ...mine, id: block.id, variant: block.variant, tone: block.tone }
  })

  for (const mine of own) {
    const contact = blocks.findIndex((block) => block.type === 'contact')
    blocks.splice(contact < 0 ? blocks.length : contact, 0, { ...mine, id: freeId(mine.type, blocks) })
  }
  return { template: next.id, style: next.style, blocks }
}

/** Completează golurile cu text de probă, pentru miniaturi. Nu ajunge niciodată în pagina omului. */
export function demoContent(content: CompanyPageContent, site: CompanyPageSite, photos: string[]): CompanyPageContent {
  const photo = (index: number) => photos[index % photos.length] ?? null
  const items: Partial<Record<CompanyPageBlockType, CompanyPageBlockItem[]>> = {
    cifre: [['24', 'mașini'], ['7', 'zile din 7'], ['3', 'orașe']].map(([value, title]) => newItem({ value, title })),
    tarife: [['Hibrid', '900 lei'], ['Electric', '1.300 lei'], ['GPL', '650 lei']].map(([title, value]) => newItem({ title, value, text: 'pe săptămână' })),
    recenzii: ['Text de recenzie, pe două rânduri, ca exemplu.', 'Alt text de recenzie, ca exemplu.', 'Încă un text, ca exemplu.'].map((text) => newItem({ text, title: 'Nume' })),
    galerie: [0, 1, 2, 3, 4, 5].map((index) => newItem({ imageUrl: photo(index) })),
  }
  return {
    ...content,
    highlights: content.highlights.length > 0 ? content.highlights : [
      { iconKey: 'car', title: 'Mașini verificate', text: 'Revizie și acte la zi.' },
      { iconKey: 'clock', title: 'Predare rapidă', text: 'Contract semnat pe loc.' },
      { iconKey: 'wallet', title: 'Preț clar', text: 'Plată săptămânală.' },
    ],
    schedule: content.schedule.length > 0 ? content.schedule : [{ day: 'Luni – Vineri', hours: '09:00 – 18:00' }, { day: 'Sâmbătă', hours: '10:00 – 14:00' }],
    coverageAreas: content.coverageAreas.length > 0 ? content.coverageAreas : ['București', 'Ilfov'],
    faq: content.faq.length > 0 ? content.faq : [
      { question: 'Ce acte îmi trebuie?', answer: 'Text de exemplu.' },
      { question: 'Cum plătesc?', answer: 'Text de exemplu.' },
      { question: 'Pot schimba mașina?', answer: 'Text de exemplu.' },
    ],
    site: {
      ...site,
      blocks: site.blocks.map((block) => ({
        ...block,
        text: block.text || (block.type === 'text' ? 'Un paragraf despre firmă, scris de tine, lângă o fotografie din flotă.' : ''),
        imageUrl: block.imageUrl ?? (block.type === 'text' ? photo(1) : null),
        items: block.items.length > 0 ? block.items : items[block.type] ?? [],
      })),
    },
  }
}
