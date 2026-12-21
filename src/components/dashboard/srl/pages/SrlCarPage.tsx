import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { LuChevronLeft, LuExternalLink, LuEye, LuFileText, LuHistory, LuPencil, LuPlus, LuTrash2, LuUpload, LuWrench, LuX } from 'react-icons/lu'

import { SRL_PATHS } from '../../../../config/srlNavigation'
import { useQuickActionIntent } from '../../layout/useQuickActionIntent'
import { carsService, type Car } from '../../../../services/cars.service'
import { documentService, type CarDossier, type CarDossierSlot } from '../../../../services/document.service'
import { openDocument } from '../../../common/documentViewerBus'
import { checksService, type VehicleEvent } from '../../../../services/checks.service'
import { maintenanceService, type MaintenanceEntry } from '../../../../services/maintenance.service'
import { rentalsService, type Rental } from '../../../../services/rentals.service'
import { Badge, Bar, Button, Card, Empty, IconButton, Money, Note, Page, Stat, Stats, Tabs, formatNumber, type Tone } from '../../pfa-ui'
import { carName, dayOf, formatDay, holdsCar, isRunning } from '../data/fleet'
import { CarEditDialog } from '../CarEditDialog'
import { MaintenanceEntryDialog } from '../MaintenanceEntryDialog'
import { NewRentalDialog } from '../NewRentalDialog'
import { AvailabilityBadge, CarPhoto, CarPrice } from '../FleetTile'
import { DataTable, Lines, OpenCell, OpenRow, PageError, PageLoading } from '../parts'
import { RentalBadge, RentalSheet } from '../RentalSheet'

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
  { id: 'inchirieri', label: 'Contracte' },
  { id: 'documente', label: 'Documente' },
  { id: 'mentenanta', label: 'Service' },
  { id: 'istoric', label: 'Istoric' },
]

const formatKm = (km: number | null | undefined): string => (km == null ? '—' : `${formatNumber(km, 0)} km`)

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
  /** Contractul deschis în panoul lateral. */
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

  const current = useMemo(() => rentals.find(holdsCar) ?? null, [rentals])

  const closeRental = async (rental: Rental) => {
    if (!window.confirm(`Închei contractul cu ${rental.tenant.name}?`)) return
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

  if (loading) return <PageLoading title="Dosarul mașinii" />
  if (!car) return <PageError title="Dosarul mașinii" message={error ?? 'Mașina nu a fost găsită.'} onRetry={reload} />

  /**
   * „Generează contract”: contractul e al unei închirieri, nu al mașinii — se deschide cel al
   * închirierii în curs sau, dacă nu mai e niciuna, al celei mai recente. Fără nicio închiriere,
   * primul pas e chiar închirierea.
   */
  const contractRental =
    rentals.find(holdsCar) ??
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

  const today = dayOf(new Date())
  const serviceCost = maintenance.filter((entry) => dayOf(entry.performedAtUtc) <= today).reduce((sum, entry) => sum + entry.costBani / 100, 0)

  return (
    <Page>
      <Link to={SRL_PATHS.cars} className="p-back p-desktop-only">
        <LuChevronLeft aria-hidden />
        Mașini și anunțuri
      </Link>

      <section className="p-carhero">
        <div className="p-carhero__photo">
          <CarPhoto car={car} />
        </div>
        <div className="p-carhero__main">
          <div className="p-row p-row--wrap" style={{ gap: 6 }}>
            <AvailabilityBadge rental={current} />
            <Badge tone={car.active ? 'pos' : 'neutral'}>{car.active ? 'Publicat' : 'Nepublicat'}</Badge>
          </div>
          <h1>{carName(car)}</h1>
          <p className="p-muted">{[car.year, car.engine, car.details?.plateNumber || 'fără număr'].join(' · ')}</p>
          <CarPrice car={car} />
          <div className="p-carhero__actions">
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
        </div>
      </section>

      {error && (
        <Note tone="neg" actions={<IconButton icon={LuX} label="Închide" size="sm" onClick={() => setError(null)} />}>
          {error}
        </Note>
      )}

      <Stats cols={4}>
        <Stat label="Client" value={<span className="p-ellipsis" style={{ display: 'block' }}>{current && isRunning(current) ? current.tenant.name : '—'}</span>} />
        <Stat label="Kilometraj" value={car.details?.mileage != null ? formatNumber(car.details.mileage, 0) : '—'} unit={car.details?.mileage != null ? 'km' : undefined} />
        <Stat label="Cost service" value={<Money value={serviceCost} decimals={0} unit={null} />} unit="lei" />
        <Stat label="Dosar complet" value={dossier ? dossier.completionPercent : '—'} unit={dossier ? '%' : undefined} />
      </Stats>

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

      <RentalSheet
        rental={openDocuments}
        initialTab={intent === 'contract' ? 'documents' : 'details'}
        onClose={() => {
          closeDocuments()
          reload()
        }}
      />
    </Page>
  )
}

/**
 * Dosarul mașinii: ce document se așteaptă, ce e încărcat și ce expiră. Locurile sunt fixe, iar cele
 * goale rămân vizibile: o listă doar cu ce s-a încărcat n-ar spune niciodată ce lipsește.
 */
function DocumentsTab({ carId, dossier, onUploaded }: { carId: string; dossier: CarDossier; onUploaded: () => void }) {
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
    <Card title="Dosarul mașinii" bare>
      <input type="file" ref={inputRef} onChange={(event) => void onFile(event.target.files?.[0])} hidden />
      <div className="p-dossierbar">
        <Bar parts={[{ value: dossier.completionPercent, label: `${dossier.completionPercent}% complet` }, { value: 100 - dossier.completionPercent, color: 'var(--surface-3)' }]} />
        <span className="p-small p-muted p-num">{dossier.completionPercent}%</span>
      </div>
      {uploadError && (
        <div style={{ padding: '0 16px 12px' }}>
          <Note tone="neg">{uploadError}</Note>
        </div>
      )}
      <ul className="p-list">
        {dossier.slots.map((slot) => (
          <DossierRow key={slot.category} slot={slot} onUpload={() => pickFile(slot.category)} />
        ))}
      </ul>
    </Card>
  )
}

const SLOT_STATE: Record<CarDossierSlot['state'], { label: string; tone: Tone }> = {
  valid: { label: 'Valabil', tone: 'pos' },
  expiring_soon: { label: 'Expiră curând', tone: 'warn' },
  expired: { label: 'Expirat', tone: 'neg' },
  missing: { label: 'Lipsește', tone: 'warn' },
}

function DossierRow({ slot, onUpload }: { slot: CarDossierSlot; onUpload: () => void }) {
  const optional = slot.state === 'missing' && !slot.required
  return (
    <li className="p-item--wrap">
      <span className="p-item__main">
        <span className="p-row" style={{ gap: 8 }}>
          <span className="p-item__title p-ellipsis">{slot.label}</span>
          <Badge tone={optional ? 'neutral' : SLOT_STATE[slot.state].tone}>{optional ? 'Opțional' : SLOT_STATE[slot.state].label}</Badge>
        </span>
        {slot.expiresAtUtc && <span className="p-item__sub" style={{ display: 'block' }}>până pe {formatDay(slot.expiresAtUtc)}</span>}
      </span>
      <span className="p-item__end">
        {slot.documentId && (
          <Button size="sm" variant="ghost" icon={LuEye} onClick={() => openDocument(slot.documentId!, slot.fileName ?? slot.label)}>
            Vezi
          </Button>
        )}
        <Button size="sm" icon={LuUpload} onClick={onUpload}>
          {slot.documentId ? 'Înlocuiește' : 'Încarcă'}
        </Button>
      </span>
    </li>
  )
}

/** Cronologia mașinii. Se scrie singură, din acțiunile sistemului; nu se poate adăuga nimic de mână. */
function TimelineTab({ events }: { events: VehicleEvent[] }) {
  if (events.length === 0) return <Card><Empty icon={LuHistory} title="Niciun eveniment încă" /></Card>
  return (
    <Card title="Istoric">
      <ul className="p-timeline">
        {events.map((event) => (
          <li key={event.id}>
            <span className="p-timeline__date">{formatDay(event.occurredAtUtc)}</span>
            <span>{event.description}</span>
          </li>
        ))}
      </ul>
    </Card>
  )
}

/** Datele mașinii, despărțite în ce ține de vehicul și ce ține de anunț. */
function PresentationTab({ car }: { car: Car }) {
  const { details } = car
  return (
    <div className="p-grid p-grid--2" style={{ alignItems: 'start' }}>
      <Card title="Vehicul">
        <Lines
          rows={[
            ['Motorizare', car.engine || '—'],
            ['Transmisie', car.transmission || '—'],
            ['Culoare', details?.color || '—'],
            ['Locuri', details?.seats ?? '—'],
            ['Număr de înmatriculare', details?.plateNumber || '—'],
            ['VIN', details?.vin || '—'],
            ['Kilometraj', formatKm(details?.mileage)],
            ['Prima înmatriculare', details?.firstRegistrationAtUtc ? formatDay(details.firstRegistrationAtUtc) : '—'],
          ]}
        />
      </Card>
      <Card title="Anunț">
        <Lines
          rows={[
            ['Chirie pe săptămână', <Money key="price" value={car.pricePerWeek} decimals={0} />],
            ['Garanție', car.garantie != null ? <Money key="deposit" value={car.garantie} decimals={0} /> : '—'],
            ['Oraș', [car.location, details?.zone].filter(Boolean).join(', ') || '—'],
            ['Perioadă minimă', details?.minimumPeriod || '—'],
            ['Categorii', [...car.uberCategories, ...car.boltCategories].join(', ') || '—'],
          ]}
        />
        {car.description && <p className="p-prose p-muted" style={{ marginTop: 12 }}>{car.description}</p>}
      </Card>
    </div>
  )
}

/** Contractele mașinii. Rândul deschide contractul cu documentele, predarea și plățile lui. */
function RentalsTab({ rentals, onNew, onDocuments, onClose }: { rentals: Rental[]; onNew: () => void; onDocuments: (rental: Rental) => void; onClose: (rental: Rental) => void }) {
  return (
    <Card title="Contracte" flush bare aside={<Button size="sm" icon={LuPlus} onClick={onNew}>Închiriere nouă</Button>}>
      <DataTable
        isEmpty={rentals.length === 0}
        empty={<Empty icon={LuFileText} title="Mașina n-a fost încă închiriată" />}
        columns={[{ label: 'Client' }, { label: 'Perioadă', desktop: true }, { label: 'Stare', desktop: true }, { label: 'Chirie', right: true }, { label: '', right: true }]}
      >
        {[...rentals]
          .sort((a, b) => b.startAtUtc.localeCompare(a.startAtUtc))
          .map((rental) => (
            <OpenRow key={rental.id} onOpen={() => onDocuments(rental)}>
              <OpenCell onOpen={() => onDocuments(rental)} title={rental.tenant.name} sub={rental.publicCode} />
              <td className="p-hide-sm p-muted p-nowrap">{formatDay(rental.startAtUtc, false)} – {formatDay(rental.endAtUtc)}</td>
              <td className="p-hide-sm"><RentalBadge status={rental.status} /></td>
              <td className="p-r"><Money value={rental.weeklyRentBani / 100} decimals={0} /></td>
              <td className="p-r">
                {holdsCar(rental) && (
                  <Button
                    size="sm"
                    onClick={(event) => {
                      event.stopPropagation()
                      onClose(rental)
                    }}
                  >
                    Încheie
                  </Button>
                )}
              </td>
            </OpenRow>
          ))}
      </DataTable>
    </Card>
  )
}

function MaintenanceTab({ entries, onAdd, onDelete }: { entries: MaintenanceEntry[]; onAdd: () => void; onDelete: (id: string) => void }) {
  return (
    <Card title="Service" bare aside={<Button size="sm" icon={LuPlus} onClick={onAdd}>Intervenție nouă</Button>}>
      {entries.length === 0 ? (
        <Empty icon={LuWrench} title="Nicio intervenție înregistrată" />
      ) : (
        <ul className="p-list">
          {entries.map((entry) => (
            <li key={entry.id}>
              <span className="p-item__main">
                <span className="p-item__title" style={{ display: 'block' }}>{entry.title}</span>
                <span className="p-item__sub" style={{ display: 'block' }}>
                  {formatDay(entry.performedAtUtc)}
                  {entry.mileage != null ? ` · ${formatKm(entry.mileage)}` : ''}
                </span>
              </span>
              <span className="p-item__end">
                <Money value={entry.costBani / 100} decimals={0} />
                <IconButton icon={LuTrash2} size="sm" className="p-iconbtn--danger" label={`Șterge intervenția ${entry.title}`} onClick={() => onDelete(entry.id)} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
