import type { ReactNode } from 'react'
import { LuArrowDown, LuArrowUp, LuCopy, LuPlus, LuTrash2 } from 'react-icons/lu'

import type { CompanyPageBlock, PublicCompany } from '../../../../../../services/company.service'
import { CompanySite } from '../../../../../company/CompanySite'
import { blockDefinition, blockLabel, MAX_BLOCKS } from '../../../../../company/site/blocks'
import { Button, cx, IconButton } from '../../../../pfa-ui'
import { ScaledSite } from './ScaledSite'

/**
 * Pânza: pagina adevărată, cu blocurile pe care se poate apăsa. Uneltele stau în jurul blocurilor, nu
 * în ele, deci pagina publică nu știe nimic de editor.
 */
interface CanvasProps {
  company: PublicCompany
  phone: boolean
  selected: string | null
  onSelect: (id: string) => void
  onMove: (from: number, to: number) => void
  onDuplicate: (index: number) => void
  onRemove: (id: string) => void
  onAdd: (at: number) => void
}

export function Canvas({ company, phone, selected, onSelect, onMove, onDuplicate, onRemove, onAdd }: CanvasProps) {
  const blocks = company.content.site?.blocks ?? []
  const full = blocks.length >= MAX_BLOCKS

  const wrap = (block: CompanyPageBlock, node: ReactNode, index: number) => {
    const label = blockLabel(block)
    const on = selected === block.id
    return (
      <div key={block.id} data-block={block.id} className={cx('p-sb-block', on && 'is-on')} onClick={() => onSelect(block.id)}>
        {node}
        {on && (
          <div className="p-sb-tools" role="toolbar" aria-label={label} onClick={(event) => event.stopPropagation()}>
            <strong>{blockDefinition(block.type)!.label}</strong>
            <IconButton size="sm" icon={LuArrowUp} label="Mută mai sus" disabled={index === 0} onClick={() => onMove(index, index - 1)} />
            <IconButton size="sm" icon={LuArrowDown} label="Mută mai jos" disabled={index === blocks.length - 1} onClick={() => onMove(index, index + 1)} />
            {!blockDefinition(block.type)!.bound && <IconButton size="sm" icon={LuCopy} label="Dublează" disabled={full} onClick={() => onDuplicate(index)} />}
            <IconButton size="sm" icon={LuTrash2} label="Șterge" onClick={() => onRemove(block.id)} />
          </div>
        )}
        {!full && (
          <button
            type="button"
            className="p-sb-insert"
            aria-label={`Adaugă bloc după: ${label}`}
            onClick={(event) => {
              event.stopPropagation()
              onAdd(index + 1)
            }}
          >
            <LuPlus aria-hidden />
          </button>
        )}
      </div>
    )
  }

  return (
    <div className={cx('p-sb-canvas', phone && 'p-sb-canvas--phone')} role="region" aria-label="Pagina">
      <ScaledSite width={phone ? 390 : 1280}>
        <CompanySite company={company} preview wrapBlock={wrap} />
        {blocks.length === 0 && (
          <div className="p-sb-blank">
            <Button variant="primary" size="lg" icon={LuPlus} onClick={() => onAdd(0)}>Adaugă primul bloc</Button>
          </div>
        )}
      </ScaledSite>
    </div>
  )
}
