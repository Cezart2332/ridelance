import type { ReactNode } from 'react'
import { LuArrowDown, LuArrowUp, LuImagePlus, LuPlus, LuTrash2 } from 'react-icons/lu'

import { uploadUrl } from '../../../../../../lib/api'
import type { CompanyPageBlock, CompanyPageBlockItem } from '../../../../../../services/company.service'
import { blockDefinition, MAX_ITEMS, newItem } from '../../../../../company/site/blocks'
import { Button, Field, IconButton, Input, Select, Textarea } from '../../../../pfa-ui'

/**
 * Conținutul propriu al unui bloc: titlu, text, fotografie, buton, elemente. Folosit de constructor
 * și de ecranul de verificare din administrare, unde se corectează același text.
 */
interface BlockFieldsProps {
  block: CompanyPageBlock
  onChange: (patch: Partial<CompanyPageBlock>, field?: string) => void
  /** Deschide biblioteca de fotografii. Fără ea, o fotografie se poate doar scoate. */
  pickImage?: (onPick: (url: string) => void) => void
}

const TARGETS = [
  { value: '', label: 'Fără buton' },
  { value: 'flota', label: 'Flota' },
  { value: 'contact', label: 'Contact' },
  { value: 'locatie', label: 'Unde ne găsiți' },
  { value: 'telefon', label: 'Sună' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'link', label: 'Altă adresă' },
]

export function BlockFields({ block, onChange, pickImage }: BlockFieldsProps) {
  const definition = blockDefinition(block.type)
  if (!definition) return null
  const { fields } = definition
  const items = fields?.items
  const button = block.type === 'hero' || fields?.button

  const patchItem = (index: number, patch: Partial<CompanyPageBlockItem>, field?: string) =>
    onChange({ items: block.items.map((item, i) => (i === index ? { ...item, ...patch } : item)) }, field && `items.${index}.${field}`)
  const moveItem = (index: number, step: number) => {
    const next = [...block.items]
    const [item] = next.splice(index, 1)
    next.splice(index + step, 0, item)
    onChange({ items: next })
  }

  return (
    <div className="p-stack" style={{ gap: 16 }}>
      <Field label="Titlu">
        <Input value={block.title} placeholder={definition.title} maxLength={120} onChange={(event) => onChange({ title: event.target.value }, 'title')} />
      </Field>

      {fields?.text && (
        <Field label="Text">
          <Textarea rows={5} value={block.text} maxLength={2000} onChange={(event) => onChange({ text: event.target.value }, 'text')} />
        </Field>
      )}

      {fields?.image && <ImageField label="Fotografie" url={block.imageUrl} onChange={(imageUrl) => onChange({ imageUrl })} pickImage={pickImage} />}

      {button && (
        <>
          <Field label="Butonul duce la">
            <Select
              aria-label="Butonul duce la"
              value={block.buttonTarget || (block.type === 'hero' ? 'flota' : '')}
              onValueChange={(buttonTarget) => onChange({ buttonTarget, buttonLabel: block.buttonLabel || (block.type === 'hero' ? '' : defaultLabel(buttonTarget)) })}
              options={block.type === 'hero' ? TARGETS.slice(1) : TARGETS}
            />
          </Field>
          {(block.buttonTarget || block.type === 'hero') && (
            <Field label="Textul butonului">
              <Input value={block.buttonLabel} placeholder={block.type === 'hero' ? 'Vezi mașinile' : undefined} maxLength={40} onChange={(event) => onChange({ buttonLabel: event.target.value }, 'button')} />
            </Field>
          )}
          {block.buttonTarget === 'link' && (
            <Field label="Adresa" error={block.buttonUrl && !/^https:\/\//i.test(block.buttonUrl) ? 'Adresa începe cu https://' : undefined}>
              <Input value={block.buttonUrl ?? ''} placeholder="https://" inputMode="url" maxLength={300} onChange={(event) => onChange({ buttonUrl: event.target.value || null }, 'url')} />
            </Field>
          )}
        </>
      )}

      {items && (
        <>
          {block.items.map((item, index) => (
            <Item
              key={index}
              label={`${items.add} ${index + 1}`}
              first={index === 0}
              last={index === block.items.length - 1}
              onMove={(step) => moveItem(index, step)}
              onRemove={() => onChange({ items: block.items.filter((_, i) => i !== index) })}
            >
              {items.image && <ImageField url={item.imageUrl} onChange={(imageUrl) => patchItem(index, { imageUrl })} pickImage={pickImage} />}
              {items.value && (
                <Field label={items.value}>
                  <Input value={item.value} maxLength={40} onChange={(event) => patchItem(index, { value: event.target.value }, 'value')} />
                </Field>
              )}
              {items.title && (
                <Field label={items.title}>
                  <Input value={item.title} maxLength={120} onChange={(event) => patchItem(index, { title: event.target.value }, 'title')} />
                </Field>
              )}
              {items.text && (
                <Field label={items.text}>
                  <Textarea rows={3} value={item.text} maxLength={600} onChange={(event) => patchItem(index, { text: event.target.value }, 'text')} />
                </Field>
              )}
            </Item>
          ))}
          {/* O fotografie nouă se alege din bibliotecă; un rând gol n-ar avea ce arăta. */}
          {(pickImage || !items.image) && (
            <Button
              icon={LuPlus}
              disabled={block.items.length >= MAX_ITEMS}
              onClick={() =>
                items.image
                  ? pickImage?.((imageUrl) => onChange({ items: [...block.items, newItem({ imageUrl })] }))
                  : onChange({ items: [...block.items, newItem()] })
              }
            >
              {block.items.length >= MAX_ITEMS ? `Maximum ${MAX_ITEMS}` : `Adaugă ${items.add.toLowerCase()}`}
            </Button>
          )}
        </>
      )}
    </div>
  )
}

const defaultLabel = (target: string) => (target ? TARGETS.find((entry) => entry.value === target)!.label : '')

function Item({ label, first, last, onMove, onRemove, children }: { label: string; first: boolean; last: boolean; onMove: (step: number) => void; onRemove: () => void; children: ReactNode }) {
  return (
    <div className="p-sb-item" role="group" aria-label={label}>
      <div className="p-sb-item__head">
        <strong>{label}</strong>
        <IconButton size="sm" icon={LuArrowUp} label={`Mută mai sus: ${label}`} disabled={first} onClick={() => onMove(-1)} />
        <IconButton size="sm" icon={LuArrowDown} label={`Mută mai jos: ${label}`} disabled={last} onClick={() => onMove(1)} />
        <IconButton size="sm" icon={LuTrash2} label={`Șterge: ${label}`} onClick={onRemove} />
      </div>
      {children}
    </div>
  )
}

function ImageField({ label, url, onChange, pickImage }: { label?: string; url: string | null; onChange: (url: string | null) => void; pickImage?: BlockFieldsProps['pickImage'] }) {
  if (!url && !pickImage) return null
  return (
    <div>
      {label && <div className="p-sb-label">{label}</div>}
      <div className="p-sb-photo">
        {url && <img src={uploadUrl(url)} alt="" />}
        <div className="p-row p-row--wrap" style={{ gap: 8 }}>
          {pickImage && <Button size="sm" icon={LuImagePlus} onClick={() => pickImage(onChange)}>{url ? 'Schimbă' : 'Alege fotografia'}</Button>}
          {url && <Button size="sm" icon={LuTrash2} onClick={() => onChange(null)}>Scoate</Button>}
        </div>
      </div>
    </div>
  )
}
