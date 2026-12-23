import { useState } from 'react'
import { LuArrowDown, LuArrowUp, LuEye, LuEyeOff, LuGripVertical, LuPlus } from 'react-icons/lu'

import type { CompanyPageBlock, CompanyPageBlockType } from '../../../../../../services/company.service'
import { blockLabel, BLOCKS, MAX_BLOCKS } from '../../../../../company/site/blocks'
import { Button, cx, IconButton } from '../../../../pfa-ui'
import { BLOCK_ICONS } from './blockIcons'

/** Blocurile paginii, în ordinea lor. Se trag cu mouse-ul sau se mută cu săgețile. */
interface BlockListProps {
  blocks: CompanyPageBlock[]
  onOpen: (id: string) => void
  onMove: (from: number, to: number) => void
  onToggle: (block: CompanyPageBlock) => void
  onAdd: () => void
}

export function BlockList({ blocks, onOpen, onMove, onToggle, onAdd }: BlockListProps) {
  const [dragged, setDragged] = useState<number | null>(null)
  const [over, setOver] = useState<number | null>(null)

  return (
    <div className="p-stack" style={{ gap: 14 }}>
      <Button variant="primary" block icon={LuPlus} disabled={blocks.length >= MAX_BLOCKS} onClick={onAdd}>Adaugă bloc</Button>
      <ul className="p-sb-list" aria-label="Blocurile paginii">
        {blocks.map((block, index) => {
          const Icon = BLOCK_ICONS[block.type]
          const label = blockLabel(block)
          return (
            <li
              key={block.id}
              draggable
              className={cx(block.hidden && 'is-hidden', dragged === index && 'is-dragged', over === index && dragged !== null && dragged !== index && (dragged < index ? 'is-after' : 'is-before'))}
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = 'move'
                event.dataTransfer.setData('text/plain', block.id)
                setDragged(index)
              }}
              onDragOver={(event) => {
                if (dragged === null) return
                event.preventDefault()
                setOver(index)
              }}
              onDrop={(event) => {
                event.preventDefault()
                if (dragged !== null) onMove(dragged, index)
              }}
              onDragEnd={() => {
                setDragged(null)
                setOver(null)
              }}
            >
              <LuGripVertical aria-hidden className="p-sb-list__grip" />
              <button type="button" className="p-sb-list__open" onClick={() => onOpen(block.id)}>
                <Icon aria-hidden />
                <span>{label}</span>
              </button>
              <IconButton size="sm" icon={LuArrowUp} label={`Mută mai sus: ${label}`} disabled={index === 0} onClick={() => onMove(index, index - 1)} />
              <IconButton size="sm" icon={LuArrowDown} label={`Mută mai jos: ${label}`} disabled={index === blocks.length - 1} onClick={() => onMove(index, index + 1)} />
              <IconButton size="sm" icon={block.hidden ? LuEyeOff : LuEye} label={`${block.hidden ? 'Arată' : 'Ascunde'}: ${label}`} onClick={() => onToggle(block)} />
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** Ce se poate pune în pagină. Un bloc legat, deja pus, nu mai apare. */
export function BlockPalette({ blocks, onPick }: { blocks: CompanyPageBlock[]; onPick: (type: CompanyPageBlockType) => void }) {
  return (
    <div className="p-sb-palette-grid">
      {BLOCKS.filter((definition) => !definition.bound || !blocks.some((block) => block.type === definition.type)).map((definition) => {
        const Icon = BLOCK_ICONS[definition.type]
        return (
          <button key={definition.type} type="button" onClick={() => onPick(definition.type)}>
            <Icon aria-hidden />
            {definition.label}
          </button>
        )
      })}
    </div>
  )
}
