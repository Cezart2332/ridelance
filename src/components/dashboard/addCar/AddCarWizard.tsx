import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { LuArrowLeft, LuArrowRight, LuCircleAlert, LuCircleCheck } from 'react-icons/lu'

import { carsService } from '../../../services/cars.service'
import { HiddenPlateCheckoutDialog } from '../srl/HiddenPlateCheckoutDialog'
import { Button, Note, cx } from '../pfa-ui'
import { PageHeader, Panel } from '../ui'
import { ListingPreview } from './ListingPreview'
import { StepRail } from './StepRail'
import {
  DossierStep,
  LocationStep,
  OfferStep,
  PhotosStep,
  VehicleStep,
  type DraftPhoto,
} from './WizardSteps'
import {
  EMPTY_DRAFT,
  STEPS,
  blockingSteps,
  dossierCompletion,
  missingFields,
  toCreateRequest,
  type CarDraft,
  type StepId,
  type WizardMode,
} from './wizardModel'

/**
 * Adăugarea unei mașini, pe șase pași.
 *
 * Formularul dintr-un singur dialog cerea douăzeci de câmpuri deodată, fără să spună care sunt
 * obligatorii și fără să arate cum iese anunțul. Pașii separă deciziile — ce e mașina, cât
 * costă, cum arată, unde e — iar previzualizarea din dreapta arată în permanență rezultatul.
 *
 * Regula fluxului: nimic din dosarul administrativ nu blochează publicarea. Se poate ajunge la
 * pasul final cu doar marca, modelul, anul, prețul, descrierea și orașul completate.
 */

interface AddCarWizardProps {
  onCancel: () => void
  onSaved: (carId: string) => void
  /** Vezi `WizardMode`. Implicit e contul de flotă, cazul pentru care a fost scris fluxul. */
  mode?: WizardMode
}

export function AddCarWizard({ onCancel, onSaved, mode = 'owner' }: AddCarWizardProps) {
  const isAdmin = mode === 'admin'
  const [draft, setDraft] = useState<CarDraft>(EMPTY_DRAFT)
  const [photos, setPhotos] = useState<DraftPhoto[]>([])
  const [step, setStep] = useState<StepId>('vehicul')
  const [visited, setVisited] = useState<Set<StepId>>(new Set(['vehicul']))
  const [saving, setSaving] = useState(false)
  // „Număr ascuns”: bifat în pasul de poze, plătit după ce mașina există (plata are nevoie de ea).
  const [hidePlate, setHidePlate] = useState(false)
  const [payingPlateFor, setPayingPlateFor] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Obiect-URL-urile fotografiilor trăiesc până sunt revocate; fără asta, fiecare încercare de
  // upload ar lăsa fișierul în memorie până la refresh.
  const urlsRef = useRef<string[]>([])
  useEffect(
    () => () => {
      urlsRef.current.forEach((url) => URL.revokeObjectURL(url))
    },
    [],
  )

  const update = useCallback(<K extends keyof CarDraft>(key: K, value: CarDraft[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }))
  }, [])

  const incomplete = useMemo(() => new Set(blockingSteps(draft)), [draft])
  const stepIndex = STEPS.findIndex((s) => s.id === step)
  const currentMissing = missingFields(draft, step)

  const goTo = (next: StepId) => {
    setVisited((prev) => new Set(prev).add(next))
    setStep(next)
  }

  const addPhotos = (files: FileList | null) => {
    if (!files) return
    const added = Array.from(files).map((file) => {
      const url = URL.createObjectURL(file)
      urlsRef.current.push(url)
      return { id: `${file.name}-${file.size}-${crypto.randomUUID()}`, file, url }
    })
    setPhotos((prev) => [...prev, ...added])
  }

  const removePhoto = (id: string) => {
    setPhotos((prev) => prev.filter((photo) => photo.id !== id))
  }

  /** Prima poziție e coperta: mutarea în față e tot ce înseamnă „fă principală". */
  const makeCover = (id: string) => {
    setPhotos((prev) => {
      const picked = prev.find((photo) => photo.id === id)
      return picked ? [picked, ...prev.filter((photo) => photo.id !== id)] : prev
    })
  }

  const publish = async () => {
    setSaving(true)
    setError(null)
    try {
      const carId = await carsService.create(toCreateRequest(draft, mode))

      // Fotografiile se urcă după ce anunțul există: au nevoie de id-ul lui. Secvențial, ca
      // ordinea de pe server să fie cea aleasă aici — coperta prima.
      for (const photo of photos) {
        await carsService.uploadImage(carId, photo.file)
      }

      if (hidePlate && !isAdmin) {
        setPayingPlateFor(carId)
        return
      }

      onSaved(carId)
    } catch {
      setError('Nu am putut salva anunțul. Verifică datele și încearcă din nou.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="p-stack p-srlpage" style={{ gap: 20 }}>
      {/* Mașina e deja salvată: cu sau fără plată, formularul se închide pe ea. */}
      <HiddenPlateCheckoutDialog
        carId={payingPlateFor}
        onClose={() => payingPlateFor && onSaved(payingPlateFor)}
        onPaid={() => payingPlateFor && onSaved(payingPlateFor)}
      />
      <PageHeader
        title={isAdmin ? 'Adaugă o mașină în catalog' : 'Adaugă o mașină în flotă'}
        actions={
          <Button variant="ghost" onClick={onCancel}>
            Renunță
          </Button>
        }
      />

      {error && <Note tone="neg">{error}</Note>}

      <div className="p-wizard">
        <StepRail active={step} visited={visited} incomplete={incomplete} onSelect={goTo} />

        <div className="p-wizard__main">
          <Panel
            title={STEPS[stepIndex].title}
            action={
              <span className="p-xs p-muted" style={{ fontWeight: 650 }}>
                Pasul {stepIndex + 1} din {STEPS.length}
              </span>
            }
          >
            {step === 'vehicul' && <VehicleStep draft={draft} update={update} />}
            {step === 'oferta' && <OfferStep draft={draft} update={update} mode={mode} />}
            {step === 'poze' && (
              <PhotosStep
                photos={photos}
                onAdd={addPhotos}
                onRemove={removePhoto}
                onMakeCover={makeCover}
                hidePlate={hidePlate}
                onHidePlate={isAdmin ? undefined : setHidePlate}
              />
            )}
            {step === 'locatie' && <LocationStep draft={draft} update={update} />}
            {step === 'dosar' && <DossierStep draft={draft} update={update} />}
            {step === 'preview' && (
              <PreviewStep
                draft={draft}
                photoCount={photos.length}
                incomplete={incomplete}
                onFix={goTo}
                mode={mode}
              />
            )}

            {currentMissing.length > 0 && step !== 'preview' && (
              <div style={{ marginTop: 20 }}>
                <Note tone="warn">Completează câmpurile obligatorii ca să poți publica anunțul.</Note>
              </div>
            )}

            <div className="p-row p-row--between" style={{ marginTop: 24, gap: 8 }}>
              <Button
                variant="ghost"
                disabled={stepIndex === 0}
                icon={LuArrowLeft}
                onClick={() => goTo(STEPS[stepIndex - 1].id)}
              >
                Înapoi
              </Button>

              {step === 'preview' ? (
                <Button
                  variant="primary"
                  disabled={saving || incomplete.size > 0}
                  loading={saving}
                  onClick={() => void publish()}
                >
                  {saving ? 'Se salvează…' : 'Salvează anunțul'}
                </Button>
              ) : (
                <Button variant="primary" iconRight={LuArrowRight} onClick={() => goTo(STEPS[stepIndex + 1].id)}>
                  Continuă
                </Button>
              )}
            </div>
          </Panel>
        </div>

        <aside className="p-wizard__preview">
          <div className="p-section-label">Cum arată în marketplace</div>
          <ListingPreview draft={draft} coverUrl={photos[0]?.url ?? null} photoCount={photos.length} />
        </aside>
      </div>
    </div>
  )
}

/** Pasul final: ce e gata, ce lipsește și ce nu blochează publicarea. */
function PreviewStep({
  draft,
  photoCount,
  incomplete,
  onFix,
  mode,
}: {
  draft: CarDraft
  photoCount: number
  incomplete: Set<StepId>
  onFix: (step: StepId) => void
  mode: WizardMode
}) {
  const dossier = Math.round(dossierCompletion(draft) * 100)

  const checks: { ok: boolean; title: string; detail: string; step?: StepId; blocking: boolean }[] = [
    {
      ok: !incomplete.has('vehicul') && !incomplete.has('oferta'),
      title: 'Date principale',
      detail: incomplete.has('vehicul') || incomplete.has('oferta')
        ? 'Marca, modelul, anul, prețul și descrierea sunt obligatorii.'
        : 'Anunțul poate fi publicat.',
      step: incomplete.has('vehicul') ? 'vehicul' : 'oferta',
      blocking: true,
    },
    {
      ok: !incomplete.has('locatie'),
      title: 'Locație',
      detail: incomplete.has('locatie')
        ? 'Orașul e obligatoriu.'
        : draft.latitude != null
          ? 'Oraș și pin pe hartă.'
          : 'Oraș setat. Fără pin pe hartă, anunțul pierde 10 puncte.',
      step: 'locatie',
      blocking: true,
    },
    {
      ok: photoCount >= 3,
      title: `Fotografii (${photoCount})`,
      detail: photoCount >= 6
        ? 'Punctaj complet pentru media anunțului.'
        : photoCount >= 3
          ? 'Ai punctaj parțial. De la 6 fotografii primești punctajul complet.'
          : 'Fără fotografii anunțul e greu de ales. Nu blochează publicarea.',
      step: 'poze',
      blocking: false,
    },
    {
      ok: dossier >= 80,
      title: `Dosar vehicul ${dossier}%`,
      detail: 'Nu blochează publicarea.',
      step: 'dosar',
      blocking: false,
    },
  ]

  return (
    <div className="p-stack" style={{ gap: 10 }}>
      {checks.map((check) => (
        <div key={check.title} className="p-wizcheck">
          <span className={cx('p-wizcheck__icon', check.ok ? 'is-ok' : check.blocking ? 'is-block' : 'is-warn')}>
            {check.ok ? <LuCircleCheck aria-hidden /> : <LuCircleAlert aria-hidden />}
          </span>

          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="p-wizcheck__title">{check.title}</div>
            <div className="p-xs p-muted">{check.detail}</div>
          </div>

          {!check.ok && check.step && (
            <Button size="sm" variant="ghost" onClick={() => onFix(check.step!)}>
              Completează
            </Button>
          )}
        </div>
      ))}

      <div style={{ marginTop: 8 }}>
        <Note>
          {mode === 'admin'
            ? 'Anunțul devine vizibil în marketplace imediat după salvare.'
            : 'Anunțul devine vizibil după validare și după activarea plății, din „Mașinile mele".'}
        </Note>
      </div>
    </div>
  )
}
