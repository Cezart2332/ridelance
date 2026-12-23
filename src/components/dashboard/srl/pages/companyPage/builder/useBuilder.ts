import { useCallback, useReducer } from 'react'

import type { CompanyPageBlock, CompanyPageBlockType, CompanyPageContent, CompanyPageSite, CompanyPageTheme, PickupLocation } from '../../../../../../services/company.service'
import { blockDefinition, freeId, newBlock, normalizeSite } from '../../../../../company/site/blocks'

/** Tot ce se editează pe pagina firmei, într-un singur obiect: un pas înapoi le aduce pe toate. */
export interface PageDraft {
  tagline: string
  publicDescription: string
  theme: CompanyPageTheme
  content: CompanyPageContent
  pickup: PickupLocation
}

interface History {
  past: PageDraft[]
  present: PageDraft
  future: PageDraft[]
  /** Câmpul scris ultima dată. Literele aceluiași câmp sunt un singur pas înapoi, nu douăzeci. */
  field: string | null
}

type Action =
  | { type: 'change'; change: (draft: PageDraft) => PageDraft; field: string | null }
  | { type: 'undo' }
  | { type: 'redo' }

const MAX_STEPS = 60

function reduce(state: History, action: Action): History {
  switch (action.type) {
    case 'undo':
      return state.past.length === 0
        ? state
        : { past: state.past.slice(0, -1), present: state.past[state.past.length - 1], future: [state.present, ...state.future], field: null }
    case 'redo':
      return state.future.length === 0
        ? state
        : { past: [...state.past, state.present], present: state.future[0], future: state.future.slice(1), field: null }
    default: {
      const present = action.change(state.present)
      if (present === state.present) return state
      const sameField = action.field !== null && action.field === state.field
      return { past: sameField ? state.past : [...state.past, state.present].slice(-MAX_STEPS), present, future: [], field: action.field }
    }
  }
}

export function useBuilder(initial: () => PageDraft) {
  const [state, dispatch] = useReducer(reduce, null, () => ({ past: [], present: initial(), future: [], field: null }) as History)

  /** `field` dă numele câmpului în care se scrie; fără el, fiecare schimbare e pasul ei. */
  const change = useCallback((apply: (draft: PageDraft) => PageDraft, field: string | null = null) => dispatch({ type: 'change', change: apply, field }), [])

  const changeSite = useCallback(
    (apply: (site: CompanyPageSite) => CompanyPageSite, field: string | null = null) =>
      change((draft) => {
        const site = normalizeSite(draft.content.site)
        const next = apply(site)
        return next === site ? draft : { ...draft, content: { ...draft.content, site: next } }
      }, field),
    [change],
  )

  return {
    draft: state.present,
    change,
    changeSite,
    undo: useCallback(() => dispatch({ type: 'undo' }), []),
    redo: useCallback(() => dispatch({ type: 'redo' }), []),
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
  }
}

/* ── Operațiile pe blocuri ── */

export function insertBlock(site: CompanyPageSite, type: CompanyPageBlockType, at: number): { site: CompanyPageSite; id: string } {
  const block = newBlock(type, { id: freeId(type, site.blocks) })
  return { site: { ...site, blocks: [...site.blocks.slice(0, at), block, ...site.blocks.slice(at)] }, id: block.id }
}

export function moveBlock(site: CompanyPageSite, from: number, to: number): CompanyPageSite {
  if (from === to || from < 0 || to < 0 || to >= site.blocks.length) return site
  const blocks = [...site.blocks]
  const [block] = blocks.splice(from, 1)
  blocks.splice(to, 0, block)
  return { ...site, blocks }
}

export function duplicateBlock(site: CompanyPageSite, index: number): { site: CompanyPageSite; id: string } | null {
  const source = site.blocks[index]
  if (!source || blockDefinition(source.type)?.bound) return null
  const copy = { ...source, id: freeId(source.type, site.blocks), items: source.items.map((item) => ({ ...item })) }
  return { site: { ...site, blocks: [...site.blocks.slice(0, index + 1), copy, ...site.blocks.slice(index + 1)] }, id: copy.id }
}

export const removeBlock = (site: CompanyPageSite, id: string): CompanyPageSite => ({ ...site, blocks: site.blocks.filter((block) => block.id !== id) })

export const patchBlock = (site: CompanyPageSite, id: string, patch: Partial<CompanyPageBlock>): CompanyPageSite => ({
  ...site,
  blocks: site.blocks.map((block) => (block.id === id ? { ...block, ...patch } : block)),
})
