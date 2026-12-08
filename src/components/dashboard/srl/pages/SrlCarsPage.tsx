import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link as RouterLink, useNavigate } from 'react-router-dom'
import { LuCar, LuPlus, LuX } from 'react-icons/lu'

import { SRL_PATHS, srlCarPath } from '../../../../config/srlNavigation'
import { withIntent } from '../../../../config/dashboardNav'
import { useQuickActionIntent } from '../../layout/useQuickActionIntent'
import { carsService, type Car, type CarLead } from '../../../../services/cars.service'
import { rentalsService, type Rental, type RentalDocumentType } from '../../../../services/rentals.service'
import { Button, Empty, IconButton, Note, Search, Segmented, Select, Skeleton, Tabs } from '../../pfa-ui'
import { Amount, PageHeader, Panel, StatCard, StatGrid, StatusChip } from '../../ui'
import { CarDocumentsDialog } from '../CarDocumentsDialog'
import { CarEditDialog } from '../CarEditDialog'
import { FleetCarCard } from '../FleetCarCard'
import { ListingQuotaCard } from '../ListingQuotaCard'
import { getErrorMessage } from '../../../../utils/errorHandler'
import { NewRentalDialog } from '../NewRentalDialog'
import { PublishCarDialog } from '../PublishCarDialog'

/**
 * Flota, ca punct de plecare al operațiunilor.
 *
 * Pagina folosea ecranul de administrare a anunțurilor — același tabel pe care îl vede adminul
 * RIDElance peste toate mașinile din piață. Bun la moderat anunțuri, nepotrivit pentru cineva
 * care își ține flota: acolo întrebarea nu e „ce anunțuri am", ci „ce fac cu mașina asta acum".
 *
 * De aceea fiecare mașină e un card cu patru acțiuni scrise pe el, iar închirierile și service-ul
 * nu se mai deschid din pagini separate: se pornesc de aici sau din dosarul mașinii.
 */

type TabId = 'masini' | 'solicitari' | 'statistici'

const TABS: { id: TabId; label: string }[] = [
  { id: 'masini', label: 'Mașini' },
  { id: 'solicitari', label: 'Solicitări' },
  { id: 'statistici', label: 'Statistici' },
]

type FilterId = 'toate' | 'inchiriate' | 'libere' | 'nepublicate'

const FILTERS: { id: FilterId; label: string }[] = [
  { id: 'toate', label: 'Toate' },
  { id: 'inchiriate', label: 'Închiriate' },
  { id: 'libere', label: 'Libere' },
  { id: 'nepublicate', label: 'Nepublicate' },
]

const LEAD_STATUSES = ['Nou', 'Contactat', 'În discuție', 'Acceptat', 'Respins']

const LEAD_STATUS_TO_API: Record<string, string> = {
  Nou: 'New',
  Contactat: 'Contacted',
  'În discuție': 'InDiscussion',
  Acceptat: 'Accepted',
  Respins: 'Rejected',
}

/** O închiriere ține mașina cât timp nu s-a încheiat și nu s-a anulat. */
const holdsCar = (rental: Rental): boolean => rental.status !== 'completed' && rental.status !== 'cancelled'

const formatDate = (iso: string): string => new Date(iso).toLocaleDateString('ro-RO')

/** Ce document cere fiecare acțiune rapidă. Procesele-verbale merg împreună: sunt aceeași operație, în două momente. */
const DOCUMENT_INTENTS = {
  contract: { title: 'Contract de închiriere', types: ['RentalContract'] as RentalDocumentType[] },
  protocol: {
    title: 'Proces-verbal de predare / primire',
    types: ['HandoverProtocol', 'ReturnProtocol'] as RentalDocumentType[],
  },
} as const

type DocumentIntent = keyof typeof DOCUMENT_INTENTS

export function SrlCarsPage() {
  const navigate = useNavigate()

  const [cars, setCars] = useState<Car[]>([])
  const [rentals, setRentals] = useState<Rental[]>([])
  const [leads, setLeads] = useState<CarLead[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  /** Câte anunțuri active include abonamentul. Cele folosite se numără din `cars`, ca să se schimbe odată cu ele. */
  const [includedListings, setIncludedListings] = useState<number | null>(null)

  const [tab, setTab] = useState<TabId>('masini')
  const [filter, setFilter] = useState<FilterId>('toate')
  const [search, setSearch] = useState('')

  const [editing, setEditing] = useState<Car | null>(null)
  const [rentingCarId, setRentingCarId] = useState<string | null>(null)
  const [documentsFor, setDocumentsFor] = useState<{ carId: string; intent: DocumentIntent } | null>(null)
  /** Mașina care se publică acum: dialogul întreabă de anunțul extra și de numărul ascuns. */
  const [publishingCarId, setPublishingCarId] = useState<string | null>(null)

  const [reloadToken, setReloadToken] = useState(0)
  const reload = useCallback(() => setReloadToken((token) => token + 1), [])

  /**
   * Ce a cerut meniul „+”. Nimic nu se copiază în stare: tab-ul, filtrul și dialogurile se derivă
   * din intenție cât timp ea e în adresă, iar orice alegere a omului o închide.
   */
  const { intent, clearIntent } = useQuickActionIntent()

  useEffect(() => {
    let cancelled = false

    Promise.all([
      carsService.getMyCars(),
      rentalsService.getOverview(),
      carsService.getLeads(),
      carsService.getListingQuota(),
    ])
      .then(([myCars, overview, myLeads, quota]) => {
        if (cancelled) return
        setCars(myCars)
        setRentals(overview.rentals)
        setLeads(myLeads)
        setIncludedListings(quota.included)
        setError(null)
      })
      .catch(() => {
        if (!cancelled) setError('Nu am putut încărca flota.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [reloadToken])

  /** Închirierea care ține fiecare mașină acum. Una singură: perioadele nu se suprapun. */
  const currentRentals = useMemo(() => {
    const map = new Map<string, Rental>()
    for (const rental of rentals) {
      if (holdsCar(rental) && !map.has(rental.carId)) map.set(rental.carId, rental)
    }
    return map
  }, [rentals])

  // „Publică anunț” arată mașinile nepublicate, „Generează contract” pe cele închiriate — acolo
  // sunt butoanele care fac asta, pe fiecare mașină.
  const activeTab: TabId = intent === 'anunt' || intent === 'contract' ? 'masini' : tab
  const activeFilter: FilterId = intent === 'anunt' ? 'nepublicate' : intent === 'contract' ? 'inchiriate' : filter

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase()

    return cars.filter((car) => {
      if (needle && !`${car.brand} ${car.model} ${car.details?.plateNumber ?? ''}`.toLowerCase().includes(needle)) {
        return false
      }
      if (activeFilter === 'inchiriate') return currentRentals.has(car.id)
      if (activeFilter === 'libere') return !currentRentals.has(car.id)
      if (activeFilter === 'nepublicate') return car.listingStatus !== 'Published' || !car.active
      return true
    })
  }, [cars, search, activeFilter, currentRentals])

  const togglePublish = async (id: string) => {
    // Publicarea trece prin dialog (anunț extra, număr ascuns); retragerea rămâne un click.
    const target = cars.find((car) => car.id === id)
    if (target && target.listingStatus !== 'Published') {
      setPublishingCarId(id)
      return
    }
    try {
      const next = await carsService.toggleActive(id)
      setCars((prev) => prev.map((car) => (car.id === id ? { ...car, ...next } : car)))
    } catch (err) {
      // Serverul spune de ce: de obicei, că s-au terminat anunțurile incluse în abonament.
      setError(getErrorMessage(err, 'Nu am putut schimba starea anunțului.'))
    }
  }

  const archive = async (id: string) => {
    if (!window.confirm('Scoți mașina din flotă? Anunțul dispare de pe piață, dar închirierile, dosarul și mentenanța rămân.')) {
      return
    }
    try {
      const next = await carsService.archive(id)
      setCars((prev) => prev.map((car) => (car.id === id ? { ...car, ...next } : car)))
    } catch {
      setError('Nu am putut scoate mașina din flotă.')
    }
  }

  const setLeadStatus = async (id: string, label: string) => {
    try {
      await carsService.updateLeadStatus(id, LEAD_STATUS_TO_API[label] ?? label)
      setLeads((prev) => prev.map((lead) => (lead.id === id ? { ...lead, status: label } : lead)))
    } catch {
      setError('Nu am putut actualiza statusul solicitării.')
    }
  }

  const rentedCount = cars.filter((car) => currentRentals.has(car.id)).length
  const cancelExtra = async (id: string) => {
    if (!window.confirm('Oprești anunțul extra? Abonamentul de 39,90 lei pe lună se oprește, iar anunțul trece pe pauză dacă nu mai ai loc în cele incluse.')) return
    try {
      await carsService.cancelExtraListing(id)
      reload()
    } catch (err) {
      setError(getErrorMessage(err, 'Nu am putut opri anunțul extra.'))
    }
  }

  const publishedCount = cars.filter((car) => car.active).length
  // Aceeași regulă ca pe server (`ListingQuota`): un loc e ocupat de un anunț publicat.
  const usedListings = cars.filter((car) => car.listingStatus === 'Published').length
  const quota =
    includedListings === null
      ? null
      : { included: includedListings, used: usedListings, remaining: Math.max(0, includedListings - usedListings) }

  // Cu o singură mașină închiriată, „Generează contract” n-are ce întreba: deschide contractul ei.
  const onlyRentedCarId = currentRentals.size === 1 ? [...currentRentals.keys()][0] : null
  const activeDocuments =
    documentsFor ?? (intent === 'contract' && onlyRentedCarId ? { carId: onlyRentedCarId, intent: 'contract' as DocumentIntent } : null)
  const documentsCar = cars.find((car) => car.id === activeDocuments?.carId) ?? null
  const documentsIntent = activeDocuments ? DOCUMENT_INTENTS[activeDocuments.intent] : null
  const renting = rentingCarId !== null || intent === 'inchiriere'

  if (loading) {
    return (
      <div className="p-stack p-srlpage" style={{ gap: 20 }}>
        <Skeleton h={72} r={12} />
        <div className="p-srl-stats4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} h={110} r={12} />
          ))}
        </div>
        <div className="p-fleetgrid">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} h={340} r={12} />
          ))}
        </div>
      </div>
    )
  }

  const closeButton = (onClick: () => void) => <IconButton icon={LuX} label="Închide" size="sm" onClick={onClick} />

  return (
    <div className="p-stack p-srlpage" style={{ gap: 20 }}>
      <PageHeader
        title="Mașinile mele"
        actions={<AddCarButton />}
        // Pe telefon, „Adaugă mașină” e în meniul „+” din antet.
        actionsOnMobile={false}
      />

      {error && (
        <Note tone="neg" actions={closeButton(() => setError(null))}>
          {error}
        </Note>
      )}

      <StatGrid columns={4}>
        <StatCard label="Mașini în flotă" value={String(cars.length)} helper={`${publishedCount} vizibile în piață`} variant="accent" />
        <StatCard label="Închiriate acum" value={String(rentedCount)} helper={`${cars.length - rentedCount} libere`} />
        <StatCard label="Solicitări" value={String(leads.length)} helper={`${leads.filter((l) => l.status === 'Nou').length} necitite`} />
        {quota && <ListingQuotaCard quota={quota} />}
      </StatGrid>

      <Tabs<TabId>
        value={activeTab}
        onChange={(next) => {
          setTab(next)
          clearIntent()
        }}
        label="Secțiunile flotei"
        items={TABS.map((entry) => ({ value: entry.id, label: entry.label }))}
      />

      {activeTab === 'masini' && (
        <div className="p-stack" style={{ gap: 16 }}>
          {intent === 'anunt' && (
            <Note tone={quota && quota.remaining === 0 ? 'warn' : 'accent'} actions={closeButton(clearIntent)}>
              {quota && quota.remaining === 0
                ? `Ai folosit toate cele ${quota.included} anunțuri incluse în abonament. Un anunț nou se publică după ce retragi unul dintre cele active sau după ce treci la un abonament cu mai multe anunțuri — nu publicăm nimic automat.`
                : `Alege mașina și apasă „Publică” pe cardul ei.${quota ? ` Mai ai ${quota.remaining} din ${quota.included} anunțuri incluse în abonament.` : ''}`}
            </Note>
          )}
          {intent === 'contract' && !onlyRentedCarId && (
            <Note
              actions={
                <>
                  {currentRentals.size === 0 && (
                    <Button
                      size="sm"
                      onClick={() => navigate(withIntent(SRL_PATHS.cars, 'inchiriere'), { replace: true })}
                    >
                      Înregistrează închiriere
                    </Button>
                  )}
                  {closeButton(clearIntent)}
                </>
              }
            >
              {currentRentals.size === 0
                ? 'Contractul se generează dintr-o închiriere, iar acum nicio mașină nu e închiriată.'
                : 'Alege mașina și apasă „Contract” pe cardul ei.'}
            </Note>
          )}
          {cars.length > 0 && (
            <div className="p-fleetbar">
              <Search
                value={search}
                onChange={setSearch}
                placeholder="Caută după marcă, model sau număr"
                style={{ maxWidth: 340, width: '100%' }}
              />
              <Segmented<FilterId>
                value={activeFilter}
                onChange={(value) => {
                  setFilter(value)
                  clearIntent()
                }}
                label="Filtrează mașinile"
                options={FILTERS.map((entry) => ({ value: entry.id, label: entry.label }))}
              />
            </div>
          )}

          {cars.length === 0 ? (
            <EmptyFleet />
          ) : visible.length === 0 ? (
            <Panel>
              <p className="p-muted" style={{ margin: 0, padding: '12px 0' }}>
                Nicio mașină aici. Schimbă filtrul sau caută altceva.
              </p>
            </Panel>
          ) : (
            <div className="p-fleetgrid">
              {visible.map((car) => (
                <FleetCarCard
                  key={car.id}
                  car={car}
                  rental={currentRentals.get(car.id) ?? null}
                  onOpen={() => navigate(srlCarPath(car.id))}
                  onNewRental={() => setRentingCarId(car.id)}
                  onContract={() => setDocumentsFor({ carId: car.id, intent: 'contract' })}
                  onProtocol={() => setDocumentsFor({ carId: car.id, intent: 'protocol' })}
                  onEdit={() => setEditing(car)}
                  onTogglePublish={() => void togglePublish(car.id)}
                  onCancelExtra={() => void cancelExtra(car.id)}
                  onArchive={() => void archive(car.id)}
                  noListingsLeft={quota?.remaining === 0}
                />
              ))}
            </div>
          )}
        </div>
      )}
      {activeTab === 'solicitari' && <LeadsPanel leads={leads} onStatusChange={(id, status) => void setLeadStatus(id, status)} />}

      {activeTab === 'statistici' && <StatsPanel cars={cars} />}

      <CarEditDialog
        open={editing !== null}
        car={editing}
        mode="owner"
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null)
          reload()
        }}
      />

      <PublishCarDialog
        car={cars.find((car) => car.id === publishingCarId) ?? null}
        quota={quota}
        onClose={() => setPublishingCarId(null)}
        onChanged={reload}
      />

      <NewRentalDialog
        open={renting}
        cars={cars}
        fixedCarId={rentingCarId ?? undefined}
        onClose={() => {
          setRentingCarId(null)
          clearIntent()
        }}
        onSaved={() => {
          setRentingCarId(null)
          clearIntent()
          reload()
        }}
      />

      {documentsCar && documentsIntent && (
        <CarDocumentsDialog
          open
          car={documentsCar}
          rentals={rentals.filter((rental) => rental.carId === documentsCar.id)}
          only={documentsIntent.types}
          title={documentsIntent.title}
          onClose={() => {
            setDocumentsFor(null)
            clearIntent()
          }}
          onNewRental={() => {
            const carId = documentsCar.id
            setDocumentsFor(null)
            clearIntent()
            setRentingCarId(carId)
          }}
        />
      )}
    </div>
  )
}

/**
 * Butonul de adăugare.
 *
 * Adăugarea unei mașini e singura acțiune de pe ecran care creează ceva; restul operează pe ce
 * există. De aceea e singurul buton plin din antet și singurul cu umbră.
 */
function AddCarButton() {
  return (
    <Button variant="primary" icon={LuPlus} to={SRL_PATHS.addCar}>
      Adaugă mașină
    </Button>
  )
}

/** Flota goală. Un singur drum înainte, scris mare. */
function EmptyFleet() {
  return (
    <div className="p-fleetempty">
      <Empty icon={LuCar} title="Nicio mașină în flotă" action={<AddCarButton />} />
    </div>
  )
}

/** Cererile primite pe anunțuri. Singura acțiune e statusul: restul discuției se poartă pe telefon. */
function LeadsPanel({
  leads,
  onStatusChange,
}: {
  leads: CarLead[]
  onStatusChange: (id: string, status: string) => void
}) {
  if (leads.length === 0) {
    return (
      <Panel title="Solicitări">
        <p className="p-muted" style={{ margin: 0, padding: '12px 0' }}>
          Nicio solicitare încă.
        </p>
      </Panel>
    )
  }

  return (
    <Panel title="Solicitări">
      <div className="p-table-wrap">
        <table className="p-table" style={{ minWidth: 760 }}>
          <thead>
            <tr>
              {['Client', 'Mașină', 'Data', 'Status'].map((header) => (
                <th key={header}>{header}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {leads.map((lead) => (
              <tr key={lead.id} style={{ verticalAlign: 'top' }}>
                <td>
                  <div style={{ fontWeight: 700 }}>{lead.userName}</div>
                  <div className="p-xs p-muted">
                    {lead.userPhone} · {lead.userEmail}
                  </div>
                  {lead.message && (
                    <div className="p-xs" style={{ fontStyle: 'italic', marginTop: 4 }}>
                      „{lead.message}”
                    </div>
                  )}
                </td>
                <td>
                  <div className="p-row p-row--wrap" style={{ gap: '5px 8px' }}>
                    <span style={{ fontWeight: 650 }}>{lead.carName}</span>
                    {/* Lista de așteptare e altă discuție decât o cerere obișnuită. */}
                    {lead.intent === 'Waitlist' && <StatusChip label="Listă de așteptare" tone="warning" size="sm" />}
                  </div>
                  <div className="p-xs p-muted">
                    {[
                      lead.city,
                      lead.weeks ? `${lead.weeks} săpt.` : null,
                      lead.preferredStartDate ? `de la ${formatDate(lead.preferredStartDate)}` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                </td>
                <td className="p-muted">{formatDate(lead.createdAtUtc)}</td>
                <td>
                  <div style={{ width: 150 }}>
                    <Select
                      value={lead.status}
                      onValueChange={(value) => onStatusChange(lead.id, value)}
                      aria-label={`Status ${lead.userName}`}
                      options={LEAD_STATUSES.map((option) => ({ value: option, label: option }))}
                    />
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

/** Cât de bine merg anunțurile. Totalurile sus, apoi fiecare mașină pe rândul ei. */
function StatsPanel({ cars }: { cars: Car[] }) {
  const totals = cars.reduce(
    (acc, car) => ({
      views: acc.views + (car.stats?.views ?? 0),
      clicks: acc.clicks + (car.stats?.clicks ?? 0),
      forms: acc.forms + (car.stats?.forms ?? 0),
    }),
    { views: 0, clicks: 0, forms: 0 },
  )

  const conversion = totals.views > 0 ? Math.round((totals.forms / totals.views) * 1000) / 10 : 0

  return (
    <div className="p-stack" style={{ gap: 16 }}>
      <StatGrid columns={4}>
        <StatCard label="Vizualizări" value={totals.views.toLocaleString('ro-RO')} />
        <StatCard label="Click-uri" value={totals.clicks.toLocaleString('ro-RO')} />
        <StatCard label="Cereri" value={totals.forms.toLocaleString('ro-RO')} />
        <StatCard label="Conversie" value={`${conversion}%`} helper="cereri din vizualizări" />
      </StatGrid>

      <Panel title="Pe mașini">
        {cars.length === 0 ? (
          <p className="p-muted" style={{ margin: 0, padding: '12px 0' }}>
            Nicio mașină publicată încă.
          </p>
        ) : (
          <div className="p-table-wrap">
            <table className="p-table" style={{ minWidth: 640 }}>
              <thead>
                <tr>
                  {['Mașină', 'Preț', 'Vizualizări', 'Click-uri', 'Cereri'].map((header) => (
                    <th key={header}>{header}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {cars.map((car) => (
                  <tr key={car.id}>
                    <td>
                      <RouterLink to={srlCarPath(car.id)} className="p-carlink">
                        {car.brand} {car.model}
                      </RouterLink>
                    </td>
                    <td>
                      <Amount value={car.pricePerWeek} unit="lei/săpt." size="row" decimals={0} />
                    </td>
                    <td>{(car.stats?.views ?? 0).toLocaleString('ro-RO')}</td>
                    <td>{(car.stats?.clicks ?? 0).toLocaleString('ro-RO')}</td>
                    <td>{(car.stats?.forms ?? 0).toLocaleString('ro-RO')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  )
}

export default SrlCarsPage
