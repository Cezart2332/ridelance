import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { LuArrowLeft, LuExternalLink, LuEye, LuPencil, LuPlus, LuTrash2, LuUpload, LuX } from 'react-icons/lu'

import { SRL_PATHS } from '../../../../config/srlNavigation'
import { useQuickActionIntent } from '../../layout/useQuickActionIntent'
import { carsService, type Car } from '../../../../services/cars.service'
import { documentService, type CarDossier, type CarDossierSlot } from '../../../../services/document.service'
import { openDocument } from '../../../common/documentViewerBus'
import { checksService, type VehicleEvent } from '../../../../services/checks.service'
import { maintenanceService, type MaintenanceEntry } from '../../../../services/maintenance.service'
import { rentalsService, type Rental } from '../../../../services/rentals.service'
import { formatCarStatus } from '../../../../utils/carLabels'
import { Button, Dialog, IconButton, Note, Skeleton, Tabs } from '../../pfa-ui'
import { Amount, PageHeader, Panel, StatCard, StatGrid, StatusChip } from '../../ui'
import { CarEditDialog } from '../CarEditDialog'
import { MaintenanceEntryDialog } from '../MaintenanceEntryDialog'
import { NewRentalDialog } from '../NewRentalDialog'
import { RentalChecksPanel } from '../RentalChecksPanel'
import { RentalDocumentsPanel } from '../RentalDocumentsPanel'
import { RentalPaymentsPanel } from '../RentalPaymentsPanel'

/**
 * Pagina unei mașini din flotă — locul din care pornesc operațiunile pe ea.
 *
 * Până acum flota avea o listă de mașini și liste separate de închirieri și de mentenanță, fără
 * niciun ecran care să le adune pe una singură. Ca să afli ce s-a întâmplat cu o mașină trebuia să
 * treci prin trei pagini și să filtrezi din ochi.
 *
 * Acum e și singurul loc în care se **fac** lucrurile: închirierea se deschide de aici, documentele
 * ei se generează de aici, intervențiile de service se înregistrează de aici. Paginile de
 * închirieri și de mentenanță au rămas ce erau de fapt — istoricul flotei, la nivel de flotă.
 *
 * Cele cinci taburi din spec §13, toate cu date: prezentare, închirieri, documente, mentenanță și
 * istoric.
 */

type TabId = 'prezentare' | 'inchirieri' | 'documente' | 'mentenanta' | 'istoric'

const TABS: { id: TabId; label: string }[] = [
  { id: 'prezentare', label: 'Prezentare' },
  { id: 'inchirieri', label: 'Închirieri' },
  { id: 'documente', label: 'Documente' },
  { id: 'mentenanta', label: 'Mentenanță' },
  { id: 'istoric', label: 'Istoric' },
]

const formatDate = (iso: string): string => new Date(iso).toLocaleDateString('ro-RO')

const formatKm = (km: number | null | undefined): string =>
  km == null ? '—' : `${km.toLocaleString('ro-RO')} km`

export function SrlCarPage() {
  const { carId = '' } = useParams()

  const [car, setCar] = useState<Car | null>(null)
  const [rentals, setRentals] = useState<Rental[]>([])
  const [maintenance, setMaintenance] = useState<MaintenanceEntry[]>([])
  const [dossier, setDossier] = useState<CarDossier | null>(null)
  const [timeline, setTimeline] = useState<VehicleEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tab, setTab] = useState<TabId>('prezentare')
  const [reloadToken, setReloadToken] = useState(0)

  const [editing, setEditing] = useState(false)
  const [renting, setRenting] = useState(false)
  const [addingMaintenance, setAddingMaintenance] = useState(false)
  /** Închirierea al cărei set de documente e deschis. */
  const [documentsFor, setDocumentsFor] = useState<Rental | null>(null)

  // Meniul „+” deschis pe mașina asta: acțiunile rămân pe ea, fără să mai ceară mașina.
  const { intent, clearIntent } = useQuickActionIntent()

  const reload = useCallback(() => setReloadToken((token) => token + 1), [])

  useEffect(() => {
    let cancelled = false

    // Doar mașina e obligatorie. Restul (închirieri, mentenanță, dosar, istoric) are un gol în loc:
    // înainte, oricare dintre ele căzută ascundea toată pagina sub „Nu am putut încărca mașina”.
    Promise.all([
      carsService.getById(carId),
      rentalsService.getOverview().catch(() => ({ rentals: [] as Rental[] })),
      maintenanceService.getOverview(carId).catch(() => ({ entries: [] as MaintenanceEntry[] })),
      documentService.getCarDossier(carId).catch(() => null),
      checksService.getTimeline(carId).catch(() => [] as VehicleEvent[]),
    ])
      .then(([loadedCar, overview, maintenanceOverview, carDossier, events]) => {
        if (cancelled) return
        setCar(loadedCar)
        // Închirierile vin întregi și se filtrează aici: o flotă are zeci, nu zeci de mii, iar un
        // parametru nou pe endpoint ar fi fost cod în plus pentru aceeași listă.
        setRentals(overview.rentals.filter((r) => r.carId === carId))
        setMaintenance(maintenanceOverview.entries)
        setDossier(carDossier)
        setTimeline(events)
        setError(null)
      })
      .catch(() => {
        if (!cancelled) setError('Nu am putut încărca mașina.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [carId, reloadToken])

  const openRentals = useMemo(
    () => rentals.filter((r) => r.status !== 'completed' && r.status !== 'cancelled'),
    [rentals],
  )

  const closeRental = async (rental: Rental) => {
    try {
      await rentalsService.close(rental.id, null)
      reload()
    } catch {
      setError('Nu am putut încheia închirierea.')
    }
  }

  const removeMaintenance = async (id: string) => {
    try {
      await maintenanceService.remove(id)
      reload()
    } catch {
      setError('Nu am putut șterge intervenția.')
    }
  }

  if (loading) {
    return (
      <div className="p-stack p-srlpage" style={{ gap: 20 }}>
        <Skeleton h={96} r={12} />
        <Skeleton h={320} r={12} />
      </div>
    )
  }

  if (error && !car) {
    return (
      <div className="p-srlpage">
        <Note tone="neg">{error}</Note>
      </div>
    )
  }

  if (!car) {
    return (
      <div className="p-srlpage">
        <Note tone="neg">Mașina nu a fost găsită.</Note>
      </div>
    )
  }

  const title = `${car.brand} ${car.model}, ${car.year}`
  // Antetul din spec §13: identitatea fizică a mașinii, nu cea de anunț. Ce lipsește se scrie ca
  // lipsă — o liniuță e mai utilă decât un câmp care dispare.
  const identity = [
    car.details?.plateNumber || '— fără număr',
    car.details?.vin ? `VIN ${car.details.vin}` : '— fără VIN',
    formatKm(car.details?.mileage),
  ].join(' · ')


  /**
   * „Generează contract”: contractul e al unei închirieri, nu al mașinii — se deschide cel al
   * închirierii în curs sau, dacă nu mai e niciuna, al celei mai recente. Fără nicio închiriere,
   * primul pas e chiar închirierea.
   */
  const contractRental =
    rentals.find((r) => r.status !== 'completed' && r.status !== 'cancelled') ??
    [...rentals].sort((a, b) => b.startAtUtc.localeCompare(a.startAtUtc))[0] ??
    null
  const openDocuments = documentsFor ?? (intent === 'contract' ? contractRental : null)
  const showRental = renting || intent === 'inchiriere' || (intent === 'contract' && contractRental === null)
  // „Încarcă document” de pe mașină duce în dosarul ei.
  const activeTab: TabId = intent === 'document' ? 'documente' : tab
  const closeDocuments = () => {
    setDocumentsFor(null)
    clearIntent()
  }

  return (
    <div className="p-stack p-srlpage" style={{ gap: 20 }}>
      {/* Pe telefon antetul are deja săgeata de înapoi. */}
      <Button variant="ghost" icon={LuArrowLeft} to={SRL_PATHS.cars} className="p-backdesk">
        Mașinile mele
      </Button>

      <PageHeader
        // Aici titlul e chiar mașina, nu numele paginii din antet: rămâne și pe telefon.
        keepTitleOnMobile
        title={title}
        subtitle={identity}
        actions={
          <div className="p-row p-row--wrap" style={{ gap: 8 }}>
            <Button variant="primary" icon={LuPlus} onClick={() => setRenting(true)}>
              Închiriere nouă
            </Button>
            <Button icon={LuPencil} onClick={() => setEditing(true)}>
              Editează
            </Button>
            <Button iconRight={LuExternalLink} href={`/masini/${car.slug}`}>
              Vezi anunțul
            </Button>
          </div>
        }
      />

      {error && (
        <Note tone="neg" actions={<IconButton icon={LuX} label="Închide" size="sm" onClick={() => setError(null)} />}>
          {error}
        </Note>
      )}

      <StatGrid columns={3} mobileColumns={3}>
        <StatCard label="Stare" value={formatCarStatus(car.status)} />
        <StatCard label="Închirieri deschise" value={String(openRentals.length)} />
        <StatCard label="Dosar vehicul" value={dossier ? `${dossier.completionPercent}%` : '—'} />
      </StatGrid>

      <Tabs<TabId>
        value={activeTab}
        onChange={(next) => {
          setTab(next)
          clearIntent()
        }}
        label="Secțiunile mașinii"
        items={TABS.map((entry) => ({ value: entry.id, label: entry.label }))}
      />

      {activeTab === 'prezentare' && <PresentationTab car={car} />}

      {activeTab === 'inchirieri' && (
        <RentalsTab
          rentals={rentals}
          onNew={() => setRenting(true)}
          onDocuments={setDocumentsFor}
          onClose={(rental) => void closeRental(rental)}
        />
      )}

      {activeTab === 'mentenanta' && (
        <MaintenanceTab
          entries={maintenance}
          onAdd={() => setAddingMaintenance(true)}
          onDelete={(id) => void removeMaintenance(id)}
        />
      )}

      {activeTab === 'documente' && dossier && <DocumentsTab carId={carId} dossier={dossier} onUploaded={reload} />}

      {activeTab === 'istoric' && <TimelineTab events={timeline} />}

      <CarEditDialog
        open={editing}
        car={car}
        mode="owner"
        onClose={() => setEditing(false)}
        onSaved={() => {
          setEditing(false)
          reload()
        }}
      />

      <NewRentalDialog
        open={showRental}
        cars={[car]}
        fixedCarId={car.id}
        onClose={() => {
          setRenting(false)
          clearIntent()
        }}
        onSaved={() => {
          setRenting(false)
          clearIntent()
          reload()
        }}
      />

      <MaintenanceEntryDialog
        open={addingMaintenance}
        cars={[car]}
        fixedCarId={car.id}
        onClose={() => setAddingMaintenance(false)}
        onSaved={() => {
          setAddingMaintenance(false)
          reload()
        }}
      />

      {/* Documentele se deschid peste pagina mașinii, nu într-un alt ecran: sunt un rezultat al
          închirierii, iar drumul înapoi la ea trebuie să fie un click. */}
      <Dialog
        open={openDocuments !== null}
        onClose={closeDocuments}
        title={openDocuments ? `Închirierea ${openDocuments.publicCode}` : ''}
        width={640}
        footer={<Button onClick={closeDocuments}>Închide</Button>}
      >
        {openDocuments && (
          <div className="p-stack" style={{ gap: 16 }}>
            <RentalDocumentsPanel rental={openDocuments} />
            <RentalChecksPanel rental={openDocuments} />
            <RentalPaymentsPanel rental={openDocuments} />
          </div>
        )}
      </Dialog>
    </div>
  )
}

/**
 * Dosarul mașinii: ce document se așteaptă, ce e încărcat și ce expiră.
 *
 * Sloturile sunt fixe, iar cele goale rămân vizibile. O listă doar cu ce s-a încărcat n-ar fi
 * spus niciodată ce lipsește — exact întrebarea la care trebuie să răspundă un dosar.
 */
function DocumentsTab({
  carId,
  dossier,
  onUploaded,
}: {
  carId: string
  dossier: CarDossier
  onUploaded: () => void
}) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [uploadingFor, setUploadingFor] = useState<string | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)

  const pickFile = (category: string) => {
    setUploadingFor(category)
    inputRef.current?.click()
  }

  const onFile = async (file: File | undefined) => {
    if (!file || !uploadingFor) return
    setUploadError(null)
    try {
      await documentService.upload(file, uploadingFor, undefined, undefined, undefined, undefined, carId)
      onUploaded()
    } catch {
      setUploadError('Nu am putut încărca documentul.')
    } finally {
      setUploadingFor(null)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <Panel title="Dosarul mașinii" subtitle={`${dossier.completionPercent}% complet`}>
      {uploadError && (
        <div style={{ marginBottom: 16 }}>
          <Note tone="neg">{uploadError}</Note>
        </div>
      )}

      <input type="file" ref={inputRef} onChange={(event) => void onFile(event.target.files?.[0])} hidden />

      <ul className="p-rentdocs">
        {dossier.slots.map((slot) => (
          <DossierRow
            key={slot.category}
            slot={slot}
            busy={uploadingFor === slot.category}
            onUpload={() => pickFile(slot.category)}
          />
        ))}
      </ul>
    </Panel>
  )
}

const SLOT_STATE: Record<CarDossierSlot['state'], { label: string; tone: 'active' | 'neutral' | 'error' }> = {
  valid: { label: 'Valabil', tone: 'active' },
  expiring_soon: { label: 'Expiră curând', tone: 'error' },
  expired: { label: 'Expirat', tone: 'error' },
  missing: { label: 'Lipsește', tone: 'neutral' },
}

function DossierRow({
  slot,
  busy,
  onUpload,
}: {
  slot: CarDossierSlot
  busy: boolean
  onUpload: () => void
}) {
  const state = SLOT_STATE[slot.state]

  return (
    <li className="p-rentdocs__row">
      <div style={{ minWidth: 0 }}>
        <div className="p-row" style={{ gap: 8 }}>
          <span className="p-rentdocs__name">{slot.label}</span>
          {!slot.required && <span className="p-xs p-subtle" style={{ fontWeight: 650 }}>opțional</span>}
        </div>
        <div className="p-xs p-muted p-ellipsis">
          {slot.fileName ?? 'Neîncărcat'}
          {slot.expiresAtUtc ? ` · expiră ${formatDate(slot.expiresAtUtc)}` : ''}
        </div>
      </div>

      <div className="p-row" style={{ gap: 8, flexShrink: 0 }}>
        <StatusChip tone={state.tone} label={state.label} />
        {slot.documentId && (
          <Button
            size="sm"
            variant="ghost"
            icon={LuEye}
            onClick={() => openDocument(slot.documentId!, slot.fileName ?? slot.label)}
          >
            Vezi
          </Button>
        )}
        <Button size="sm" variant="ghost" icon={LuUpload} onClick={onUpload} disabled={busy} loading={busy}>
          {slot.documentId ? 'Înlocuiește' : 'Încarcă'}
        </Button>
      </div>
    </li>
  )
}

/**
 * Cronologia mașinii. Se scrie singură, din acțiunile sistemului (spec §10).
 *
 * Nu se poate adăuga nimic de mână: un istoric în care poate scrie cineva nu mai e istoric, e o
 * listă de afirmații.
 */
function TimelineTab({ events }: { events: VehicleEvent[] }) {
  if (events.length === 0) {
    return (
      <Panel title="Istoric">
        <p className="p-muted p-small" style={{ margin: 0 }}>
          Încă nu s-a întâmplat nimic cu mașina asta.
        </p>
      </Panel>
    )
  }

  return (
    <Panel title="Istoric">
      <ul className="p-timeline">
        {events.map((event) => (
          <li key={event.id}>
            <span className="p-timeline__date">{formatDate(event.occurredAtUtc)}</span>
            <span>{event.description}</span>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

/** Datele mașinii, despărțite în ce ține de vehicul și ce ține de anunț. */
function PresentationTab({ car }: { car: Car }) {
  const vehicle: [string, string][] = [
    ['Motorizare', car.engine || '—'],
    ['Transmisie', car.transmission || '—'],
    ['Culoare', car.details?.color || '—'],
    ['Număr locuri', car.details?.seats ? String(car.details.seats) : '—'],
    ['Număr înmatriculare', car.details?.plateNumber || '—'],
    ['VIN', car.details?.vin || '—'],
    ['Kilometraj', formatKm(car.details?.mileage)],
    [
      'Prima înmatriculare',
      car.details?.firstRegistrationAtUtc ? formatDate(car.details.firstRegistrationAtUtc) : '—',
    ],
  ]

  const listing: [string, string][] = [
    ['Oraș', car.location || '—'],
    ['Zonă', car.details?.zone || '—'],
    ['Perioadă minimă', car.details?.minimumPeriod || '—'],
    ['Categorii', [...car.uberCategories, ...car.boltCategories].join(', ') || '—'],
  ]

  return (
    <div className="p-checks">
      <Panel title="Vehiculul">
        <DefinitionList rows={vehicle} />
      </Panel>

      <Panel title="Anunțul" action={<StatusChip tone={car.active ? 'active' : 'neutral'} label={car.active ? 'Publicat' : 'Nepublicat'} />}>
        <div className="p-row" style={{ gap: 6, alignItems: 'baseline', marginBottom: 12 }}>
          <Amount value={car.pricePerWeek} size="card" />
          <span className="p-small p-muted">lei / săptămână</span>
        </div>
        <DefinitionList rows={listing} />
      </Panel>
    </div>
  )
}

function DefinitionList({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="p-deflist">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

/**
 * Închirierile mașinii, cu ce se poate face pe fiecare.
 *
 * Butoanele astea stăteau în pagina de închirieri a flotei. Acolo trebuia întâi găsit rândul
 * potrivit printre toate contractele; aici sunt deja pe mașina în cauză.
 */
function RentalsTab({
  rentals,
  onNew,
  onDocuments,
  onClose,
}: {
  rentals: Rental[]
  onNew: () => void
  onDocuments: (rental: Rental) => void
  onClose: (rental: Rental) => void
}) {
  const action = (
    <Button size="sm" icon={LuPlus} onClick={onNew}>
      Închiriere nouă
    </Button>
  )

  if (rentals.length === 0) {
    return (
      <Panel title="Închirieri" action={action}>
        <p className="p-muted p-small" style={{ margin: 0 }}>
          Mașina n-a fost încă închiriată.
        </p>
      </Panel>
    )
  }

  return (
    <Panel title="Închirieri" action={action}>
      <div className="p-table-wrap">
        <table className="p-table" style={{ minWidth: 760 }}>
          <thead>
            <tr>
              {['Cod', 'Chiriaș', 'Perioadă', 'Chirie', 'Status', ''].map((header, index) => (
                <th key={header || index}>{header}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rentals.map((rental) => (
              <tr key={rental.id}>
                <td style={{ fontWeight: 700 }}>{rental.publicCode}</td>
                <td>{rental.tenant.name}</td>
                <td>
                  {formatDate(rental.startAtUtc)} – {formatDate(rental.endAtUtc)}
                </td>
                <td>
                  <Amount value={rental.weeklyRentBani / 100} size="row" />
                </td>
                <td>
                  <StatusChip
                    tone={rental.status === 'active' ? 'active' : 'neutral'}
                    label={rental.status === 'active' ? 'Activă' : 'Încheiată'}
                  />
                </td>
                <td style={{ textAlign: 'right' }}>
                  <div className="p-row" style={{ gap: 8, justifyContent: 'flex-end' }}>
                    <Button size="sm" variant="ghost" onClick={() => onDocuments(rental)}>
                      Documente
                    </Button>
                    {rental.status !== 'completed' && rental.status !== 'cancelled' && (
                      <Button size="sm" onClick={() => onClose(rental)}>
                        Încheie
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  )
}

function MaintenanceTab({
  entries,
  onAdd,
  onDelete,
}: {
  entries: MaintenanceEntry[]
  onAdd: () => void
  onDelete: (id: string) => void
}) {
  const action = (
    <Button size="sm" icon={LuPlus} onClick={onAdd}>
      Adaugă intervenție
    </Button>
  )

  if (entries.length === 0) {
    return (
      <Panel title="Mentenanță" action={action}>
        <p className="p-muted p-small" style={{ margin: 0 }}>
          Nicio intervenție înregistrată pentru mașina asta.
        </p>
      </Panel>
    )
  }

  return (
    <Panel title="Mentenanță" action={action}>
      <ul className="p-rentdocs">
        {entries.map((entry) => (
          <li key={entry.id} className="p-rentdocs__row">
            <div>
              <div className="p-rentdocs__name">{entry.title}</div>
              <div className="p-xs p-muted">
                {formatDate(entry.performedAtUtc)}
                {entry.mileage != null ? ` · ${formatKm(entry.mileage)}` : ''}
              </div>
            </div>
            <div className="p-row" style={{ gap: 8 }}>
              <Amount value={entry.costBani / 100} size="row" />
              <IconButton
                icon={LuTrash2}
                size="sm"
                className="p-iconbtn--danger"
                label={`Șterge intervenția ${entry.title}`}
                onClick={() => onDelete(entry.id)}
              />
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
