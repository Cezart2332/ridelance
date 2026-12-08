import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import mapboxgl from 'mapbox-gl'
import 'mapbox-gl/dist/mapbox-gl.css'

import { DEFAULT_CENTER, DEFAULT_ZOOM, MAPBOX_AVAILABLE, MAPBOX_STYLE, MAPBOX_TOKEN } from '../../../lib/mapbox'

import { spreadOffsets } from './spreadOverlapping'
import { MapUnavailable } from './MapUnavailable'
import { CarMapCard } from './CarMapCard'
import { applyBrandTint, attachMapDiagnostics, createMap, MAP_CANVAS_CLASS } from './mapRuntime'

/**
 * Harta flotei, cu un pin per mașină.
 *
 * Pinul e o pastilă cu prețul, nu un ac: pe o hartă cu douăzeci de mașini, prețul e informația
 * după care se alege, iar un ac te obligă să dai click pe fiecare ca s-o afli.
 *
 * Mapbox își gestionează singur DOM-ul; React nu are voie să-i randeze marker-ele, altfel se
 * ceartă pe aceleași noduri. De aceea marker-ele se creează imperativ, într-un efect, și se
 * distrug la fiecare schimbare de listă.
 */

export interface FleetMapPoint {
  id: string
  /** Pentru linkul din card către anunț. */
  slug: string
  latitude: number
  longitude: number
  title: string
  pricePerWeek: number
  oldPrice?: number
  /** Prima poză a anunțului, brută; cardul o trece prin `getCarImageUrl`. */
  imageUrl?: string
  /** Chipurile din card: oraș, motorizare, cutie. Scurte, nu o frază. */
  specs: string[]
  statusLabel: string
  available: boolean
}

interface FleetMapProps {
  points: FleetMapPoint[]
  /** Mașina evidențiată din listă. Harta zboară la ea și îi ridică pinul. */
  activeId?: string | null
  onSelect?: (id: string) => void
  /** „Caută în această zonă" — apelantul primește marginile curente ale hărții. */
  onBoundsSearch?: (bounds: { west: number; south: number; east: number; north: number }) => void
  height?: number | string
}

const formatPrice = (value: number) => `${Math.round(value).toLocaleString('ro-RO')} lei`

export function FleetMap({ points, activeId, onSelect, onBoundsSearch, height = '100%' }: FleetMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<mapboxgl.Map | null>(null)
  const markersRef = useRef<Map<string, mapboxgl.Marker>>(new Map())
  const movedRef = useRef(false)
  const searchButtonRef = useRef<HTMLButtonElement | null>(null)
  /** Motivul pentru care harta n-a pornit. Null cât timp e în regulă. */
  const [failure, setFailure] = useState<string | null>(null)
  /** Mașina al cărei card e deschis. Ținem id-ul, nu obiectul: dacă filtrele scot mașina din
      listă, `openPoint` devine null de la sine și cardul se închide fără efect care s-o observe. */
  const [openId, setOpenId] = useState<string | null>(null)
  /** Nodul în care React randează cardul, dat lui Mapbox drept conținut de popup. Creat o
      singură dată, prin inițializator leneș — nu în corpul randării. */
  const [popupHost] = useState(() => document.createElement('div'))
  const popupRef = useRef<mapboxgl.Popup | null>(null)

  const openPoint = points.find((p) => p.id === openId) ?? null

  // Callback-urile se citesc dintr-un ref: harta se creează o singură dată, iar dependența de
  // funcții recreate la fiecare randare ar fi distrus-o și reconstruit-o continuu.
  //
  // Scrierea se face după randare, nu în corpul ei: un ref citit sau scris în timpul randării
  // rupe randarea concurentă, unde React poate abandona un rezultat pe jumătate calculat.
  const handlers = useRef({ onSelect, onBoundsSearch })
  useEffect(() => {
    handlers.current = { onSelect, onBoundsSearch }
  })

  useEffect(() => {
    if (!MAPBOX_AVAILABLE || !containerRef.current || mapRef.current) return

    mapboxgl.accessToken = MAPBOX_TOKEN
    const map = createMap({
      container: containerRef.current,
      style: MAPBOX_STYLE,
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      attributionControl: false,
    }, setFailure)
    // Harta n-a putut fi creată (de regulă lipsește WebGL): motivul ajunge la `setFailure`.
    if (!map) return
    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'top-right')
    mapRef.current = map

    const detach = attachMapDiagnostics(map, containerRef.current, setFailure)

    // Recolorarea cere stilul deja încărcat; înainte de `style.load` nu există straturi.
    map.on('style.load', () => applyBrandTint(map))

    // Un singur popup, mutat de la un pin la altul. Câte unul per marker ar însemna să reconstruim
    // cardul la fiecare schimbare de filtru, pentru mașini pe care nu dă nimeni click.
    const popup = new mapboxgl.Popup({
      offset: 22,
      closeButton: true,
      maxWidth: 'none',
      className: 'fleet-popup',
    }).setDOMContent(popupHost)
    popup.on('close', () => setOpenId(null))
    popupRef.current = popup

    // Click pe hartă, lângă pinuri: închide cardul. Altfel rămâne agățat peste zona explorată.
    map.on('click', () => setOpenId(null))

    // Butonul de căutare în zonă apare abia după ce utilizatorul a mișcat harta: înainte de
    // asta, „caută aici" ar însemna exact ce se vede deja.
    const onMove = () => {
      movedRef.current = true
      if (searchButtonRef.current) searchButtonRef.current.style.display = 'inline-flex'
    }
    map.on('dragend', onMove)
    map.on('zoomend', onMove)

    return () => {
      detach()
      popup.remove()
      popupRef.current = null
      map.remove()
      mapRef.current = null
      markersRef.current.clear()
    }
  }, [popupHost])

  /**
   * Desface pinurile care s-ar suprapune, la zoomul curent.
   *
   * Se ține într-un ref, nu într-un efect propriu: o cheamă și bucla care creează markerele, și
   * ascultătorul de zoom. Gruparea se face în pixeli, deci se schimbă la fiecare apropiere —
   * mașinile din aceeași curte rămân desfăcute doar cât timp chiar se calcă pe picioare.
   */
  const applySpreadRef = useRef<() => void>(() => {})

  useEffect(() => {
    applySpreadRef.current = () => {
      const map = mapRef.current
      if (!map) return

      const offsets = spreadOffsets(points, (lngLat) => map.project(lngLat))

      for (const [id, offset] of offsets) {
        const marker = markersRef.current.get(id)
        if (!marker) continue

        marker.setOffset(offset)
        // Pinurile desfăcute se leagă vizual între ele: fără semnul ăsta, evantaiul arată ca patru
        // mașini în patru locuri apropiate, nu ca patru mașini în același loc.
        marker.getElement().dataset.spread = offset[0] === 0 && offset[1] === 0 ? 'false' : 'true'
      }
    }
  }, [points])

  // Zoomul schimbă distanțele pe ecran, deci și ce se suprapune.
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    const onZoom = () => applySpreadRef.current()
    map.on('zoomend', onZoom)
    return () => {
      map.off('zoomend', onZoom)
    }
  }, [])

  // Marker-ele se refac la fiecare schimbare a listei filtrate.
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    markersRef.current.forEach((marker) => marker.remove())
    markersRef.current.clear()

    points.forEach((point) => {
      const el = document.createElement('button')
      el.type = 'button'
      el.className = 'fleet-marker'
      el.setAttribute('aria-label', `${point.title}, ${formatPrice(point.pricePerWeek)} pe săptămână`)
      el.innerHTML =
        `<span class="fleet-marker__dot${point.available ? ' is-available' : ''}"></span>` +
        `<span>${formatPrice(point.pricePerWeek)}</span>`

      el.addEventListener('click', (event) => {
        // Fără asta, click-ul urcă la hartă, unde handlerul de închidere l-ar anula imediat.
        event.stopPropagation()
        handlers.current.onSelect?.(point.id)
        setOpenId(point.id)
      })

      const marker = new mapboxgl.Marker({ element: el })
        .setLngLat([point.longitude, point.latitude])
        .addTo(map)

      markersRef.current.set(point.id, marker)
    })

    // Deplasările se calculează după ce toate markerele există: gruparea le compară între ele.
    applySpreadRef.current()

    // Încadrarea se face doar cât timp utilizatorul n-a mișcat harta singur; altfel i-am muta
    // vederea de sub degete la fiecare schimbare de filtru.
    if (!movedRef.current && points.length > 0) {
      if (points.length === 1) {
        map.flyTo({ center: [points[0].longitude, points[0].latitude], zoom: 12.7 })
      } else {
        const bounds = new mapboxgl.LngLatBounds()
        points.forEach((p) => bounds.extend([p.longitude, p.latitude]))
        map.fitBounds(bounds, { padding: 64, duration: 600, maxZoom: 12 })
      }
    }
  }, [points])

  // Cardul urmează punctul deschis: îl mută la pinul lui, sau îl scoate de tot.
  useEffect(() => {
    const map = mapRef.current
    const popup = popupRef.current
    if (!map || !popup) return

    if (!openPoint) {
      popup.remove()
      return
    }

    popup.setLngLat([openPoint.longitude, openPoint.latitude]).addTo(map)
  }, [openPoint])

  // Mașina selectată din listă: pin ridicat și hartă adusă peste el.
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    markersRef.current.forEach((marker, id) => {
      marker.getElement().classList.toggle('is-active', id === activeId)
    })

    const point = points.find((p) => p.id === activeId)
    if (point) {
      map.flyTo({ center: [point.longitude, point.latitude], zoom: Math.max(map.getZoom(), 12), duration: 600 })
    }
  }, [activeId, points])

  if (!MAPBOX_AVAILABLE) {
    return <MapUnavailable />
  }

  if (failure) {
    return <MapUnavailable hint={failure} />
  }

  return (
    <div style={{ position: 'relative', height, minHeight: 260, borderRadius: 14, overflow: 'hidden' }}>
      {/* Marker-ele sunt noduri DOM create de Mapbox; stilul lor e în `pfa.css`, sub `.fleet-*`. */}
      <div ref={containerRef} className={MAP_CANVAS_CLASS} />

      {/* Cardul trăiește în arborele React, dar e randat în nodul pe care îl ține Mapbox. Un
          `createRoot` separat ar fi rupt contextul: cardul are nevoie de router pentru link. */}
      {openPoint && createPortal(<CarMapCard point={openPoint} />, popupHost)}

      {onBoundsSearch && (
        <button
          type="button"
          className="fleet-search"
          ref={searchButtonRef}
          onClick={() => {
            const map = mapRef.current
            if (!map) return
            const bounds = map.getBounds()
            if (!bounds) return
            handlers.current.onBoundsSearch?.({
              west: bounds.getWest(),
              south: bounds.getSouth(),
              east: bounds.getEast(),
              north: bounds.getNorth(),
            })
            if (searchButtonRef.current) searchButtonRef.current.style.display = 'none'
          }}
        >
          Caută în această zonă
        </button>
      )}
    </div>
  )
}

