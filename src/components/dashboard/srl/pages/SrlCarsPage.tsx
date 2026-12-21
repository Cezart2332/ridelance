import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { LuCar, LuInbox, LuPlus, LuX } from 'react-icons/lu'

import { SRL_PATHS, srlCarPath } from '../../../../config/srlNavigation'
import { withIntent } from '../../../../config/dashboardNav'
import { useQuickActionIntent } from '../../layout/useQuickActionIntent'
import { carsService, type Car, type CarLead } from '../../../../services/cars.service'
import { rentalsService, type Rental, type RentalDocumentType } from '../../../../services/rentals.service'
import { Badge, Button, Card, Empty, IconButton, Money, Note, Page, PageHeader, Search, Segmented, Select, Stat, Stats, Tabs } from '../../pfa-ui'
import { carName, holdsCar } from '../data/fleet'
import { CarDocumentsDialog } from '../CarDocumentsDialog'
import { CarEditDialog } from '../CarEditDialog'
import { FleetCarCard } from '../FleetCarCard'
import { getErrorMessage } from '../../../../utils/errorHandler'
import { NewRentalDialog } from '../NewRentalDialog'
import { DataTable, PageLoading } from '../parts'
import { PublishCarDialog } from '../PublishCarDialog'

/**
 * Flota, ca punct de plecare al operațiunilor.
 *
 * Pagina folosea ecranul de administrare a anunțurilor — același tabel pe care îl vede adminul
 * RIDElance peste toate mașinile din piață. Bun la moderat anunțuri, nepotrivit pentru cineva
 * care își ține flota: acolo întrebarea nu e „ce anunțuri am", ci „ce fac cu mașina asta acum".
 *
 * De aceea fiecare mașină e un card cu pasul ei următor, iar restul stă în meniul din colț.
 */

const TITLE = 'Mașini și anunțuri'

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

const formatDate = (iso: string): string => new Date(iso).toLocaleDateString('ro-RO')
const formatCount = (value: number): string => value.toLocaleString('ro-RO')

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

  if (loading) return <PageLoading title={TITLE} />

  const closeButton = (onClick: () => void) => <IconButton icon={LuX} label="Închide" size="sm" onClick={onClick} />

  return (
    <Page>
      <PageHeader title={TITLE} actions={<AddCarButton />} />

      {error && (
        <Note tone="neg" actions={closeButton(() => setError(null))}>
          {error}
        </Note>
      )}

      <Stats cols={4}>
        <Stat label="Mașini în flotă" value={cars.length} />
        <Stat label="Închiriate acum" value={rentedCount} />
        <Stat label="Anunțuri publicate" value={usedListings} unit={quota ? `din ${quota.included}` : undefined} />
        <Stat label="Solicitări noi" value={leads.filter((lead) => lead.status === 'Nou').length} />
      </Stats>

      <Tabs<TabId>
        value={activeTab}
        onChange={(next) => {
          setTab(next)
          clearIntent()
        }}
        label="Secțiunile flotei"
        items={TABS.map((entry) => ({ value: entry.id, label: entry.label, count: entry.id === 'solicitari' ? leads.length : undefined }))}
      />

      {activeTab === 'masini' && (
        <div className="p-stack" style={{ gap: 16 }}>
          {intent === 'anunt' && (
            <Note tone={quota && quota.remaining === 0 ? 'warn' : 'accent'} actions={closeButton(clearIntent)}>
              {quota && quota.remaining === 0
                ? `Ai folosit toate cele ${quota.included} anunțuri incluse în abonament. Un anunț nou se publică după ce retragi unul dintre cele active sau după ce treci la un abonament cu mai multe anunțuri — nu publicăm nimic automat.`
                : `Alege mașina și apasă „Publică anunțul” din meniul ei.${quota ? ` Mai ai ${quota.remaining} din ${quota.included} anunțuri incluse în abonament.` : ''}`}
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
            <Card>
              <Empty icon={LuCar} title="Nicio mașină aici" />
            </Card>
          ) : (
            <div className="p-fcars p-fcars--wide">
              {visible.map((car) => (
                <FleetCarCard
                  key={car.id}
                  car={car}
                  rental={currentRentals.get(car.id) ?? null}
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
    </Page>
  )
}

/** Singura acțiune de pe ecran care creează ceva; restul operează pe ce există. */
function AddCarButton() {
  return (
    <Button variant="primary" icon={LuPlus} to={SRL_PATHS.addCar}>
      Mașină nouă
    </Button>
  )
}

/** Flota goală. Un singur drum înainte. */
function EmptyFleet() {
  return (
    <Card>
      <Empty icon={LuCar} title="Nicio mașină în flotă" action={<AddCarButton />} />
    </Card>
  )
}

/** Cererile primite pe anunțuri. Singura acțiune e statusul: restul discuției se poartă pe telefon. */
function LeadsPanel({ leads, onStatusChange }: { leads: CarLead[]; onStatusChange: (id: string, status: string) => void }) {
  return (
    <Card flush bare>
      <DataTable
        isEmpty={leads.length === 0}
        empty={<Empty icon={LuInbox} title="Nicio solicitare încă" />}
        columns={[{ label: 'Client' }, { label: 'Mașină', desktop: true }, { label: 'Data', desktop: true }, { label: 'Status' }]}
      >
        {leads.map((lead) => (
          <tr key={lead.id}>
            <td>
              <span className="p-strong">{lead.userName}</span>
              <div className="p-xs p-subtle">
                <a href={`tel:${lead.userPhone.replace(/\s/g, '')}`} className="p-rowlink">{lead.userPhone}</a>
                <span className="p-hide-sm"> · {lead.userEmail}</span>
                <span className="p-show-sm"> · {lead.carName}</span>
              </div>
              {lead.message && <div className="p-small p-muted" style={{ marginTop: 4 }}>„{lead.message}”</div>}
            </td>
            <td className="p-hide-sm">
              <span className="p-row" style={{ gap: 8 }}>
                {lead.carName}
                {/* Lista de așteptare e altă discuție decât o cerere obișnuită. */}
                {lead.intent === 'Waitlist' && <Badge tone="warn">Listă de așteptare</Badge>}
              </span>
              <div className="p-xs p-subtle">
                {[lead.city, lead.weeks ? `${lead.weeks} săpt.` : null, lead.preferredStartDate ? `de la ${formatDate(lead.preferredStartDate)}` : null].filter(Boolean).join(' · ')}
              </div>
            </td>
            <td className="p-hide-sm p-muted p-nowrap">{formatDate(lead.createdAtUtc)}</td>
            <td style={{ width: 170 }}>
              <Select
                value={lead.status}
                onValueChange={(value) => onStatusChange(lead.id, value)}
                aria-label={`Status ${lead.userName}`}
                options={LEAD_STATUSES.map((option) => ({ value: option, label: option }))}
              />
            </td>
          </tr>
        ))}
      </DataTable>
    </Card>
  )
}

/** Cât de bine merg anunțurile. Totalurile sus, apoi fiecare mașină pe rândul ei. */
function StatsPanel({ cars }: { cars: Car[] }) {
  const sum = (key: 'views' | 'clicks' | 'forms') => cars.reduce((acc, car) => acc + (car.stats?.[key] ?? 0), 0)
  const views = sum('views')
  const forms = sum('forms')
  const conversion = views > 0 ? Math.round((forms / views) * 1000) / 10 : 0

  return (
    <>
      <Stats cols={4}>
        <Stat label="Vizualizări" value={formatCount(views)} />
        <Stat label="Click-uri" value={formatCount(sum('clicks'))} />
        <Stat label="Cereri" value={formatCount(forms)} />
        <Stat label="Cereri din vizualizări" value={formatCount(conversion)} unit="%" />
      </Stats>
      <Card title="Pe mașini" flush bare>
        <DataTable
          isEmpty={cars.length === 0}
          empty={<Empty icon={LuCar} title="Nicio mașină publicată încă" />}
          columns={[{ label: 'Mașină' }, { label: 'Chirie', right: true, desktop: true }, { label: 'Vizualizări', right: true }, { label: 'Click-uri', right: true, desktop: true }, { label: 'Cereri', right: true }]}
        >
          {cars.map((car) => (
            <tr key={car.id}>
              <td><Link to={srlCarPath(car.id)} className="p-rowlink p-strong">{carName(car)}</Link></td>
              <td className="p-r p-hide-sm"><Money value={car.pricePerWeek} decimals={0} /></td>
              <td className="p-r p-num">{formatCount(car.stats?.views ?? 0)}</td>
              <td className="p-r p-num p-hide-sm">{formatCount(car.stats?.clicks ?? 0)}</td>
              <td className="p-r p-num">{formatCount(car.stats?.forms ?? 0)}</td>
            </tr>
          ))}
        </DataTable>
      </Card>
    </>
  )
}
