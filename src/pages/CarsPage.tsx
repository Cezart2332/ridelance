import { useState, useMemo, useEffect, useCallback } from 'react';
import { staticPageSeo, usePageSeo } from '../seo/pageSeo'
import {
  LuArrowDownUp,
  LuCar,
  LuCircleCheck,
  LuHeart,
  LuListFilter,
  LuWallet,
  LuX,
  LuZap,
} from 'react-icons/lu';
import { Button, Empty, Search, Segmented, Select, cx } from '../components/dashboard/pfa-ui';
import { useFavoriteCarIds } from '../services/carFavorites';

import { FleetMap } from '../components/cars/map/LazyMaps';
import type { FleetMapPoint } from '../components/cars/map/FleetMap';
import { formatCarStatus } from '../utils/carLabels';
import { hasActiveDiscount } from '../utils/carPricing';

/** Cum se împarte ecranul între listă și hartă. */
type FleetView = 'list' | 'split' | 'map';

const VIEW_OPTIONS: { id: FleetView; label: string }[] = [
  { id: 'list', label: 'Listă' },
  { id: 'split', label: 'Split' },
  { id: 'map', label: 'Hartă' },
];

/** Marginile hărții la momentul apăsării pe „Caută în această zonă". */
interface MapBounds {
  west: number;
  south: number;
  east: number;
  north: number;
}
import { carsService, type Car } from '../services/cars.service';
import CarListCard from '../components/cars/CarListCard';
import { matchesOfferTypeFilter, matchesStatusFilter } from '../utils/carLabels';
import { DEFAULT_SORT, SORT_OPTIONS, sortKeyFor, type SortOption } from '../utils/carSorting';

export function CarsPage() {
  usePageSeo(
    staticPageSeo(
      'Alege o mașină pregătită pentru Ridesharing',
      '/masini',
      'Pentru Uber sau Bolt, cu închiriere săptămânală sau la rămânere și aplicare 100% online.',
    ),
  )
  const [cars, setCars] = useState<Car[]>([]);
  const [showFilters, setShowFilters] = useState(false);
  
  // Filter States
  const [search, setSearch] = useState('');
  const [city, setCity] = useState('Toate');
  const [offerType, setOfferType] = useState('Toate');
  const [engine, setEngine] = useState('Toate');
  const [transmission, setTransmission] = useState('Toate');
  const [status, setStatus] = useState('Toate');
  const [platform, setPlatform] = useState('Toate');
  const [sort, setSort] = useState<SortOption>(DEFAULT_SORT);
  /** Doar mașinile salvate la favorite. Merge și fără cont — favoritele din browser. */
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const favoriteIds = useFavoriteCarIds();

  /**
   * Cum se împarte ecranul între listă și hartă. „Split" e implicit pe desktop: harta răspunde
   * la „unde e mașina", lista la „ce e mașina", iar ambele întrebări se pun în același timp.
   */
  const [view, setView] = useState<FleetView>('split');
  const [activeCarId, setActiveCarId] = useState<string | null>(null);
  /** Marginile alese prin „Caută în această zonă". `null` = fără restricție geografică. */
  const [mapBounds, setMapBounds] = useState<MapBounds | null>(null);

  // Refetch la schimbarea sortării: ordinea vine de la server, care e singurul care știe scorul.
  // Se încarcă cât timp lista afișată nu e încă cea pentru sortarea aleasă.
  const [loadedSort, setLoadedSort] = useState<SortOption | null>(null);
  const loading = loadedSort !== sort;
  const fetchCars = useCallback(
    () =>
      carsService
        .getAll(sortKeyFor(sort))
        .then(setCars)
        .catch((error) => console.error('Error fetching cars:', error))
        .finally(() => setLoadedSort(sort)),
    [sort],
  );

  useEffect(() => {
    fetchCars();
  }, [fetchCars]);

  const filteredCars = useMemo(() => {
    let result = [...cars];

    if (onlyFavorites) {
      const saved = new Set(favoriteIds);
      result = result.filter(c => saved.has(c.id));
    }

    if (search) {
      const q = search.toLowerCase();
      result = result.filter(c => c.brand.toLowerCase().includes(q) || c.model.toLowerCase().includes(q));
    }

    if (city !== 'Toate') result = result.filter(c => c.location.includes(city));
    if (offerType !== 'Toate') result = result.filter(c => matchesOfferTypeFilter(c.offerType, offerType));
    if (engine !== 'Toate') result = result.filter(c => c.engine === engine);
    if (transmission !== 'Toate') result = result.filter(c => c.transmission === transmission);
    if (status !== 'Toate') {
      result = result.filter(c => matchesStatusFilter(c.status, status));
    }
    if (platform !== 'Toate') {
      result = result.filter(c => 
        [...c.uberCategories, ...c.boltCategories].some(cat => cat.toLowerCase().includes(platform.toLowerCase()))
      );
    }

    // „Caută în această zonă": mașinile fără coordonate ies din listă cât timp filtrul e activ,
    // fiindcă despre ele nu putem spune dacă sunt înăuntru sau afară.
    if (mapBounds) {
      result = result.filter((c) => {
        const lat = c.details?.latitude;
        const lng = c.details?.longitude;
        if (lat == null || lng == null) return false;
        return lng >= mapBounds.west && lng <= mapBounds.east && lat >= mapBounds.south && lat <= mapBounds.north;
      });
    }

    // Filtrarea păstrează ordinea primită de la server; nu se re-sortează local.
    return result;
  }, [cars, search, city, offerType, engine, transmission, status, platform, mapBounds, onlyFavorites, favoriteIds]);

  // Favoritele care chiar sunt în listă: o mașină salvată, retrasă între timp, nu se numără.
  const favoriteCount = useMemo(() => {
    const saved = new Set(favoriteIds);
    return cars.filter(c => saved.has(c.id)).length;
  }, [cars, favoriteIds]);

  /**
   * Punctele hărții. Mașinile fără coordonate nu apar — anunțurile de dinaintea fluxului cu pin
   * n-au locație, iar plasarea lor în centrul orașului ar fi fost o informație inventată.
   */
  const mapPoints = useMemo<FleetMapPoint[]>(
    () =>
      filteredCars
        .filter((c) => c.details?.latitude != null && c.details?.longitude != null)
        .map((c) => ({
          id: c.id,
          slug: c.slug,
          latitude: c.details!.latitude!,
          longitude: c.details!.longitude!,
          title: `${c.brand} ${c.model}, ${c.year}`,
          pricePerWeek: c.pricePerWeek,
          oldPrice: hasActiveDiscount(c) ? c.oldPrice : undefined,
          imageUrl: c.images[0]?.imageUrl,
          // Trei cel mult: cardul are 268px, iar al patrulea chip ar trece pe rândul următor
          // și ar împinge prețul în afara primei priviri.
          specs: [c.location, c.engine, c.transmission].filter(Boolean).slice(0, 3),
          statusLabel: formatCarStatus(c.status),
          available: c.status === 'Available',
        })),
    [filteredCars],
  );

  const activeFiltersCount = [city, offerType, engine, transmission, status, platform].filter(f => f !== 'Toate').length;

  // Ce primești, pe scurt. Erau trei carduri mari sub hero, care împingeau mașinile sub ecran:
  // cine intră pe pagină vine să vadă mașini, nu să citească despre ele.
  const benefits = [
    { label: 'Mașini verificate', icon: LuCircleCheck, color: '#10b981' },
    { label: 'Preț săptămânal clar', icon: LuWallet, color: '#6366f1' },
    { label: 'Aplicare rapidă, online', icon: LuZap, color: '#f59e0b' },
  ];

  const filters = [
    { label: 'Oraș', value: city, setter: setCity, options: ['Toate', 'București', 'Cluj-Napoca', 'Brașov', 'Timișoara', 'Iași', 'Constanța'] },
    { label: 'Tip ofertă', value: offerType, setter: setOfferType, options: ['Toate', 'Închiriere săptămânală', 'La rămânere'] },
    { label: 'Motorizare', value: engine, setter: setEngine, options: ['Toate', 'Electric', 'Hybrid', 'GPL', 'Benzină', 'Diesel'] },
    { label: 'Cutie', value: transmission, setter: setTransmission, options: ['Toate', 'Automată', 'Manuală'] },
    { label: 'Status', value: status, setter: setStatus, options: ['Toate', 'Disponibilă', 'În curând'] },
    { label: 'Platformă', value: platform, setter: setPlatform, options: ['Toate', 'Uber', 'Bolt'] },
  ];

  const resetFilters = () => {
    setCity('Toate'); setOfferType('Toate'); setEngine('Toate');
    setTransmission('Toate'); setStatus('Toate'); setPlatform('Toate');
    // Ștergerea filtrelor readuce și sortarea implicită (spec §5.1).
    setSort(DEFAULT_SORT);
  };

  return (
    <div className="s-fleet">
      {/* Hero: titlu scurt și beneficiile pe un rând, ca grila să înceapă din primul ecran */}
      <header className="s-fleet__hero">
        <div className="s-container">
          <h1 className="s-fleet__title">
            Alege o mașină pregătită pentru <span>Ridesharing</span>
          </h1>
          <p className="s-fleet__lede">
            Pentru Uber sau Bolt, cu închiriere săptămânală sau la rămânere și aplicare 100% online.
          </p>
          <ul className="s-fleet__perks">
            {benefits.map(({ label, icon: Icon, color }) => (
              <li key={label}>
                <Icon aria-hidden style={{ color }} />
                {label}
              </li>
            ))}
          </ul>
        </div>
      </header>

      {/* Căutare, filtre și sortare */}
      <div className="s-container s-fleet__controls">
        {/* Pe telefon: căutarea pe tot rândul, iar Filtre, Favorite și sortarea pe rândul de sub
            ea — nu patru rânduri stivuite, care împingeau prima mașină sub ecran. */}
        <div className="s-fleet__bar">
          <Search
            value={search}
            onChange={setSearch}
            placeholder="Caută model sau brand (ex: Logan, Tesla...)"
          />
          <Button
            variant={showFilters ? 'ink' : 'secondary'}
            icon={LuListFilter}
            onClick={() => setShowFilters(!showFilters)}
            aria-expanded={showFilters}
            className="s-fleet__toggle"
          >
            Filtre {activeFiltersCount > 0 && `(${activeFiltersCount})`}
          </Button>
          <Button
            icon={LuHeart}
            onClick={() => setOnlyFavorites(!onlyFavorites)}
            aria-pressed={onlyFavorites}
            className={cx('s-fleet__toggle', 's-fleet__fav', onlyFavorites && 'is-on')}
          >
            Favorite {favoriteCount > 0 && `(${favoriteCount})`}
          </Button>
          <div className="s-fleet__sort">
            <LuArrowDownUp aria-hidden />
            <Select
              value={sort}
              onValueChange={(value) => setSort(value as SortOption)}
              options={SORT_OPTIONS.map((opt) => ({ value: opt, label: opt }))}
              aria-label="Sortare"
            />
          </div>
        </div>

        {showFilters && (
          <div className="s-fleet__filters">
            <div className="s-fleet__filter-grid">
              {filters.map((f) => (
                <label key={f.label} className="s-fleet__filter">
                  <span>{f.label}</span>
                  <Select
                    value={f.value}
                    onValueChange={f.setter}
                    options={f.options.map((opt) => ({ value: opt, label: opt }))}
                    aria-label={f.label}
                  />
                </label>
              ))}
            </div>

            {activeFiltersCount > 0 && (
              <div className="s-fleet__reset">
                <Button variant="ghost" size="sm" icon={LuX} onClick={resetFilters}>
                  Resetează toate filtrele
                </Button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Lista și harta */}
      <div className="s-container s-fleet__results" id="cars-grid">
        <div className="s-fleet__head">
          <div className="s-fleet__count">
            <h2>
              {onlyFavorites ? 'Mașinile tale favorite' : activeFiltersCount > 0 || search ? 'Rezultate căutare' : 'Mașini disponibile'}
            </h2>
            <span>
              {filteredCars.length} {filteredCars.length === 1 ? 'mașină' : 'mașini'}
            </span>
          </div>

          <div className="s-fleet__tools">
            {mapBounds && (
              <Button variant="ghost" size="sm" icon={LuX} onClick={() => setMapBounds(null)}>
                Toată zona
              </Button>
            )}
            <div className="s-fleet__views">
              <Segmented
                label="Mod de afișare"
                value={view}
                onChange={setView}
                options={VIEW_OPTIONS.map((option) => ({ value: option.id, label: option.label }))}
              />
            </div>
          </div>
        </div>

        {loading && <div className="s-fleet__progress" role="progressbar" aria-label="Se încarcă mașinile" />}

        {filteredCars.length > 0 ? (
          <div className={cx('s-fleet__layout', `s-fleet__layout--${view}`)}>
            {view !== 'map' && (
              <div className="s-fleet__grid">
                {filteredCars.map((car) => (
                  <div
                    key={car.id}
                    // Trecerea peste card ridică pinul corespunzător: legătura dintre listă și
                    // hartă e ce face vederea împărțită utilă, nu simpla lor alăturare.
                    onMouseEnter={() => setActiveCarId(car.id)}
                    onMouseLeave={() => setActiveCarId(null)}
                  >
                    <CarListCard car={car} />
                  </div>
                ))}
              </div>
            )}

            {view !== 'list' && (
              <div className="s-fleet__map">
                <FleetMap
                  points={mapPoints}
                  activeId={activeCarId}
                  onSelect={setActiveCarId}
                  onBoundsSearch={setMapBounds}
                />
              </div>
            )}
          </div>
        ) : !loading && (
          <div className="s-fleet__empty">
            <Empty icon={LuCar} title={onlyFavorites && favoriteCount === 0 ? 'Nicio mașină la favorite' : 'Nu am găsit nimic care să corespundă'}>
              {onlyFavorites && favoriteCount === 0
                ? 'Apasă pe inima de pe o mașină ca s-o salvezi aici.'
                : 'Încearcă să resetezi filtrele sau să folosești termeni de căutare mai generali.'}
            </Empty>
          </div>
        )}
      </div>
    </div>
  );
}
