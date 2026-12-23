import { LuArrowLeft, LuCopy, LuExternalLink, LuSparkles, LuTrash2 } from 'react-icons/lu'

import { SRL_PATHS } from '../../../../../../config/srlNavigation'
import type { CompanyPageBlock } from '../../../../../../services/company.service'
import { blockDefinition } from '../../../../../company/site/blocks'
import { TONES } from '../../../../../company/site/style'
import { Button, Field, IconButton, Input, Textarea } from '../../../../pfa-ui'
import { CompanyCoverPanel } from '../CompanyCoverPanel'
import { PageLocationPanel } from '../PageLocationPanel'
import { PageSectionsPanel, type PageList } from '../PageSectionsPanel'
import { BlockFields } from './BlockFields'
import { Choice } from './StylePanel'
import type { PageDraft } from './useBuilder'

/** Setările blocului ales: cum e aranjat, ce fundal are și ce scrie în el. */
interface BlockPanelProps {
  block: CompanyPageBlock
  draft: PageDraft
  coverUrl: string | null
  onCover: (url: string | null) => void
  onBlock: (patch: Partial<CompanyPageBlock>, field?: string) => void
  onDraft: (patch: Partial<PageDraft>, field?: string) => void
  pickImage: (onPick: (url: string) => void) => void
  onAi: () => void
  onBack: () => void
  onDuplicate: () => void
  onRemove: () => void
}

const LISTS: Partial<Record<CompanyPageBlock['type'], PageList[]>> = {
  avantaje: ['highlights'],
  program: ['schedule', 'areas'],
  intrebari: ['faq'],
}

export function BlockPanel({ block, draft, coverUrl, onCover, onBlock, onDraft, pickImage, onAi, onBack, onDuplicate, onRemove }: BlockPanelProps) {
  const definition = blockDefinition(block.type)!
  const lists = LISTS[block.type]

  return (
    <div className="p-stack" style={{ gap: 22 }}>
      <div className="p-sb-blockhead">
        <IconButton icon={LuArrowLeft} label="Înapoi la blocuri" onClick={onBack} />
        <h2>{definition.label}</h2>
        {!definition.bound && <IconButton icon={LuCopy} label="Dublează blocul" onClick={onDuplicate} />}
        <IconButton icon={LuTrash2} label="Șterge blocul" onClick={onRemove} />
      </div>

      <Choice label="Aranjament" options={definition.variants} value={block.variant} onChange={(variant) => onBlock({ variant })} />
      <Choice label="Fundal" options={TONES} value={block.tone} onChange={(tone) => onBlock({ tone })} />

      <BlockFields block={block} onChange={onBlock} pickImage={pickImage} />

      {block.type === 'hero' && (
        <>
          <Field label="Slogan" hint={`${draft.tagline.length}/160`}>
            <Input value={draft.tagline} maxLength={160} onChange={(event) => onDraft({ tagline: event.target.value }, 'tagline')} />
          </Field>
          <div>
            <div className="p-sb-label">Fotografia principală</div>
            <CompanyCoverPanel coverUrl={coverUrl} hasProfile onCoverChange={onCover} />
          </div>
        </>
      )}

      {block.type === 'despre' && (
        <>
          <Field label="Descriere" hint={`${draft.publicDescription.length}/2048`}>
            <Textarea rows={9} maxLength={2048} value={draft.publicDescription} onChange={(event) => onDraft({ publicDescription: event.target.value }, 'description')} />
          </Field>
          <div><Button icon={LuSparkles} onClick={onAi}>Scrie cu AI</Button></div>
        </>
      )}

      {lists && <PageSectionsPanel only={lists} content={draft.content} onChange={(content) => onDraft({ content }, block.type)} />}
      {block.type === 'locatie' && <PageLocationPanel pickup={draft.pickup} onChange={(pickup) => onDraft({ pickup }, 'pickup')} />}
      {block.type === 'flota' && <div><Button iconRight={LuExternalLink} to={SRL_PATHS.cars}>Mașinile mele</Button></div>}
      {block.type === 'contact' && <div><Button iconRight={LuExternalLink} to={SRL_PATHS.profile}>Datele de contact</Button></div>}
    </div>
  )
}
