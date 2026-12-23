import type {
  CompanyPageBlock,
  CompanyPageBlockItem,
  CompanyPageBlockType,
  CompanyPageSite,
  PublicCompany,
} from '../../../services/company.service'
import { hasPin } from '../sections'
import { normalizeStyle, TONES } from './style'

/**
 * Blocurile din care se construiește site-ul unei firme.
 *
 * Două feluri. Cele **legate** (`bound`) apar o singură dată și arată un câmp al paginii: descrierea,
 * avantajele, programul, flota. Textul lor stă într-un singur loc, oricâte aranjamente ar încerca
 * omul, și schimbarea template-ului nu-l atinge. Cele **libere** își poartă conținutul în ele și se
 * pot pune de câte ori e nevoie.
 *
 * Tipurile sunt dublate pe server, în `CompanyPageBlocks`; aranjamentele nu, acolo sunt doar chei.
 */

export interface BlockVariant {
  id: string
  label: string
}

/** Ce câmpuri are un element al blocului, cu eticheta din editor. */
export interface ItemFields {
  add: string
  title?: string
  value?: string
  text?: string
  image?: boolean
}

export interface BlockDefinition {
  type: CompanyPageBlockType
  label: string
  /** Titlul din pagină cât timp omul n-a scris altul. */
  title: string
  bound: boolean
  variants: BlockVariant[]
  /** Apare în meniul de sus. */
  menu: boolean
  fields?: { text?: boolean; image?: boolean; button?: boolean; items?: ItemFields }
}

export const BLOCKS: BlockDefinition[] = [
  {
    type: 'hero', label: 'Antet', title: '', bound: true, menu: false,
    variants: [
      { id: 'impartit', label: 'Împărțit' },
      { id: 'acoperire', label: 'Fotografie mare' },
      { id: 'centrat', label: 'Centrat' },
      { id: 'tipografic', label: 'Text mare' },
      { id: 'revista', label: 'Revistă' },
      { id: 'panou', label: 'Panou colorat' },
      { id: 'colaj', label: 'Colaj' },
    ],
  },
  {
    type: 'despre', label: 'Despre', title: 'Despre noi', bound: true, menu: true,
    variants: [
      { id: 'card', label: 'Card' },
      { id: 'coloane', label: 'Două coloane' },
      { id: 'citat', label: 'Text mare' },
    ],
  },
  {
    type: 'avantaje', label: 'De ce noi', title: 'De ce noi', bound: true, menu: true,
    variants: [
      { id: 'carduri', label: 'Carduri' },
      { id: 'iconite', label: 'Iconițe' },
      { id: 'lista', label: 'Listă' },
      { id: 'numere', label: 'Numere mari' },
    ],
  },
  {
    type: 'flota', label: 'Flota', title: 'Flota', bound: true, menu: true,
    variants: [
      { id: 'harta', label: 'Cu hartă' },
      { id: 'grila', label: 'Grilă' },
      { id: 'lista', label: 'Listă' },
      { id: 'banda', label: 'Bandă' },
    ],
  },
  {
    type: 'text', label: 'Text și fotografie', title: '', bound: false, menu: true,
    fields: { text: true, image: true, button: true },
    variants: [
      { id: 'dreapta', label: 'Foto dreapta' },
      { id: 'stanga', label: 'Foto stânga' },
      { id: 'sus', label: 'Foto sus' },
      { id: 'simplu', label: 'Doar text' },
    ],
  },
  {
    type: 'galerie', label: 'Galerie', title: '', bound: false, menu: true,
    fields: { items: { add: 'Fotografie', title: 'Descriere', image: true } },
    variants: [
      { id: 'grila', label: 'Grilă' },
      { id: 'mozaic', label: 'Mozaic' },
      { id: 'banda', label: 'Bandă' },
    ],
  },
  {
    type: 'cifre', label: 'Cifre', title: '', bound: false, menu: false,
    fields: { items: { add: 'Cifră', value: 'Cifra', title: 'Ce înseamnă' } },
    variants: [
      { id: 'rand', label: 'Pe rând' },
      { id: 'carduri', label: 'Carduri' },
    ],
  },
  {
    type: 'pasi', label: 'Pași', title: '', bound: false, menu: true,
    fields: { items: { add: 'Pas', title: 'Titlu', text: 'Explicație' } },
    variants: [
      { id: 'carduri', label: 'Carduri' },
      { id: 'linie', label: 'Pe verticală' },
    ],
  },
  {
    type: 'tarife', label: 'Tarife', title: '', bound: false, menu: true,
    fields: { items: { add: 'Tarif', title: 'Nume', value: 'Preț', text: 'Ce include' } },
    variants: [
      { id: 'carduri', label: 'Carduri' },
      { id: 'lista', label: 'Listă' },
    ],
  },
  {
    type: 'recenzii', label: 'Recenzii', title: '', bound: false, menu: false,
    fields: { items: { add: 'Recenzie', title: 'Nume', text: 'Ce a scris' } },
    variants: [
      { id: 'carduri', label: 'Carduri' },
      { id: 'citat', label: 'Citate mari' },
    ],
  },
  {
    type: 'banner', label: 'Banner', title: '', bound: false, menu: false,
    fields: { text: true, image: true, button: true },
    variants: [
      { id: 'bloc', label: 'Colorat' },
      { id: 'foto', label: 'Cu fotografie' },
      { id: 'simplu', label: 'Simplu' },
    ],
  },
  {
    type: 'program', label: 'Program și zone', title: 'Program și zone de predare', bound: true, menu: true,
    variants: [
      { id: 'tabel', label: 'Tabel' },
      { id: 'carduri', label: 'Carduri' },
    ],
  },
  {
    type: 'intrebari', label: 'Întrebări frecvente', title: 'Întrebări frecvente', bound: true, menu: true,
    variants: [
      { id: 'acordeon', label: 'Se deschid' },
      { id: 'coloane', label: 'Coloane' },
    ],
  },
  {
    type: 'locatie', label: 'Unde ne găsiți', title: 'Unde ne găsiți', bound: true, menu: true,
    variants: [
      { id: 'impartit', label: 'Hartă alături' },
      { id: 'harta', label: 'Hartă lată' },
    ],
  },
  {
    type: 'contact', label: 'Contact', title: 'Contact', bound: true, menu: true,
    variants: [
      { id: 'card', label: 'Card' },
      { id: 'impartit', label: 'Împărțit' },
      { id: 'centrat', label: 'Centrat' },
    ],
  },
]

export const MAX_BLOCKS = 24
export const MAX_ITEMS = 12

export const blockDefinition = (type: string): BlockDefinition | undefined => BLOCKS.find((definition) => definition.type === type)

export function newBlock(type: CompanyPageBlockType, extra: Partial<CompanyPageBlock> = {}): CompanyPageBlock {
  return {
    id: type,
    type,
    variant: blockDefinition(type)!.variants[0].id,
    tone: 'fara',
    title: '',
    text: '',
    imageUrl: null,
    buttonLabel: '',
    buttonTarget: '',
    buttonUrl: null,
    items: [],
    hidden: false,
    ...extra,
  }
}

export const newItem = (extra: Partial<CompanyPageBlockItem> = {}): CompanyPageBlockItem => ({ title: '', text: '', value: '', imageUrl: null, ...extra })

/** Prima ancoră liberă: `text-1`, `text-2`… Cele legate se numesc ca tipul lor. */
export function freeId(type: CompanyPageBlockType, taken: readonly { id: string }[]): string {
  if (blockDefinition(type)?.bound) return type
  let number = 1
  while (taken.some((block) => block.id === `${type}-${number}`)) number += 1
  return `${type}-${number}`
}

/** Aranjamentul paginilor de dinainte de constructor. */
const CLASSIC: CompanyPageBlockType[] = ['hero', 'despre', 'avantaje', 'flota', 'program', 'intrebari', 'locatie', 'contact']

export function normalizeSite(site: CompanyPageSite | null | undefined): CompanyPageSite {
  if (!site) {
    return { template: 'clasic', style: normalizeStyle(null), blocks: CLASSIC.map((type) => newBlock(type)) }
  }
  return {
    template: site.template,
    style: normalizeStyle(site.style),
    blocks: site.blocks.flatMap((block) => {
      const definition = blockDefinition(block.type)
      // Un tip mai nou decât aplicația nu se poate desena; restul paginii rămâne.
      if (!definition) return []
      const variant = definition.variants.some((entry) => entry.id === block.variant) ? block.variant : definition.variants[0].id
      const tone = TONES.some((entry) => entry.id === block.tone) ? block.tone : TONES[0].id
      return [{ ...newBlock(block.type), ...block, variant, tone, items: block.items ?? [] }]
    }),
  }
}

/** Elementele care au ce arăta. */
export function filledItems(block: CompanyPageBlock): CompanyPageBlockItem[] {
  if (block.type === 'galerie') return block.items.filter((item) => item.imageUrl)
  if (block.type === 'cifre') return block.items.filter((item) => item.value.trim())
  if (block.type === 'recenzii') return block.items.filter((item) => item.text.trim())
  return block.items.filter((item) => item.title.trim() || item.text.trim())
}

/**
 * Are blocul ce arăta?
 *
 * Aceeași regulă pentru vizitator și pentru meniul de sus. Antetul, flota și contactul au mereu;
 * un bloc gol nu apare pe pagină, iar în editor își spune singur ce-i lipsește.
 */
export function isFilled(block: CompanyPageBlock, company: PublicCompany): boolean {
  const { content, pickup } = company
  switch (block.type) {
    case 'hero':
    case 'flota':
    case 'contact':
      return true
    case 'despre':
      return Boolean(company.publicDescription?.trim())
    case 'avantaje':
      return content.highlights.length > 0
    case 'program':
      return content.schedule.length > 0 || content.coverageAreas.length > 0 || Boolean(content.coverageNote?.trim())
    case 'intrebari':
      return content.faq.length > 0
    case 'locatie':
      // Și cu adresa singură, fără pin: „București, Sector 3” e tot un răspuns.
      return Boolean(pickup.address?.trim()) || Boolean(pickup.note?.trim()) || hasPin(pickup)
    case 'text':
    case 'banner':
      return Boolean(block.title.trim() || block.text.trim() || block.imageUrl)
    default:
      return filledItems(block).length > 0
  }
}

/** Numele blocului în meniu și în lista editorului. */
export function blockLabel(block: CompanyPageBlock): string {
  const definition = blockDefinition(block.type)
  return (definition?.bound ? '' : block.title.trim()) || (definition?.label ?? block.type)
}
