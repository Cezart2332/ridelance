import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { LuCarFront, LuSlidersHorizontal } from 'react-icons/lu'

import { pfaCarPath } from '../../../../config/pfaNavigation'
import { carsService, getCarImageUrl, type Car } from '../../../../services/cars.service'
import { formatCarOfferType, formatCarStatus, matchesOfferTypeFilter, matchesStatusFilter } from '../../../../utils/carLabels'
import { hasActiveDiscount } from '../../../../utils/carPricing'
import { formatLei } from '../../../../utils/vehiclePricing'
import { Badge, Button, Empty, Note, Page, PageHeader, Search, Select, Skeleton } from '../../pfa-ui'

const ALL = 'Toate'
const FILTERS = [
  { key: 'city', label: 'Oraș', options: ['București', 'Cluj-Napoca', 'Brașov', 'Timișoara', 'Iași', 'Constanța'] },
  { key: 'offer', label: 'Ofertă', options: ['Închiriere săptămânală', 'La rămânere'] },
  { key: 'engine', label: 'Motorizare', options: ['Electric', 'Hybrid', 'GPL', 'Benzină', 'Diesel'] },
  { key: 'gear', label: 'Cutie', options: ['Automată', 'Manuală'] },
  { key: 'status', label: 'Status', options: ['Disponibilă', 'În curând'] },
  { key: 'platform', label: 'Platformă', options: ['Uber', 'Bolt'] },
] as const
type FilterKey = (typeof FILTERS)[number]['key']
const EMPTY: Record<FilterKey, string> = { city: ALL, offer: ALL, engine: ALL, gear: ALL, status: ALL, platform: ALL }

/** Mașini de închiriat: filtre într-o bară, cardurile deschid pagina mașinii din dashboard. */
export function CarsPage() {
  const [cars, setCars] = useState<Car[] | null>(null)
  const [error, setError] = useState(false)
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState(EMPTY)
  const [sort, setSort] = useState<'asc' | 'desc'>('asc')
  const [more, setMore] = useState(false)

  useEffect(() => {
    carsService
      .getAll()
      .then(setCars)
      .catch(() => {
        setError(true)
        setCars([])
      })
  }, [])

  const list = useMemo(() => {
    const q = search.trim().toLowerCase()
    const f = filters
    const result = (cars ?? []).filter(
      (c) =>
        (!q || `${c.brand} ${c.model}`.toLowerCase().includes(q)) &&
        (f.city === ALL || c.location.includes(f.city)) &&
        (f.offer === ALL || matchesOfferTypeFilter(c.offerType, f.offer)) &&
        (f.engine === ALL || c.engine === f.engine) &&
        (f.gear === ALL || c.transmission === f.gear) &&
        (f.status === ALL || matchesStatusFilter(c.status, f.status)) &&
        (f.platform === ALL || [...c.uberCategories, ...c.boltCategories].some((cat) => cat.toLowerCase().includes(f.platform.toLowerCase()))),
    )
    return result.sort((a, b) => (sort === 'asc' ? a.pricePerWeek - b.pricePerWeek : b.pricePerWeek - a.pricePerWeek))
  }, [cars, search, filters, sort])

  const active = Object.values(filters).filter((v) => v !== ALL).length
  const select = (key: FilterKey, label: string, options: readonly string[]) => (
    <Select key={key} aria-label={label} value={filters[key]} onChange={(e) => setFilters((v) => ({ ...v, [key]: e.target.value }))}>
      <option value={ALL}>{label}: toate</option>
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </Select>
  )

  return (
    <Page>
      <PageHeader title="Mașini de închiriat" lede={cars ? `${list.length} ${list.length === 1 ? 'mașină' : 'mașini'}` : undefined} />

      <div className="p-filters">
        <Search value={search} onChange={setSearch} placeholder="Marcă sau model" style={{ flex: '1 1 220px' }} />
        {FILTERS.slice(0, 2).map((f) => select(f.key, f.label, f.options))}
        <Button variant={more || active > 2 ? 'secondary' : 'ghost'} icon={LuSlidersHorizontal} onClick={() => setMore((v) => !v)}>
          Filtre{active ? ` (${active})` : ''}
        </Button>
        <Select aria-label="Sortare" value={sort} onChange={(e) => setSort(e.target.value as 'asc' | 'desc')} style={{ width: 'auto' }}>
          <option value="asc">Preț crescător</option>
          <option value="desc">Preț descrescător</option>
        </Select>
      </div>
      {more && (
        <div className="p-filters p-enter">
          {FILTERS.slice(2).map((f) => select(f.key, f.label, f.options))}
          {active > 0 && (
            <Button variant="link" onClick={() => setFilters(EMPTY)}>
              Șterge filtrele
            </Button>
          )}
        </div>
      )}

      {error && <Note tone="neg">Nu am putut încărca mașinile.</Note>}

      {cars === null ? (
        <div className="p-cars">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} h={300} r={14} />
          ))}
        </div>
      ) : list.length === 0 ? (
        <Empty icon={LuCarFront} title="Nicio mașină găsită" action={active || search ? <Button onClick={() => (setFilters(EMPTY), setSearch(''))}>Șterge filtrele</Button> : undefined} />
      ) : (
        <div className="p-cars">
          {list.map((car) => (
            <CarCard key={car.id} car={car} />
          ))}
        </div>
      )}
    </Page>
  )
}

function CarCard({ car }: { car: Car }) {
  const cover = car.images[0]
  const discounted = hasActiveDiscount(car)
  const platforms = [car.uberCategories.length > 0 && 'uber', car.boltCategories.length > 0 && 'bolt'].filter(Boolean) as string[]

  return (
    <Link to={pfaCarPath(car.slug)} className="p-car">
      <div className="p-car__cover">
        {cover ? <img src={getCarImageUrl(cover.imageUrl)} alt="" loading="lazy" /> : <LuCarFront aria-hidden />}
        {car.status !== 'Available' ? <span className="p-car__flag">{formatCarStatus(car.status)}</span> : discounted && <span className="p-car__flag p-car__flag--deal">Reducere</span>}
      </div>
      <div className="p-car__body">
        <div className="p-car__title">
          {car.brand} {car.model}
        </div>
        <div className="p-car__meta">
          {car.year} · {car.transmission} · {car.engine} · {car.location}
        </div>
        <div className="p-car__foot">
          <span>
            {discounted && <s className="p-subtle p-small">{formatLei(car.oldPrice!)}</s>} <span className="p-car__price p-num">{formatLei(car.pricePerWeek)} lei</span>
            <span className="p-small p-subtle"> / săpt.</span>
          </span>
          <span className="p-row" style={{ gap: 4 }}>
            {platforms.map((p) => (
              <Badge key={p}>{p === 'uber' ? 'Uber' : 'Bolt'}</Badge>
            ))}
          </span>
        </div>
        <div className="p-xs p-subtle">{formatCarOfferType(car.offerType)}</div>
      </div>
    </Link>
  )
}
