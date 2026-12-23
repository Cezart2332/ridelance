import { useEffect, useMemo, useRef, useState } from 'react'
import { LuCopy, LuExternalLink, LuMonitor, LuRedo2, LuSmartphone, LuUndo2 } from 'react-icons/lu'

import { PUBLIC_SITE_URL } from '../../../../../../native/platform'
import { carsService, type Car } from '../../../../../../services/cars.service'
import { companyService, EMPTY_PICKUP, type CompanyPageBlockType, type CompanyProfile, type PublicCompany } from '../../../../../../services/company.service'
import { isHex, normalizeContent, normalizeTheme } from '../../../../../company/companyTheme'
import { withoutBlockedSections } from '../../../../../company/sections'
import { normalizeSite } from '../../../../../company/site/blocks'
import { applyTemplate, type SiteTemplate } from '../../../../../company/site/templates'
import { Button, IconButton, Note, Segmented, Tabs, useMediaQuery, useToast } from '../../../../pfa-ui'
import { PageHeader, StatusChip } from '../../../../ui'
import { AiDescriptionDialog } from '../AiDescriptionDialog'
import { PageModerationBanner } from '../PageModerationBanner'
import { BlockList, BlockPalette } from './BlockList'
import { BlockPanel } from './BlockPanel'
import './builder.css'
import { Canvas } from './Canvas'
import { ImageLibrary } from './ImageLibrary'
import { StylePanel } from './StylePanel'
import { TemplateGallery } from './TemplateGallery'
import { duplicateBlock, insertBlock, moveBlock, patchBlock, removeBlock, useBuilder, type PageDraft } from './useBuilder'

/**
 * Constructorul site-ului firmei: template, blocuri, stil. Pânza din dreapta e chiar `CompanySite`,
 * componenta pe care o vede vizitatorul.
 *
 * Prima dată se alege un template sau se pornește de la zero; după aceea se deschide direct pagina.
 * Orice schimbare se poate lua înapoi, inclusiv schimbarea template-ului.
 */

type Tab = 'blocuri' | 'stil' | 'template'

const TABS: { value: Tab; label: string }[] = [
  { value: 'blocuri', label: 'Blocuri' },
  { value: 'stil', label: 'Stil' },
  { value: 'template', label: 'Template-uri' },
]

/** Peste pragul ăsta, uneltele și pânza stau alături. */
const SPLIT = '(min-width: 1100px)'

interface SiteBuilderProps {
  profile: CompanyProfile
  onProfileChange: (profile: CompanyProfile) => void
}

export function SiteBuilder({ profile, onProfileChange }: SiteBuilderProps) {
  const builder = useBuilder(() => ({
    tagline: profile.tagline ?? '',
    publicDescription: profile.publicDescription ?? '',
    theme: normalizeTheme(profile.pageTheme),
    content: normalizeContent(profile.pageContent),
    pickup: profile.pickup ?? EMPTY_PICKUP,
  }))
  const { draft, change, changeSite, undo, redo, canUndo, canRedo } = builder

  const [started, setStarted] = useState(Boolean(profile.pageContent?.site))
  const [savedDraft, setSavedDraft] = useState<PageDraft>(draft)
  /** Fotografia principală se salvează singură, dar tot trebuie trimisă pagina la verificare. */
  const [coverChanged, setCoverChanged] = useState(false)
  const [images, setImages] = useState<string[]>(draft.content.images ?? [])
  const [tab, setTab] = useState<Tab>('blocuri')
  const [selected, setSelected] = useState<string | null>(null)
  const [insertAt, setInsertAt] = useState<number | null>(null)
  const [phone, setPhone] = useState(false)
  const [view, setView] = useState<'edit' | 'page'>('edit')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [aiOpen, setAiOpen] = useState(false)
  const [picking, setPicking] = useState<{ pick: (url: string) => void } | null>(null)
  const cars = useMyPublicCars()
  const split = useMediaQuery(SPLIT)
  const toast = useToast()
  const work = useRef<HTMLDivElement>(null)

  const site = useMemo(() => normalizeSite(draft.content.site), [draft.content.site])
  const block = site.blocks.find((entry) => entry.id === selected) ?? null
  const dirty = draft !== savedDraft || coverChanged
  const publicUrl = `${PUBLIC_SITE_URL}/${profile.slug}`

  useLeaveWarning(dirty)

  const company = useMemo<PublicCompany>(() => {
    const full: PublicCompany = {
      legalName: profile.legalName,
      slug: profile.slug,
      logoUrl: profile.logoUrl,
      coverImageUrl: profile.coverImageUrl,
      tagline: draft.tagline.trim() || null,
      publicDescription: draft.publicDescription.trim() || null,
      isVerified: profile.isVerified,
      // Aceleași comutatoare de vizibilitate ca pe pagina reală, ca pânza să nu arate un telefon pe
      // care publicul nu-l vede.
      phone: profile.visibility.phone ? profile.phone : null,
      email: profile.visibility.email ? profile.email : null,
      website: profile.website,
      whatsAppEnabled: profile.visibility.whatsapp && profile.visibility.phone && Boolean(profile.phone),
      location: profile.visibility.location ? profile.registeredOffice : null,
      theme: draft.theme,
      content: { ...draft.content, site },
      pickup: draft.pickup,
      cars,
    }
    // Blocurile oprite de RIDElance lipsesc și din pânză; banda de sus spune care sunt.
    return withoutBlockedSections(full, profile.pageModeration.blockedSections)
  }, [profile, draft, site, cars])

  /** Pozițiile din pânză sunt ale blocurilor vizibile; în pagină pot fi și unele oprite. */
  const realIndex = (shown: number) => {
    const entry = company.content.site!.blocks[shown]
    return entry ? site.blocks.findIndex((candidate) => candidate.id === entry.id) : site.blocks.length
  }

  const scrollTo = (id: string) =>
    window.requestAnimationFrame(() => work.current?.querySelector(`[data-block="${id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }))

  const open = (id: string) => {
    setSelected(id)
    setInsertAt(null)
    setTab('blocuri')
    setView('edit')
  }

  const pickTemplate = (template: SiteTemplate) => {
    change((current) => ({ ...current, theme: template.theme, content: { ...current.content, site: applyTemplate(current.content.site, template) } }))
    setSelected(null)
    setStarted(true)
    if (template.blocks.length === 0) {
      setTab('blocuri')
      setInsertAt(0)
      setView('edit')
    }
  }

  const add = (type: CompanyPageBlockType) => {
    const next = insertBlock(site, type, insertAt ?? site.blocks.length)
    changeSite(() => next.site)
    open(next.id)
    scrollTo(next.id)
  }

  const askWhere = (at: number) => {
    setInsertAt(at)
    setSelected(null)
    setTab('blocuri')
    setView('edit')
  }

  const duplicate = (index: number) => {
    const next = duplicateBlock(site, index)
    if (!next) return
    changeSite(() => next.site)
    open(next.id)
    scrollTo(next.id)
  }

  const remove = (id: string) => {
    changeSite((current) => removeBlock(current, id))
    setSelected(null)
  }

  const save = async () => {
    setSaving(true)
    setSaveError(null)
    try {
      const updated = await companyService.savePage({
        tagline: draft.tagline.trim() || null,
        publicDescription: draft.publicDescription.trim() || null,
        theme: draft.theme,
        content: { ...draft.content, site },
        pickup: draft.pickup,
      })
      onProfileChange(updated)
      setSavedDraft(draft)
      setCoverChanged(false)
      toast(updated.pageModeration.status === 'Pending' ? 'Trimis la verificare' : 'Salvat', 'success')
    } catch (requestError) {
      setSaveError(problemDetail(requestError) ?? 'Nu am putut salva pagina. Încearcă din nou.')
    } finally {
      setSaving(false)
    }
  }

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl)
      toast('Link copiat', 'success')
    } catch {
      toast(publicUrl)
    }
  }

  if (!started) {
    return (
      <div className="p-sb">
        <PageHeader
          title="Alege un template"
          actions={profile.pageModeration.status !== 'Draft' && <Button onClick={() => setStarted(true)}>Păstrează pagina actuală</Button>}
        />
        <TemplateGallery company={company} current={null} onPick={pickTemplate} />
      </div>
    )
  }

  const invalidColor = Object.entries(draft.theme).some(([key, value]) => key !== 'heroOverlayOpacity' && !isHex(value as string))
  const empty = !site.blocks.some((entry) => !entry.hidden)

  const side = (
    <div className="p-sb-side">
      <Tabs<Tab> label="Uneltele paginii" value={tab} onChange={setTab} items={TABS} />
      {/* Cheia readuce derularea sus la fiecare bloc sau tab nou. */}
      <div className="p-sb-side__body" key={`${tab}.${selected}.${insertAt !== null}`}>
        {tab === 'stil' && (
          <StylePanel
            style={site.style}
            theme={draft.theme}
            onChange={({ style, theme }, field) =>
              change((current) => ({
                ...current,
                theme: theme ?? current.theme,
                content: style ? { ...current.content, site: { ...normalizeSite(current.content.site), style } } : current.content,
              }), field)
            }
          />
        )}
        {tab === 'template' && <TemplateGallery compact company={company} current={site.template} onPick={pickTemplate} />}
        {tab === 'blocuri' && block && (
          <BlockPanel
            block={block}
            draft={draft}
            coverUrl={profile.coverImageUrl}
            onCover={(url) => {
              onProfileChange({
                ...profile,
                coverImageUrl: url,
                pageModeration: { ...profile.pageModeration, status: url ? 'Pending' : profile.pageModeration.status },
              })
              setCoverChanged(true)
            }}
            onBlock={(patch, field) => changeSite((current) => patchBlock(current, block.id, patch), field ? `${block.id}.${field}` : null)}
            onDraft={(patch, field) => change((current) => ({ ...current, ...patch }), field ?? null)}
            pickImage={(pick) => setPicking({ pick })}
            onAi={() => setAiOpen(true)}
            onBack={() => setSelected(null)}
            onDuplicate={() => duplicate(site.blocks.indexOf(block))}
            onRemove={() => remove(block.id)}
          />
        )}
        {tab === 'blocuri' && !block && insertAt !== null && (
          <div className="p-stack" style={{ gap: 14 }}>
            <div className="p-row p-row--between">
              <h2 className="p-sb-label">Alege un bloc</h2>
              {site.blocks.length > 0 && <Button size="sm" variant="ghost" onClick={() => setInsertAt(null)}>Renunță</Button>}
            </div>
            <BlockPalette blocks={site.blocks} onPick={add} />
          </div>
        )}
        {tab === 'blocuri' && !block && insertAt === null && (
          <BlockList
            blocks={site.blocks}
            onOpen={(id) => {
              open(id)
              scrollTo(id)
            }}
            onMove={(from, to) => changeSite((current) => moveBlock(current, from, to))}
            onToggle={(entry) => changeSite((current) => patchBlock(current, entry.id, { hidden: !entry.hidden }))}
            onAdd={() => askWhere(site.blocks.length)}
          />
        )}
      </div>
    </div>
  )

  return (
    <div className="p-sb">
      <PageHeader
        title="Pagina firmei"
        actions={
          <>
            <Button icon={LuCopy} onClick={() => void copyLink()}>Copiază link</Button>
            <Button iconRight={LuExternalLink} href={publicUrl}>Deschide</Button>
          </>
        }
      />
      <PageModerationBanner moderation={profile.pageModeration} />
      {saveError && <Note tone="neg">{saveError}</Note>}

      <div className="p-sb-bar">
        <IconButton outline icon={LuUndo2} label="Înapoi un pas" disabled={!canUndo} onClick={undo} />
        <IconButton outline icon={LuRedo2} label="Înainte un pas" disabled={!canRedo} onClick={redo} />
        {split ? (
          <Segmented
            label="Ecran"
            value={phone ? 'phone' : 'desktop'}
            onChange={(value) => setPhone(value === 'phone')}
            options={[
              { value: 'desktop', label: <><LuMonitor aria-hidden /> Desktop</> },
              { value: 'phone', label: <><LuSmartphone aria-hidden /> Telefon</> },
            ]}
          />
        ) : (
          <Segmented label="Ce se vede" value={view} onChange={setView} options={[{ value: 'edit', label: 'Editează' }, { value: 'page', label: 'Vezi' }]} />
        )}
        <span className="p-sb-bar__push" />
        {invalidColor && <StatusChip label="O culoare nu e validă" tone="warning" size="sm" outlined />}
        <Button variant="primary" loading={saving} disabled={saving || !dirty || invalidColor || empty} onClick={() => void save()}>
          {/* Nu „Publică": butonul trimite o ciornă, iar pagina se schimbă abia după verificare. */}
          {saving ? 'Se salvează…' : 'Salvează și trimite la verificare'}
        </Button>
      </div>

      <div className="p-sb-work" ref={work}>
        {(split || view === 'edit') && side}
        {(split || view === 'page') && (
          <Canvas
            company={company}
            phone={!split || phone}
            selected={selected}
            onSelect={open}
            onMove={(from, to) => changeSite((current) => moveBlock(current, realIndex(from), realIndex(to)))}
            onDuplicate={(index) => duplicate(realIndex(index))}
            onRemove={remove}
            onAdd={(at) => askWhere(at === 0 ? 0 : realIndex(at - 1) + 1)}
          />
        )}
      </div>

      <AiDescriptionDialog
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        onPick={(choice) =>
          change((current) => ({
            ...current,
            publicDescription: choice.description,
            // Sloganul și avantajele se completează doar dacă n-ai scris deja ceva acolo: o propunere
            // n-are voie să șteargă textul cuiva.
            tagline: current.tagline.trim() || (choice.tagline ?? ''),
            content: current.content.highlights.length > 0 ? current.content : { ...current.content, highlights: choice.highlights.slice(0, 6) },
          }))
        }
      />
      {picking && (
        <ImageLibrary
          images={images}
          onImages={setImages}
          onClose={() => setPicking(null)}
          onPick={(url) => {
            picking.pick(url)
            setPicking(null)
          }}
        />
      )}
    </div>
  )
}

/** Mașinile care se văd și pe pagina publică. Fără ele, pânza arată locul flotei. */
function useMyPublicCars(): Car[] {
  const [cars, setCars] = useState<Car[]>([])
  useEffect(() => {
    let cancelled = false
    carsService
      .getMyCars()
      .then((list) => {
        if (!cancelled) setCars(list.filter((car) => car.active && car.approvalStatus === 'Approved'))
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [])
  return cars
}

function useLeaveWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return undefined
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
}

/** Mesajul serverului, când există. `detail` poartă textul scris pentru om. */
function problemDetail(error: unknown): string | null {
  const data = (error as { response?: { data?: { detail?: unknown } } })?.response?.data
  return typeof data?.detail === 'string' ? data.detail : null
}
