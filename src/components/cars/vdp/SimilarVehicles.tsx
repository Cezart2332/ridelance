import { useEffect, useRef, useState } from 'react'
import { LuChevronLeft, LuChevronRight } from 'react-icons/lu'
import { MdDirectionsCarFilled } from 'react-icons/md'
import { Link } from 'react-router-dom'

import { IconButton } from '../../dashboard/pfa-ui'
import { carsService, getCarImageUrl, type Car } from '../../../services/cars.service'
import { isCarRentDisabled } from '../../../utils/carLabels'
import { formatLei } from '../../../utils/vehiclePricing'

/**
 * Mașini similare: aceeași categorie de platformă, preț săptămânal în ±20%, doar cele încă
 * disponibile. Se încarcă după ce secțiunea intră în viewport.
 */

const PRICE_TOLERANCE = 0.2
const MAX_ITEMS = 8

function isSimilar(candidate: Car, current: Car): boolean {
  if (candidate.id === current.id) return false
  if (!candidate.active || isCarRentDisabled(candidate.status)) return false

  const low = current.pricePerWeek * (1 - PRICE_TOLERANCE)
  const high = current.pricePerWeek * (1 + PRICE_TOLERANCE)
  if (candidate.pricePerWeek < low || candidate.pricePerWeek > high) return false

  const currentCategories = [...current.uberCategories, ...current.boltCategories]
  if (currentCategories.length === 0) return true

  return [...candidate.uberCategories, ...candidate.boltCategories].some((category) => currentCategories.includes(category))
}

/**
 * `hrefFor`: unde duce o mașină similară. Implicit pagina publică; în dashboard rămâne în dashboard.
 */
export function SimilarVehicles({ car, hrefFor = (slug) => `/masini/${slug}` }: { car: Car; hrefFor?: (slug: string) => string }) {
  const [items, setItems] = useState<Car[]>([])
  const [ref, setRef] = useState<HTMLDivElement | null>(null)
  const [visible, setVisible] = useState(false)
  const trackRef = useRef<HTMLDivElement | null>(null)
  const [edge, setEdge] = useState<{ start: boolean; end: boolean }>({ start: true, end: false })

  useEffect(() => {
    if (!ref || visible) return

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setVisible(true)
        observer.disconnect()
      }
    })

    observer.observe(ref)
    return () => observer.disconnect()
  }, [ref, visible])

  useEffect(() => {
    if (!visible) return

    let cancelled = false
    carsService
      .getAll()
      .then((cars) => {
        if (cancelled) return
        setItems(cars.filter((candidate) => isSimilar(candidate, car)).slice(0, MAX_ITEMS))
      })
      .catch(() => {
        // Secțiune secundară: dacă nu se încarcă, pagina rămâne întreagă fără ea.
      })

    return () => {
      cancelled = true
    }
  }, [visible, car])

  // Săgețile se dezactivează la capete; poziția se citește din scroll.
  useEffect(() => {
    const track = trackRef.current
    if (!track || items.length === 0) return

    const update = () => {
      const maxScroll = track.scrollWidth - track.clientWidth
      setEdge({ start: track.scrollLeft <= 4, end: track.scrollLeft >= maxScroll - 4 })
    }

    update()
    track.addEventListener('scroll', update, { passive: true })
    return () => track.removeEventListener('scroll', update)
  }, [items])

  const scrollByPage = (direction: 1 | -1) => {
    const track = trackRef.current
    if (!track) return
    track.scrollBy({ left: direction * track.clientWidth, behavior: 'smooth' })
  }

  return (
    <div ref={setRef} id="similare" className="s-vdp__section">
      {items.length > 0 && (
        <>
          <div className="s-vdp-similar__head">
            <h2 className="s-vdp__h2">Mașini similare</h2>
            <div className="s-vdp-similar__arrows">
              <IconButton icon={LuChevronLeft} label="Înapoi" outline disabled={edge.start} onClick={() => scrollByPage(-1)} />
              <IconButton icon={LuChevronRight} label="Înainte" outline disabled={edge.end} onClick={() => scrollByPage(1)} />
            </div>
          </div>

          <div ref={trackRef} className="s-vdp-similar__track">
            {items.map((item) => (
              <SimilarCard key={item.id} car={item} to={hrefFor(item.slug)} />
            ))}
          </div>
        </>
      )}
    </div>
  )
}

/** Aceeași formă ca anunțurile din listă: o mașină arată la fel oriunde apare. */
function SimilarCard({ car, to }: { car: Car; to: string }) {
  const cover = car.images[0]

  return (
    <Link to={to} className="s-vdp-similar__card">
      <div className="s-vdp-similar__media">
        {cover ? (
          <img src={getCarImageUrl(cover.imageUrl)} alt={`${car.brand} ${car.model} ${car.year}`} loading="lazy" />
        ) : (
          <MdDirectionsCarFilled aria-hidden />
        )}
      </div>
      <div className="s-vdp-similar__body">
        <strong>
          {car.brand} {car.model}
        </strong>
        <span>
          {car.year} · {car.engine} · {formatLei(car.pricePerWeek)} lei/săpt.
        </span>
      </div>
    </Link>
  )
}
