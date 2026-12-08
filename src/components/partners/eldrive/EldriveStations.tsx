import { Suspense, lazy, useMemo, useState } from 'react'
import { LuZap } from 'react-icons/lu'

import { Search, Skeleton, cx } from '../../dashboard/pfa-ui'

import { ELDRIVE_MAP_SECTION, ELDRIVE_STATIONS, type EldriveStationTariff } from '../../../data/eldrive'
import { reloadOnceOnChunkError } from '../../../utils/lazyWithRetry'
import { IS_PRERENDER } from '../../../seo/prerenderMode'
import { MapConsent } from '../../cookies/MapConsent'
import { DAY_PRICE, NIGHT_PRICE, NONSTOP_PRICE } from './stationRates'

/**
 * Stațiile Eldrive incluse în ofertă: filtre, căutare, lista și harta.
 *
 * Refacerea hărții primite de la partener, cu componentele și culorile noastre. Stă sub oferta
 * Eldrive și în pagina publică de Parteneri, și în Beneficii; culorile vin din tema locului.
 *
 * Harta (mapbox-gl, 1,8 MB) se încarcă separat: lista și filtrele apar imediat.
 */

const EldriveStationsMap = lazy(() =>
  import('./EldriveStationsMap').then((m) => ({ default: m.EldriveStationsMap })).catch(reloadOnceOnChunkError),
)

type Filter = 'all' | EldriveStationTariff

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'Toate stațiile' },
  { key: 'daynight', label: 'Zi / noapte' },
  { key: 'nonstop', label: `${NONSTOP_PRICE} lei non-stop` },
]

/** Căutare fără diacritice: „bragadiru" găsește și „Popești" scris „popesti". */
function normalize(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

export function EldriveStations() {
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [activeId, setActiveId] = useState<string | null>(null)

  const visible = useMemo(() => {
    const needle = normalize(query.trim())
    return ELDRIVE_STATIONS.filter(
      (station) =>
        (filter === 'all' || station.tariff === filter) &&
        (!needle || normalize(`${station.name} ${station.address}`).includes(needle)),
    )
  }, [filter, query])

  if (ELDRIVE_STATIONS.length === 0) return null

  const changeFilter = (next: Filter) => {
    setFilter(next)
    setActiveId(null)
  }

  return (
    <section aria-labelledby="eldrive-stations-title" className="p-stations">
      <div className="p-stations__intro">
        <span className="p-kicker">{ELDRIVE_MAP_SECTION.kicker}</span>
        <h3 id="eldrive-stations-title">{ELDRIVE_MAP_SECTION.title}</h3>
        <p>{ELDRIVE_MAP_SECTION.text}</p>
      </div>

      {/* Filtre + căutare */}
      <div className="p-stations__bar">
        <div className="p-row p-row--wrap">
          {FILTERS.map((item) => (
            <button
              key={item.key}
              type="button"
              aria-pressed={filter === item.key}
              className={cx('p-chip-btn', filter === item.key && 'is-on')}
              onClick={() => changeFilter(item.key)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="p-row" style={{ gap: 12 }}>
          <Search
            value={query}
            onChange={(next) => {
              setQuery(next)
              setActiveId(null)
            }}
            placeholder="Caută stație sau adresă"
          />
          <span className="p-small p-muted" style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>
            {visible.length} {visible.length === 1 ? 'stație' : 'stații'}
          </span>
        </div>
      </div>

      {/* Lista + harta */}
      <div className="p-stations__frame">
        <ul aria-label="Stații Eldrive" className="p-stations__list">
          {visible.length === 0 && <li className="p-stations__none">Nicio stație nu corespunde căutării.</li>}
          {visible.map((station) => {
            const active = station.id === activeId
            const nonstop = station.tariff === 'nonstop'
            return (
              <li key={station.id}>
                <button
                  type="button"
                  onClick={() => setActiveId(active ? null : station.id)}
                  aria-current={active}
                  className={cx('p-stations__item', active && 'is-active', nonstop && 'is-nonstop')}
                >
                  <span className="p-stations__bolt">
                    <LuZap aria-hidden />
                  </span>
                  <span className="p-stations__text">
                    <strong>{station.name}</strong>
                    <span>{station.address}</span>
                  </span>
                  <span className="p-stations__price">
                    <strong>{nonstop ? NONSTOP_PRICE : `${NIGHT_PRICE} / ${DAY_PRICE}`}</strong>
                    <span>{nonstop ? 'lei/kWh · 24/7' : 'lei/kWh'}</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>

        <div className="p-stations__map">
          {/* În pagina salvată la build rămâne doar locul hărții (vezi `IS_PRERENDER`). */}
          {!IS_PRERENDER && (
            <MapConsent style={{ position: 'absolute', inset: 0, borderRadius: 0, border: 0 }}>
              <Suspense fallback={<Skeleton h="100%" r={0} style={{ position: 'absolute', inset: 0 }} />}>
                <EldriveStationsMap stations={visible} activeId={activeId} onSelect={setActiveId} />
              </Suspense>
            </MapConsent>
          )}
        </div>
      </div>
    </section>
  )
}
