import { useState } from 'react'
import { LuArrowLeft, LuBan, LuCircleCheck, LuExternalLink, LuTrash2 } from 'react-icons/lu'

import { Badge, Button, Card, Check, Dialog, Field, Input, Note, Tabs, Textarea } from '../../../pfa-ui'
import { getErrorMessage } from '../../../../../utils/errorHandler'
import {
  adminCompanyPageService,
  type AdminCompanyPageDetail,
} from '../../../../../services/adminCompanyPage.service'
import type { BlockableSectionId, CompanyPageContent } from '../../../../../services/company.service'
import { BLOCKABLE_SECTIONS } from '../../../../company/sections'
import { blockDefinition, blockLabel } from '../../../../company/site/blocks'
import { BlockFields } from '../../../srl/pages/companyPage/builder/BlockFields'
import { patchBlock } from '../../../srl/pages/companyPage/builder/useBuilder'
import { PageSectionsPanel } from '../../../srl/pages/companyPage/PageSectionsPanel'
import { CompanyPagePreview } from './CompanyPagePreview'
import { statusChip } from './statusChip'
import { PUBLIC_SITE_URL } from '../../../../../native/platform'
import { uploadUrl } from '../../../../../lib/api'

/**
 * Verificarea unui mini-site: ce a scris firma, ce se vede acum, și ce facem cu asta.
 *
 * Trei unelte, în ordinea în care se folosesc. Se **citește** pagina în previzualizare; dacă e
 * bună, se aprobă. Dacă are o singură secțiune problematică, se blochează secțiunea, nu pagina.
 * Dacă e recuperabilă printr-o corectură, se corectează aici și abia apoi se aprobă.
 *
 * Corectura nu publică singură, dinadins. Cine taie un rând trebuie să se uite după aceea la
 * pagina întreagă și să apese explicit „Aprobă" — altfel fiecare tăiere de virgulă ar fi devenit
 * o publicare nevăzută.
 */

interface CompanyPageReviewPanelProps {
  detail: AdminCompanyPageDetail
  onBack: () => void
  onChanged: (detail: AdminCompanyPageDetail) => void
}

type ViewId = 'draft' | 'published'

export function CompanyPageReviewPanel({ detail, onBack, onChanged }: CompanyPageReviewPanelProps) {
  const [view, setView] = useState<ViewId>('draft')
  const [blocked, setBlocked] = useState<BlockableSectionId[]>(detail.moderation.blockedSections)
  const [note, setNote] = useState('')
  const [tagline, setTagline] = useState(detail.draft.tagline ?? '')
  const [description, setDescription] = useState(detail.draft.publicDescription ?? '')
  const [content, setContent] = useState<CompanyPageContent>(detail.draft.content)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  /** Ce s-a întâmplat după ultimul buton, scris lângă butoanele de verdict. */
  const [done, setDone] = useState<string | null>(null)
  const [rejectOpen, setRejectOpen] = useState(false)
  const [rejectNote, setRejectNote] = useState('')

  /**
   * Fiecare acțiune întoarce detaliul complet, deci starea locală se rescrie din răspuns.
   * Reîncărcarea separată ar fi lăsat panoul o clipă pe starea dinainte de apăsare.
   */
  const run = async (action: () => Promise<AdminCompanyPageDetail>, success?: string) => {
    setBusy(true)
    setError(null)
    setDone(null)
    try {
      const next = await action()
      if (success) setDone(success)
      onChanged(next)
      setBlocked(next.moderation.blockedSections)
      setTagline(next.draft.tagline ?? '')
      setDescription(next.draft.publicDescription ?? '')
      setContent(next.draft.content)
      setNote('')
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setBusy(false)
    }
  }

  const toggleSection = (id: BlockableSectionId) =>
    setBlocked((previous) =>
      previous.includes(id) ? previous.filter((entry) => entry !== id) : [...previous, id],
    )

  const version = view === 'published' ? detail.published : detail.draft
  const live = Boolean(detail.moderation.publishedAtUtc)

  return (
    <div className="p-stack" style={{ gap: 20 }}>
      <Button variant="ghost" icon={LuArrowLeft} onClick={onBack} className="p-selfstart">
        Înapoi la listă
      </Button>

      <Card>
        <div className="p-cprev__head">
          <div>
            <div className="p-row p-row--wrap" style={{ gap: 10 }}>
              <h2 className="p-cprev__name">{detail.legalName}</h2>
              {statusChip(detail.moderation.status)}
              <Badge tone="neutral">{detail.ownerType === 'Srl' ? 'SRL' : 'PFA'}</Badge>
            </div>
            <div className="p-small p-muted" style={{ marginTop: 5 }}>
              {detail.ownerEmail}
              {detail.cui && ` · CUI ${detail.cui}`}
              {` · ${detail.publicCarCount} ${detail.publicCarCount === 1 ? 'mașină publică' : 'mașini publice'}`}
            </div>
          </div>

          <Button iconRight={LuExternalLink} href={`${PUBLIC_SITE_URL}/${detail.slug}`}>
            Vezi pagina publică
          </Button>
        </div>

        <hr className="p-hr" />

        {/* Ce se întâmplă acum pe internet, în cuvinte. Statutul singur nu spune asta: „în
            așteptare" înseamnă altceva pe o firmă publicată cândva decât pe una nouă. */}
        <Note tone={live ? 'accent' : 'warn'}>
          {live
            ? 'Pagina e online cu versiunea aprobată anterior. O aprobare o înlocuiește cu ciorna; un refuz o scoate de tot.'
            : 'Pagina nu e online.'}
        </Note>

        {detail.moderation.note && (
          <p className="p-small p-muted" style={{ margin: '12px 0 0' }}>
            <strong>Ultimul mesaj trimis firmei:</strong> {detail.moderation.note}
          </p>
        )}

        {error && (
          <div style={{ marginTop: 16 }}>
            <Note tone="neg">{error}</Note>
          </div>
        )}
      </Card>

      <div className="p-cprev__split">
        <div className="p-stack" style={{ gap: 20 }}>
          <Card title="Verdict">
            <Field label="Mesaj pentru firmă (opțional la aprobare)">
              <Textarea value={note} onChange={(event) => setNote(event.target.value.slice(0, 600))} rows={2} />
            </Field>

            <div className="p-row p-row--wrap" style={{ gap: 12, marginTop: 16 }}>
              <Button
                variant="primary"
                disabled={busy}
                icon={LuCircleCheck}
                onClick={() =>
                  void run(
                    () =>
                      adminCompanyPageService.approve(detail.profileId, {
                        note: note.trim() || null,
                        blockedSections: blocked,
                      }),
                    'Publicat. Pagina publică arată acum versiunea aprobată.',
                  )
                }
              >
                Aprobă și publică
              </Button>

              <Button
                variant="danger"
                disabled={busy}
                icon={LuBan}
                onClick={() => {
                  setRejectNote(note)
                  setRejectOpen(true)
                }}
              >
                Refuză și scoate de pe internet
              </Button>
            </div>

            {/* Lângă butoane, nu doar în cardul de sus: acolo, după un clic aici jos, rezultatul
                rămânea în afara ecranului și aprobarea părea că n-a făcut nimic. */}
            {done && (
              <div style={{ marginTop: 16 }}>
                <Note tone="pos">{done}</Note>
              </div>
            )}
            {error && (
              <div style={{ marginTop: 16 }}>
                <Note tone="neg">{error}</Note>
              </div>
            )}
          </Card>

          <Card title="Secțiuni oprite">
            <div className="p-stack" style={{ gap: 8 }}>
              {BLOCKABLE_SECTIONS.map((section) => (
                <Check key={section.id} checked={blocked.includes(section.id)} onChange={() => toggleSection(section.id)}>
                  {section.label}
                </Check>
              ))}
            </div>

            <div style={{ marginTop: 14 }}>
              <Button
                disabled={busy}
                onClick={() =>
                  void run(() =>
                    adminCompanyPageService.setSections(detail.profileId, blocked, note.trim() || null),
                  )
                }
              >
                Salvează secțiunile
              </Button>
            </div>
            <p className="p-xs p-muted" style={{ margin: '8px 0 0' }}>
              Se aplică imediat, și pe versiunea publicată.
            </p>
          </Card>

          <Card title="Imagini">
            <div className="p-section-label">Logo</div>
            {detail.logoUrl ? (
              <div className="p-row" style={{ gap: 16, marginBottom: 20 }}>
                <img src={uploadUrl(detail.logoUrl)} alt="Logo-ul firmei" className="p-cprev__logo" />
                <div>
                  <Button
                    variant="danger"
                    disabled={busy}
                    icon={LuTrash2}
                    onClick={() => void run(() => adminCompanyPageService.removeLogo(detail.profileId))}
                  >
                    Scoate logo-ul
                  </Button>
                  <p className="p-xs p-muted" style={{ margin: '7px 0 0' }}>
                    Se aplică imediat, fără aprobare.
                  </p>
                </div>
              </div>
            ) : (
              <p className="p-small p-muted" style={{ margin: '0 0 20px' }}>
                Firma n-a încărcat niciun logo.
              </p>
            )}

            <hr className="p-hr" />

            <div className="p-section-label">Fotografia principală</div>
            {detail.draft.coverImageUrl ? (
              <div className="p-stack" style={{ gap: 12 }}>
                <img
                  src={uploadUrl(detail.draft.coverImageUrl)}
                  alt="Fotografia principală a paginii"
                  className="p-cprev__cover"
                />
                <Button
                  variant="danger"
                  disabled={busy}
                  icon={LuTrash2}
                  className="p-selfstart"
                  onClick={() => void run(() => adminCompanyPageService.removeCover(detail.profileId))}
                >
                  Scoate fotografia
                </Button>
                <p className="p-xs p-muted" style={{ margin: 0 }}>
                  Dispare imediat și de pe versiunea publicată.
                </p>
              </div>
            ) : (
              <p className="p-small p-muted" style={{ margin: 0 }}>
                Firma n-a încărcat nicio fotografie.
              </p>
            )}
          </Card>

          <Card title="Corectează textul">
            <div className="p-stack" style={{ gap: 16 }}>
              <Field label="Slogan" hint={`${tagline.length}/160`}>
                <Input value={tagline} onChange={(event) => setTagline(event.target.value.slice(0, 160))} />
              </Field>
              <Field label="Descriere publică" hint={`${description.length}/2048`}>
                <Textarea value={description} onChange={(event) => setDescription(event.target.value.slice(0, 2048))} rows={5} />
              </Field>
            </div>

            <hr className="p-hr" />

            {/* Același panou pe care îl folosește proprietarul. Un al doilea editor pentru aceleași
                câmpuri s-ar fi desincronizat la prima secțiune nouă. */}
            <PageSectionsPanel content={content} onChange={setContent} />

            {/* Blocurile scrise liber: aceleași câmpuri ca în constructor, fără biblioteca de fotografii. */}
            {content.site?.blocks
              .filter((block) => !blockDefinition(block.type)?.bound || block.title || block.buttonLabel)
              .map((block) => (
                <details key={block.id} className="p-cprev__block">
                  <summary>{blockLabel(block)}</summary>
                  <BlockFields
                    block={block}
                    onChange={(patch) => setContent((current) => (current.site ? { ...current, site: patchBlock(current.site, block.id, patch) } : current))}
                  />
                </details>
              ))}

            <div style={{ marginTop: 24 }}>
              <Button
                variant="primary"
                disabled={busy}
                onClick={() =>
                  void run(() =>
                    adminCompanyPageService.edit(detail.profileId, {
                      tagline: tagline.trim() || null,
                      publicDescription: description.trim() || null,
                      theme: detail.draft.theme,
                      content,
                      pickup: detail.draft.pickup,
                    }),
                  )
                }
              >
                Salvează corecturile
              </Button>
            </div>
          </Card>
        </div>

        <Card>
          <div style={{ marginBottom: 16 }}>
            <Tabs<ViewId>
              value={view}
              onChange={(next) => (next === 'published' && !live ? undefined : setView(next))}
              label="Versiunea afișată"
              items={[
                { value: 'draft', label: 'Ciorna firmei' },
                { value: 'published', label: live ? 'Ce e online acum' : 'Nimic online' },
              ]}
            />
          </div>

          {version ? (
            <CompanyPagePreview detail={detail} version={version} blockedSections={blocked} maxHeight="calc(100vh - 260px)" />
          ) : (
            <Note>Pagina n-a fost publicată niciodată.</Note>
          )}
        </Card>
      </div>

      <Dialog
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="Refuză pagina"
        width={560}
        footer={
          <>
            <Button variant="ghost" onClick={() => setRejectOpen(false)}>
              Renunță
            </Button>
            <Button
              variant="danger"
              disabled={busy || rejectNote.trim().length === 0}
              onClick={() => {
                setRejectOpen(false)
                void run(() => adminCompanyPageService.reject(detail.profileId, rejectNote.trim()))
              }}
            >
              Refuză
            </Button>
          </>
        }
      >
        <Field label="Motivul refuzului *">
          <Textarea value={rejectNote} onChange={(event) => setRejectNote(event.target.value.slice(0, 600))} rows={3} autoFocus />
        </Field>
      </Dialog>
    </div>
  )
}
