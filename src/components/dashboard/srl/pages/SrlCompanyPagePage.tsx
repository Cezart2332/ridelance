import { useState } from 'react'
import { LuCopy, LuExternalLink, LuSparkles } from 'react-icons/lu'

import { SRL_PATHS } from '../../../../config/srlNavigation'
import {
  companyService,
  EMPTY_PICKUP,
  type CompanyPageContent,
  type CompanyPageTheme,
  type CompanyProfile,
  type PickupLocation,
  type PublicCompany,
} from '../../../../services/company.service'
import { CompanySite } from '../../../company/CompanySite'
import {
  contrastRatio,
  isHex,
  normalizeContent,
  normalizeTheme,
  THEME_PRESETS,
} from '../../../company/companyTheme'
import { BLOCKABLE_SECTIONS, withoutBlockedSections } from '../../../company/sections'
import { Button, Field, Input, Note, Skeleton, Tabs, Textarea, useMediaQuery } from '../../pfa-ui'
import { PageHeader, Panel, StatusChip } from '../../ui'
import { useCompanyProfile } from '../useCompanyProfile'
import { AiDescriptionDialog } from './companyPage/AiDescriptionDialog'
import { ColorField } from './companyPage/ColorField'
import { CompanyCoverPanel } from './companyPage/CompanyCoverPanel'
import { PageLocationPanel } from './companyPage/PageLocationPanel'
import { PageModerationBanner } from './companyPage/PageModerationBanner'
import { PageSectionsPanel } from './companyPage/PageSectionsPanel'
import { PUBLIC_SITE_URL } from '../../../../native/platform'

/**
 * Pagina firmei — editorul mini-site-ului public.
 *
 * Era o pagină de citit: linkul, un buton de copiat, un antet de previzualizare. Tot ce se putea
 * personaliza se edita în Profil, adică în alt ecran decât cel unde se vedea rezultatul.
 *
 * Acum se editează aici, cu previzualizarea alături — și previzualizarea e chiar
 * <c>CompanySite</c>, componenta pe care o vede vizitatorul. Ce se vede în panou e literalmente
 * pagina, nu o aproximare a ei.
 *
 * Identitatea juridică rămâne în Profil, iar comutatoarele de vizibilitate a contactelor tot
 * acolo: sunt despre ce date are voie lumea să vadă, nu despre cum arată pagina.
 */

type TabId = 'identitate' | 'aspect' | 'sectiuni' | 'locatie'

const TABS: { id: TabId; label: string }[] = [
  { id: 'identitate', label: 'Text' },
  { id: 'aspect', label: 'Aspect' },
  { id: 'sectiuni', label: 'Secțiuni' },
  { id: 'locatie', label: 'Locație' },
]

/** Sub raportul ăsta, textul devine greu de citit (pragul AA din WCAG pentru text normal). */
const MIN_CONTRAST = 4.5

/** Peste pragul ăsta încape și formularul, și previzualizarea, una lângă alta. */
const SPLIT_ROW = 1400

interface Draft {
  tagline: string
  publicDescription: string
  theme: CompanyPageTheme
  content: CompanyPageContent
  pickup: PickupLocation
}

export function SrlCompanyPagePage() {
  const { data: profile, loading, error, setProfile } = useCompanyProfile()

  if (loading) {
    return (
      <div className="p-stack p-srlpage" style={{ gap: 20 }}>
        <Skeleton h={72} r={12} />
        <Skeleton h={420} r={12} />
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-srlpage">
        <Note tone="neg">{error}</Note>
      </div>
    )
  }

  // Fără profil salvat nu există slug, deci nici pagină publică de personalizat.
  if (!profile) {
    return (
      <div className="p-stack p-srlpage" style={{ gap: 20 }}>
        <PageHeader title="Pagina firmei" />
        <Panel>
          <p className="p-muted" style={{ margin: '0 0 16px' }}>
            Pagina publică apare după ce completezi datele firmei.
          </p>
          <Button variant="primary" to={SRL_PATHS.profile}>
            Completează profilul
          </Button>
        </Panel>
      </div>
    )
  }

  // Cheia forțează remontarea când se schimbă profilul din altă parte (upload de logo, de pildă),
  // ca editorul să pornească de la starea salvată, fără efect de sincronizare.
  return <CompanyPageEditor key={profile.id} profile={profile} onProfileChange={setProfile} />
}

function CompanyPageEditor({
  profile,
  onProfileChange,
}: {
  profile: CompanyProfile
  onProfileChange: (profile: CompanyProfile) => void
}) {
  const [tab, setTab] = useState<TabId>('identitate')
  const [draft, setDraft] = useState<Draft>(() => ({
    tagline: profile.tagline ?? '',
    publicDescription: profile.publicDescription ?? '',
    theme: normalizeTheme(profile.pageTheme),
    content: normalizeContent(profile.pageContent),
    pickup: profile.pickup ?? EMPTY_PICKUP,
  }))
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [aiOpen, setAiOpen] = useState(false)

  const splitLayout = useMediaQuery(`(min-width: ${SPLIT_ROW}px)`)

  // Adresa scurtă, cea care se dă mai departe. `/f/{slug}` rămâne valabilă pentru linkurile vechi.
  const path = `/${profile.slug}`
  const publicUrl = `${PUBLIC_SITE_URL}${path}`

  const update = (partial: Partial<Draft>) => {
    setDraft((previous) => ({ ...previous, ...partial }))
    setDirty(true)
    setSaved(false)
  }

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2500)
    } catch {
      // Clipboard-ul e blocat în unele contexte; linkul rămâne vizibil și selectabil oricum.
      setCopied(false)
    }
  }

  const save = async () => {
    setSaving(true)
    setSaveError(null)
    try {
      const updated = await companyService.savePage({
        tagline: draft.tagline.trim() || null,
        publicDescription: draft.publicDescription.trim() || null,
        theme: draft.theme,
        content: draft.content,
        pickup: draft.pickup,
      })
      onProfileChange(updated)
      setDirty(false)
      setSaved(true)
    } catch (requestError) {
      setSaveError(problemDetail(requestError) ?? 'Nu am putut salva pagina. Încearcă din nou.')
    } finally {
      setSaving(false)
    }
  }

  const invalidColor = Object.entries(draft.theme).some(
    ([key, value]) => key !== 'heroOverlayOpacity' && !isHex(value as string),
  )

  const blocked = profile.pageModeration.blockedSections

  const draftPreview: PublicCompany = {
    legalName: profile.legalName,
    slug: profile.slug,
    logoUrl: profile.logoUrl,
    coverImageUrl: profile.coverImageUrl,
    tagline: draft.tagline.trim() || null,
    publicDescription: draft.publicDescription.trim() || null,
    isVerified: profile.isVerified,
    // Previzualizarea respectă aceleași comutatoare de vizibilitate ca pagina reală, ca să nu
    // arate un telefon pe care publicul nu-l vede.
    phone: profile.visibility.phone ? profile.phone : null,
    email: profile.visibility.email ? profile.email : null,
    website: profile.website,
    whatsAppEnabled: profile.visibility.whatsapp && profile.visibility.phone && Boolean(profile.phone),
    location: profile.visibility.location ? profile.registeredOffice : null,
    theme: draft.theme,
    content: draft.content,
    pickup: draft.pickup,
    // Mașinile nu se aduc în editor: pagina reală le are, iar aici întrebarea e cum arată
    // secțiunile pe care le scrii, nu câte mașini ai.
    cars: [],
  }

  // Secțiunile oprite de RIDElance lipsesc și din previzualizare. Altfel panoul ar fi arătat un
  // „De ce noi" pe care vizitatorul nu-l vede — adică exact minciuna pe care previzualizarea
  // trebuie s-o excludă. Banda de deasupra spune care sunt și de ce.
  const preview = withoutBlockedSections(draftPreview, blocked)

  const editor = (
    <div className="p-stack" style={{ gap: 20 }}>
      <Panel
        title="Adresa publică"
        action={
          <div className="p-row" style={{ gap: 8 }}>
            <Button icon={LuCopy} onClick={() => void copyLink()}>
              {copied ? 'Link copiat' : 'Copiază link'}
            </Button>
            <Button iconRight={LuExternalLink} href={publicUrl}>
              Deschide
            </Button>
          </div>
        }
      >
        <div className="p-cpurl">{publicUrl}</div>
      </Panel>

      <Panel dense>
        <div className="p-cptabs">
          <Tabs<TabId>
            value={tab}
            onChange={setTab}
            label="Secțiunile editorului"
            items={TABS.map((entry) => ({ value: entry.id, label: entry.label }))}
          />
        </div>

        {tab === 'identitate' && (
          <div className="p-stack" style={{ gap: 20 }}>
            <Field label="Slogan" hint={`${draft.tagline.length}/160`}>
              <Input
                placeholder="Mașini pregătite pentru ridesharing, predate în aceeași zi."
                value={draft.tagline}
                onChange={(event) => update({ tagline: event.target.value.slice(0, 160) })}
              />
            </Field>

            <Field label="Descriere publică" hint={`${draft.publicDescription.length}/2048`}>
              <Textarea
                value={draft.publicDescription}
                onChange={(event) => update({ publicDescription: event.target.value.slice(0, 2048) })}
                rows={7}
              />
            </Field>

            <div>
              <Button icon={LuSparkles} onClick={() => setAiOpen(true)}>
                Scrie cu AI
              </Button>
            </div>
          </div>
        )}

        {tab === 'aspect' && (
          <div className="p-stack" style={{ gap: 24 }}>
            <div>
              <SubTitle>Fotografia principală</SubTitle>
              <CompanyCoverPanel
                coverUrl={profile.coverImageUrl}
                hasProfile={profile.id !== ''}
                onCoverChange={(url) => {
                  onProfileChange({
                    ...profile,
                    coverImageUrl: url,
                    // Serverul a trimis-o deja la verificare; starea paginii o spune imediat.
                    pageModeration: { ...profile.pageModeration, status: url ? 'Pending' : profile.pageModeration.status },
                  })
                  // O poză nouă e o modificare a paginii: butonul de trimitere trebuie să se aprindă.
                  setDirty(true)
                  setSaved(false)
                }}
              />
            </div>

            <div>
              <SubTitle>Pornește de la</SubTitle>
              <div className="p-row p-row--wrap" style={{ gap: 8 }}>
                {THEME_PRESETS.map((preset) => (
                  <Button key={preset.id} onClick={() => update({ theme: preset.theme })}>
                    <span
                      className="p-cpswatch"
                      style={{ background: preset.theme.accent, borderColor: preset.theme.background }}
                      aria-hidden
                    />
                    {preset.label}
                  </Button>
                ))}
              </div>
            </div>

            <div>
              <SubTitle>Culorile</SubTitle>
              <div className="p-fields">
                <ColorField
                  label="Accent"
                  value={draft.theme.accent}
                  onChange={(accent) => update({ theme: { ...draft.theme, accent } })}
                  warning={warnContrast(draft.theme.accent, draft.theme.background, 'Accentul')}
                />
                <ColorField
                  label="Fundal"
                  value={draft.theme.background}
                  onChange={(background) => update({ theme: { ...draft.theme, background } })}
                />
                <ColorField
                  label="Text"
                  value={draft.theme.text}
                  onChange={(text) => update({ theme: { ...draft.theme, text } })}
                  warning={warnContrast(draft.theme.text, draft.theme.background, 'Textul')}
                />
                <ColorField
                  label="Suprafață"
                  value={draft.theme.surface}
                  onChange={(surface) => update({ theme: { ...draft.theme, surface } })}
                />
                <ColorField
                  label="Text pe butoane"
                  value={draft.theme.buttonText}
                  onChange={(buttonText) => update({ theme: { ...draft.theme, buttonText } })}
                  warning={warnContrast(draft.theme.buttonText, draft.theme.accent, 'Textul de pe butoane')}
                />
                <ColorField
                  label="Văl peste fotografie"
                  value={draft.theme.heroOverlay}
                  onChange={(heroOverlay) => update({ theme: { ...draft.theme, heroOverlay } })}
                />
              </div>

              <div className="p-cprange">
                <label htmlFor="cp-overlay">Intensitatea vălului: {draft.theme.heroOverlayOpacity}%</label>
                <input
                  id="cp-overlay"
                  type="range"
                  min={0}
                  max={90}
                  value={draft.theme.heroOverlayOpacity}
                  onChange={(event) =>
                    update({
                      theme: { ...draft.theme, heroOverlayOpacity: Number(event.target.value) },
                    })
                  }
                />
              </div>
            </div>
          </div>
        )}

        {tab === 'sectiuni' && (
          <PageSectionsPanel content={draft.content} onChange={(content) => update({ content })} />
        )}

        {tab === 'locatie' && (
          <PageLocationPanel pickup={draft.pickup} onChange={(pickup) => update({ pickup })} />
        )}

        <div className="p-cpsave">
          <Button
            variant="primary"
            disabled={saving || !dirty || invalidColor}
            loading={saving}
            onClick={() => void save()}
          >
            {/* Nu „Publică": butonul ăsta trimite o ciornă. A-l numi altfel ar fi promis ceva ce
                nu se întâmplă până când nu se uită cineva peste pagină. */}
            {saving ? 'Se salvează…' : 'Salvează și trimite la verificare'}
          </Button>
          {invalidColor && <StatusChip label="O culoare nu e validă" tone="warning" size="sm" outlined />}
          {saved && !dirty && (
            <StatusChip
              label={profile.pageModeration.status === 'Pending' ? 'Trimis la verificare' : 'Salvat'}
              tone="active"
              size="sm"
              outlined
            />
          )}
        </div>

        {saveError && (
          <div style={{ marginTop: 16 }}>
            <Note tone="neg">{saveError}</Note>
          </div>
        )}
      </Panel>
    </div>
  )

  const previewPanel = (
    <Panel title="Cum arată">
      <div
        className="p-cppreview"
        // Previzualizarea are propriul scroll: pagina firmei e lungă, iar panoul n-are voie să
        // împingă butonul de salvare în afara ecranului.
        style={{ maxHeight: splitLayout ? 'calc(100vh - 220px)' : 620 }}
      >
        <CompanySite company={preview} preview />
      </div>
      <p className="p-xs p-muted" style={{ margin: '12px 0 0' }}>
        Mașinile apar pe pagina reală, sub „Flota”.
        {blocked.length > 0 &&
          ` Oprite de RIDElance: ${blocked
            .map((id) => BLOCKABLE_SECTIONS.find((section) => section.id === id)?.label ?? id)
            .join(', ')}.`}
      </p>
    </Panel>
  )

  return (
    <div className="p-stack" style={{ gap: 20, width: '100%', maxWidth: 1600, margin: '0 auto' }}>
      <PageHeader title="Pagina firmei" />

      {/* Deasupra tuturor taburilor, nu într-unul: e valabilă pentru tot ce se editează dedesubt,
          iar cine intră să schimbe o culoare trebuie să afle din prima că salvarea nu publică. */}
      <PageModerationBanner moderation={profile.pageModeration} dirty={dirty} />

      <div className={splitLayout ? 'p-cpsplit' : 'p-stack'} style={splitLayout ? undefined : { gap: 20 }}>
        {editor}
        {previewPanel}
      </div>

      <AiDescriptionDialog
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        onPick={(choice) =>
          update({
            publicDescription: choice.description,
            // Sloganul și avantajele se completează doar dacă n-ai scris deja ceva acolo: o
            // propunere n-are voie să șteargă textul cuiva.
            tagline: draft.tagline.trim() || (choice.tagline ?? ''),
            content:
              draft.content.highlights.length > 0
                ? draft.content
                : { ...draft.content, highlights: choice.highlights.slice(0, 6) },
          })
        }
      />
    </div>
  )
}

function SubTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="p-cpsub">{children}</h3>
}
/**
 * Avertisment, nu blocaj.
 *
 * Firma are control complet pe culori — asta a fost decizia. Contrastul slab se semnalează, dar
 * cine îl acceptă rămâne cu alegerea lui; o culoare interzisă ar fi fost alegerea noastră.
 */
function warnContrast(foreground: string, background: string, subject: string): string | null {
  if (!isHex(foreground) || !isHex(background)) return null
  return contrastRatio(foreground, background) < MIN_CONTRAST
    ? `${subject} se citește greu pe fundalul ales.`
    : null
}

/** Mesajul serverului, când există. `detail` poartă textul scris pentru om. */
function problemDetail(error: unknown): string | null {
  const data = (error as { response?: { data?: { detail?: unknown } } })?.response?.data
  return typeof data?.detail === 'string' ? data.detail : null
}
