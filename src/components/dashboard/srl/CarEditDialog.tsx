import { useCallback, useRef, useState } from 'react'
import { LuMapPin, LuUpload, LuX } from 'react-icons/lu'

import {
  carsService,
  getCarImageUrl,
  type Car,
  type CarListingDetails,
} from '../../../services/cars.service'
import { BOLT_CATEGORIES, CAR_BRANDS, CAR_BRANDS_DATA, UBER_CATEGORIES } from '../../../data/carCatalog'
import {
  OFFER_TYPE_FROM_API,
  OFFER_TYPE_TO_API,
  STATUS_FROM_API,
  STATUS_TO_API,
  LISTING_SOURCE_FROM_API,
  LISTING_SOURCE_TO_API,
} from '../../../utils/carLabels'
import { AddressSearch } from '../../cars/map/AddressSearch'
import { PinPicker } from '../../cars/map/LazyMaps'
import { reverseGeocode } from '../../../lib/geocoding'
import { HiddenPlateCheckoutDialog } from './HiddenPlateCheckoutDialog'
import { HIDDEN_PLATE_LEI } from './paidExtras'
import { Button, ChipPicker, Combobox, Dialog, Field, Input, Note, Select, Switch, Tabs, Textarea } from '../pfa-ui'
import { TalonScan } from './TalonScan'

/**
 * Editarea unei mașini.
 *
 * Înainte era un formular unic, de patru secțiuni numerotate, într-un dialog care se derula cât
 * trei ecrane: cine intra să schimbe prețul trecea peste hartă, peste categorii și peste galerie.
 * Aici aceleași câmpuri stau pe cinci taburi, fiecare cu o singură întrebare — ce e mașina, ce
 * scrie în anunț, cât costă, unde e, cum arată.
 *
 * Ce se salvează e neschimbat: același payload, aceeași ordine (întâi mașina, apoi pozele noi).
 * `details` pleacă întreg, nu parțial — pe server `Apply` suprascrie tot obiectul, deci o
 * trimitere parțială ar șterge numărul de înmatriculare și VIN-ul, adică exact ce cere contractul.
 */

/** Punctul de plecare când mașina n-are încă detalii. */
const BLANK_DETAILS: CarListingDetails = {
  zone: null,
  latitude: null,
  longitude: null,
  showExactLocation: false,
  useCompanyContacts: true,
  color: null,
  seats: null,
  minimumPeriod: null,
  conditions: null,
  availableFromUtc: null,
  plateNumber: null,
  vin: null,
  mileage: null,
  firstRegistrationAtUtc: null,
}

const BADGES = ['Consum Mic', 'Hybrid', 'GPL', 'Top Rated', 'Nou', 'Reducere']
const ENGINES = ['Electric', 'Hybrid', 'GPL', 'Benzină', 'Diesel']
const TRANSMISSIONS = ['Automată', 'Manuală']
const OFFER_TYPES = ['Închiriere săptămânală', 'La rămânere']
const AVAILABILITY = ['Disponibilă acum', 'În curând', 'Indisponibilă', 'În service']

interface LocalImage {
  id: string
  previewUrl: string
  file?: File
  isExisting?: boolean
}

type TabId = 'masina' | 'anunt' | 'pret' | 'locatie' | 'foto'

/** Taburile, cu tabul pe care trebuie deschisă fiecare eroare de validare. */
const TABS: { id: TabId; label: string }[] = [
  { id: 'masina', label: 'Mașina' },
  { id: 'anunt', label: 'Anunț' },
  { id: 'pret', label: 'Preț' },
  { id: 'locatie', label: 'Locație' },
  { id: 'foto', label: 'Fotografii' },
]

export interface CarEditDialogProps {
  open: boolean
  /**
   * Mașina editată.
   *
   * Dialogul nu adaugă mașini: și adminul, și proprietarul trec prin wizardul pe șase pași, care
   * are unde să încapă. `null` înseamnă doar că nu e nimic de editat, deci nu se randează.
   */
  car: Car | null
  /** Adminul publică direct; proprietarul trece prin plată și validare. */
  mode: 'admin' | 'owner'
  onClose: () => void
  onSaved: () => void
}

/**
 * Dialogul se montează abia când se deschide, iar conținutul poartă `key`-ul mașinii.
 *
 * Așa starea pornește din props, la montare, în loc să fie resetată de un efect la fiecare
 * deschidere — altfel dialogul ar fi păstrat ce a tastat cineva pentru mașina precedentă, iar
 * corectura ar fi însemnat un setState în efect, adică o randare în plus la fiecare deschidere.
 */
export function CarEditDialog({ open, car, ...rest }: CarEditDialogProps) {
  if (!open || !car) return null

  return <CarEditForm key={car.id} car={car} {...rest} />
}

/** Punctul de plecare al formularului: mașina, cu etichetele traduse din valorile API. */
function initialDraft(car: Car): Partial<Car> {
  return {
    ...car,
    offerType: OFFER_TYPE_FROM_API[car.offerType] ?? car.offerType,
    status: STATUS_FROM_API[car.status] ?? car.status,
    listingSource: LISTING_SOURCE_FROM_API[car.listingSource] ?? car.listingSource,
  }
}

function CarEditForm({ car, mode, onClose, onSaved }: Omit<CarEditDialogProps, 'open' | 'car'> & { car: Car }) {
  const isOwner = mode === 'owner'
  const [draft, setDraft] = useState<Partial<Car>>(() => initialDraft(car))
  const [images, setImages] = useState<LocalImage[]>(() =>
    car.images.map((img) => ({ id: img.id, previewUrl: getCarImageUrl(img.imageUrl), isExisting: true })),
  )
  const [tab, setTab] = useState<TabId>('masina')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [payingPlate, setPayingPlate] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const details: CarListingDetails = { ...BLANK_DETAILS, ...draft.details }

  const patch = (values: Partial<Car>) => setDraft((prev) => ({ ...prev, ...values }))

  const patchDetails = (values: Partial<CarListingDetails>) =>
    setDraft((prev) => ({ ...prev, details: { ...BLANK_DETAILS, ...prev.details, ...values } }))

  /** Pinul mutat completează orașul și zona înapoi, la fel ca în wizard. */
  const placePin = (latitude: number, longitude: number) => {
    patchDetails({ latitude, longitude })
    void reverseGeocode(latitude, longitude).then((place) => {
      if (!place) return
      setDraft((prev) => ({
        ...prev,
        location: place.city ?? prev.location,
        details: {
          ...BLANK_DETAILS,
          ...prev.details,
          latitude,
          longitude,
          zone: place.zone ?? prev.details?.zone ?? null,
        },
      }))
    })
  }

  // Fără `useMemo`: e un `find` peste câteva zeci de mărci, iar compilatorul React îl memoizează
  // oricum — o dependență scrisă de mână ar fi doar un lucru în plus care se poate desincroniza.
  const models = CAR_BRANDS_DATA.find(
    (item) => item.brand.toLowerCase() === (draft.brand ?? '').toLowerCase(),
  )?.models ?? []

  const addFiles = useCallback((files: FileList | File[]) => {
    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
    const valid = Array.from(files).filter((f) => allowed.includes(f.type) && f.size <= 10 * 1024 * 1024)
    setImages((prev) => [
      ...prev,
      ...valid.map((file) => ({
        id: Math.random().toString(36).slice(2),
        previewUrl: URL.createObjectURL(file),
        file,
      })),
    ])
  }, [])

  const removeImage = async (id: string) => {
    const image = images.find((i) => i.id === id)
    if (!image) return

    // O poză deja urcată se șterge de pe server pe loc; una doar aleasă se uită local.
    if (image.isExisting && draft?.id) {
      try {
        await carsService.deleteImage(draft.id, id)
      } catch (cause) {
        setError(messageOf(cause, 'Nu am putut șterge imaginea.'))
        return
      }
    } else if (image.file) {
      URL.revokeObjectURL(image.previewUrl)
    }

    setImages((prev) => prev.filter((i) => i.id !== id))
  }

  /**
   * Ce lipsește ca să se poată salva, cu tabul unde se completează.
   *
   * Ca la generarea documentelor: problema se spune o dată, cu drumul către ea, nu ca un mesaj
   * care lasă omul să caute câmpul prin cinci taburi.
   */
  const problem = ((): { tab: TabId; message: string } | null => {
    if (!draft.brand?.trim() || !draft.model?.trim()) {
      return { tab: 'masina', message: 'Completează marca și modelul.' }
    }
    if (!draft.pricePerWeek || draft.pricePerWeek <= 0) {
      return { tab: 'pret', message: 'Pune un preț pe săptămână.' }
    }
    if (draft.discountActive && (draft.oldPrice == null || draft.oldPrice <= draft.pricePerWeek)) {
      return { tab: 'pret', message: 'La reducere activă, prețul vechi trebuie să fie mai mare decât cel actual.' }
    }
    return null
  })()

  const save = async () => {
    if (problem) {
      setTab(problem.tab)
      setError(problem.message)
      return
    }

    setSaving(true)
    setError(null)

    try {
      const payload = {
        brand: draft.brand!,
        model: draft.model!,
        year: draft.year!,
        engine: draft.engine!,
        transmission: draft.transmission!,
        location: draft.location!,
        pricePerWeek: draft.pricePerWeek!,
        oldPrice: draft.oldPrice,
        discountActive: draft.discountActive ?? false,
        garantie: draft.garantie,
        offerType: OFFER_TYPE_TO_API[draft.offerType!] || draft.offerType!,
        status: STATUS_TO_API[draft.status!] || draft.status!,
        uberCategories: draft.uberCategories ?? [],
        boltCategories: draft.boltCategories ?? [],
        badges: draft.badges ?? [],
        description: draft.description ?? '',
        active: draft.active ?? !isOwner,
        listingSource:
          LISTING_SOURCE_TO_API[draft.listingSource as string] ?? draft.listingSource ?? 'Ridelance',
        details: draft.details,
      }

      await carsService.update(car.id, payload)

      for (const image of images.filter((i) => !i.isExisting && i.file)) {
        await carsService.uploadImage(car.id, image.file!)
      }

      onSaved()
    } catch (cause) {
      setError(messageOf(cause, 'Nu am putut salva mașina.'))
    } finally {
      setSaving(false)
    }
  }

  const title = `${draft.brand} ${draft.model}`.trim() || 'Editează mașina'

  const opts = (values: readonly string[]) => values.map((value) => ({ value, label: value }))
  const brandOptions = CAR_BRANDS.filter((b) => b.toLowerCase().includes((draft.brand ?? '').toLowerCase())).slice(0, 30)
  const modelOptions = models.filter((m) => m.toLowerCase().includes((draft.model ?? '').toLowerCase()))

  return (
    <Dialog
      open
      onClose={saving ? () => undefined : onClose}
      title={title}
      width={860}
      onSubmit={() => void save()}
      footer={
        <div className="p-careditfoot">
          {/* Ce lipsește se scrie lângă butonul de salvare, nu doar după ce s-a apăsat degeaba. */}
          <span className="p-xs p-muted">{problem ? problem.message : ''}</span>
          <div className="p-row" style={{ gap: 8 }}>
            <Button variant="ghost" onClick={onClose} disabled={saving}>
              Renunță
            </Button>
            <Button variant="primary" type="submit" disabled={saving} loading={saving}>
              {saving ? 'Se salvează…' : 'Salvează'}
            </Button>
          </div>
        </div>
      }
    >
      <div className="p-cptabs">
        <Tabs<TabId>
          value={tab}
          onChange={setTab}
          label="Secțiunile mașinii"
          items={TABS.map((entry) => ({
            value: entry.id,
            label: entry.label,
            count: entry.id === 'foto' && images.length > 0 ? images.length : undefined,
          }))}
        />
      </div>

      {error && (
        <div style={{ marginBottom: 18 }}>
          <Note tone="neg">{error}</Note>
        </div>
      )}

      {tab === 'masina' && (
        <div className="p-stack" style={{ gap: 22 }}>
          <Group label="Ce mașină e">
            <div className="p-fields">
              <Field label="Marcă">
                <Combobox
                  value={draft.brand ?? ''}
                  onInputChange={(value) => patch({ brand: value, model: '' })}
                  options={brandOptions}
                  getLabel={(option) => option}
                  onPick={(value) => patch({ brand: value, model: '' })}
                  aria-label="Marcă"
                />
              </Field>
              <Field label="Model">
                <Combobox
                  value={draft.model ?? ''}
                  onInputChange={(value) => patch({ model: value })}
                  options={modelOptions}
                  getLabel={(option) => option}
                  onPick={(value) => patch({ model: value })}
                  aria-label="Model"
                />
              </Field>
              <Field label="An de fabricație">
                <Input type="number" value={draft.year ?? ''} onChange={(e) => patch({ year: parseInt(e.target.value, 10) })} />
              </Field>
              <Field label="Motorizare">
                <Select value={draft.engine ?? 'GPL'} onValueChange={(engine) => patch({ engine })} aria-label="Motorizare" options={opts(ENGINES)} />
              </Field>
              <Field label="Cutie de viteze">
                <Select
                  value={draft.transmission ?? 'Manuală'}
                  onValueChange={(transmission) => patch({ transmission })}
                  aria-label="Cutie de viteze"
                  options={opts(TRANSMISSIONS)}
                />
              </Field>
              <Field label="Culoare">
                <Input value={details.color ?? ''} onChange={(e) => patchDetails({ color: e.target.value || null })} />
              </Field>
            </div>
          </Group>

          {/* Numărul și VIN-ul nu sunt pentru anunț: fără ele nu se poate genera contractul. */}
          <Group label="Identificare">
            <div className="p-stack" style={{ gap: 16 }}>
              <TalonScan
                onRead={(scan) =>
                  // Forma funcțională, nu `details`: ce s-a citit se așază peste starea curentă,
                  // nu peste cea din randarea în care s-a apăsat butonul.
                  setDraft((prev) => ({
                    ...prev,
                    details: {
                      ...BLANK_DETAILS,
                      ...prev.details,
                      plateNumber: scan.plateNumber?.value ?? prev.details?.plateNumber ?? null,
                      vin: scan.vin?.value ?? prev.details?.vin ?? null,
                    },
                  }))
                }
              />
              <div className="p-fields">
                <Field label="Număr de înmatriculare">
                  <Input
                    value={details.plateNumber ?? ''}
                    onChange={(e) => patchDetails({ plateNumber: e.target.value.toUpperCase() || null })}
                  />
                </Field>
                <Field label="Serie de șasiu (VIN)">
                  <Input value={details.vin ?? ''} onChange={(e) => patchDetails({ vin: e.target.value.toUpperCase() || null })} />
                </Field>
                <Field label="Kilometraj">
                  <Input
                    type="number"
                    value={details.mileage ?? ''}
                    onChange={(e) => patchDetails({ mileage: e.target.value ? Number(e.target.value) : null })}
                  />
                </Field>
                <Field label="Număr de locuri">
                  <Input
                    type="number"
                    value={details.seats ?? ''}
                    onChange={(e) => patchDetails({ seats: e.target.value ? Number(e.target.value) : null })}
                  />
                </Field>
              </div>
            </div>
          </Group>
        </div>
      )}

      {tab === 'anunt' && (
        <div className="p-stack" style={{ gap: 22 }}>
          <Group label="Cum se oferă">
            <div className="p-fields">
              <Field label="Tip de ofertă">
                <Select
                  value={draft.offerType ?? OFFER_TYPES[0]}
                  onValueChange={(offerType) => patch({ offerType })}
                  aria-label="Tip de ofertă"
                  options={opts(OFFER_TYPES)}
                />
              </Field>
              <Field label="Disponibilitate">
                <Select
                  value={draft.status ?? AVAILABILITY[0]}
                  onValueChange={(status) => patch({ status })}
                  aria-label="Disponibilitate"
                  options={opts(AVAILABILITY)}
                />
              </Field>
            </div>
          </Group>

          <Group label="Categorii Uber">
            <ChipPicker
              label="Categorii Uber"
              options={UBER_CATEGORIES}
              value={draft.uberCategories ?? []}
              onChange={(uberCategories) => patch({ uberCategories })}
            />
          </Group>

          <Group label="Categorii Bolt">
            <ChipPicker
              label="Categorii Bolt"
              options={BOLT_CATEGORIES}
              value={draft.boltCategories ?? []}
              onChange={(boltCategories) => patch({ boltCategories })}
            />
          </Group>

          <Group label="Etichete">
            <ChipPicker label="Etichete" options={BADGES} value={draft.badges ?? []} onChange={(badges) => patch({ badges })} />
          </Group>

          <Field label="Descriere">
            <Textarea
              rows={4}
              placeholder="Mașină nefumători, cauciucuri noi, revizie făcută la 90.000 km…"
              value={draft.description ?? ''}
              onChange={(e) => patch({ description: e.target.value })}
            />
          </Field>
        </div>
      )}

      {tab === 'pret' && (
        <div className="p-stack" style={{ gap: 22 }}>
          <Group label="Cât costă">
            <div className="p-fields">
              <Field label="Preț pe săptămână">
                <div className="p-unitinput">
                  <Input type="number" value={draft.pricePerWeek ?? ''} onChange={(e) => patch({ pricePerWeek: parseFloat(e.target.value) })} />
                  <span>lei</span>
                </div>
              </Field>
              <Field label="Garanție">
                <div className="p-unitinput">
                  <Input
                    type="number"
                    value={draft.garantie ?? ''}
                    onChange={(e) => {
                      const value = parseFloat(e.target.value)
                      patch({ garantie: Number.isNaN(value) ? undefined : value })
                    }}
                  />
                  <span>lei</span>
                </div>
              </Field>
            </div>
          </Group>

          <Group label="Reducere">
            <div className="p-stack" style={{ gap: 12 }}>
              <div className="p-switchrow">
                <Switch
                  checked={draft.discountActive ?? false}
                  onChange={(discountActive) => patch({ discountActive })}
                  label="Arată o reducere"
                />
                <span>Arată o reducere</span>
              </div>
              {draft.discountActive && (
                <div style={{ maxWidth: 280 }}>
                  <Field label="Preț înainte de reducere">
                    <div className="p-unitinput">
                      <Input
                        type="number"
                        value={draft.oldPrice ?? ''}
                        onChange={(e) => patch({ oldPrice: parseFloat(e.target.value) || undefined })}
                      />
                      <span>lei</span>
                    </div>
                  </Field>
                </div>
              )}
            </div>
          </Group>

          {/* Adminul poate publica direct. Proprietarul nu: anunțul lui trece prin plată și
              validare, iar un comutator aici ar fi promis o vizibilitate pe care n-o dă. */}
          {!isOwner && (
            <Group label="Vizibilitate">
              <div className="p-switchrow">
                <Switch checked={draft.active ?? true} onChange={(active) => patch({ active })} label="Vizibil în marketplace" />
                <span>Vizibil în marketplace</span>
              </div>
            </Group>
          )}
        </div>
      )}

      {tab === 'locatie' && (
        <Group label="Unde se predă mașina">
          <div className="p-stack" style={{ gap: 14 }}>
            <AddressSearch
              value={details.latitude != null ? (draft.location ?? '') : ''}
              onPick={(place) => {
                setDraft((prev) => ({
                  ...prev,
                  location: place.city ?? prev.location,
                  details: {
                    ...BLANK_DETAILS,
                    ...prev.details,
                    latitude: place.latitude,
                    longitude: place.longitude,
                    zone: place.zone ?? prev.details?.zone ?? null,
                  },
                }))
              }}
            />
            <PinPicker latitude={details.latitude} longitude={details.longitude} onChange={placePin} />
            <div className="p-fields">
              <Field label="Oraș">
                <Input value={draft.location ?? ''} onChange={(e) => patch({ location: e.target.value })} />
              </Field>
              <Field label="Zonă sau cartier">
                <Input value={details.zone ?? ''} onChange={(e) => patchDetails({ zone: e.target.value || null })} />
              </Field>
            </div>
            {details.latitude != null && (
              <div className="p-row" style={{ gap: 8 }}>
                <LuMapPin aria-hidden className="p-accent" />
                <span className="p-xs p-muted">Pin pus pe hartă.</span>
                <Button size="sm" variant="ghost" onClick={() => patchDetails({ latitude: null, longitude: null })}>
                  Șterge pinul
                </Button>
              </div>
            )}
          </div>
        </Group>
      )}

      {tab === 'foto' && (
        <div className="p-stack" style={{ gap: 16 }}>
          {isOwner && (
            <div className="p-row p-row--between p-row--wrap" style={{ gap: 12 }}>
              <span style={{ fontWeight: 650, fontSize: 14 }}>
                {car.plateHidden ? 'Numărul de înmatriculare e ascuns în poze.' : `Ascunde numărul de înmatriculare în poze — ${HIDDEN_PLATE_LEI} lei`}
              </span>
              {!car.plateHidden && (
                <Button size="sm" onClick={() => setPayingPlate(true)}>
                  Plătește și ascunde
                </Button>
              )}
            </div>
          )}
          <button
            type="button"
            className={`p-dropzone${dragOver ? ' is-over' : ''}`}
            onDragOver={(e) => {
              e.preventDefault()
              setDragOver(true)
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragOver(false)
              if (e.dataTransfer.files.length > 0) addFiles(e.dataTransfer.files)
            }}
            onClick={() => fileInputRef.current?.click()}
          >
            <LuUpload aria-hidden />
            <strong>Trage pozele aici sau apasă ca să le alegi</strong>
            <span>JPG, PNG sau WEBP, până în 10 MB</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*"
            onChange={(e) => e.target.files && addFiles(e.target.files)}
            hidden
          />

          {images.length > 0 && (
            <div className="p-photogrid">
              {images.map((image, index) => (
                <div key={image.id} className="p-photogrid__item">
                  <img src={image.previewUrl} alt="" />
                  {index === 0 && <span className="p-photogrid__first">Prima poză</span>}
                  <button
                    type="button"
                    className="p-photogrid__remove"
                    aria-label="Șterge poza"
                    onClick={() => void removeImage(image.id)}
                  >
                    <LuX aria-hidden />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <HiddenPlateCheckoutDialog
        carId={payingPlate ? car.id : null}
        onClose={() => setPayingPlate(false)}
        onPaid={() => {
          setPayingPlate(false)
          onSaved()
        }}
      />
    </Dialog>
  )
}

/** Un grup de câmpuri: titlu, apoi conținut. */
function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="p-cpsub">{label}</h3>
      {children}
    </section>
  )
}

function messageOf(cause: unknown, fallback: string): string {
  const data = (cause as { response?: { data?: { detail?: string; title?: string } } })?.response?.data
  return data?.detail ?? data?.title ?? fallback
}

export default CarEditDialog
