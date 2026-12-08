import { useCallback, useEffect, useRef, useState } from 'react'
import { LuArrowRight, LuChevronLeft, LuChevronRight } from 'react-icons/lu'

import { Button, IconButton, Skeleton } from '../dashboard/pfa-ui'
import { carsService, type Car } from '../../services/cars.service'
import CarListCard from '../cars/CarListCard'

/** Mașinile disponibile, într-o bandă derulabilă cu săgeți. */
export function CarCarousel() {
  const [cars, setCars] = useState<Car[]>([])
  const [loading, setLoading] = useState(true)
  const trackRef = useRef<HTMLDivElement>(null)
  /** Unde se poate derula: săgeata spre capătul atins se stinge. */
  const [edges, setEdges] = useState({ atStart: true, atEnd: true })

  const measure = useCallback(() => {
    const track = trackRef.current
    if (!track) return
    setEdges({
      atStart: track.scrollLeft <= 4,
      atEnd: track.scrollLeft + track.clientWidth >= track.scrollWidth - 4,
    })
  }, [])

  // Se remăsoară când sosesc mașinile și la redimensionare: câte încap depinde de lățime.
  useEffect(() => {
    const track = trackRef.current
    if (!track) return
    const observer = new ResizeObserver(measure)
    observer.observe(track)
    return () => observer.disconnect()
  }, [measure, loading])

  /** Un ecran de carduri la un click; snap-ul din CSS aliniază apoi primul card vizibil. */
  const scrollByPage = (direction: 1 | -1) => {
    const track = trackRef.current
    if (!track) return
    track.scrollBy({ left: direction * track.clientWidth * 0.9, behavior: 'smooth' })
  }

  useEffect(() => {
    carsService
      .getAll()
      .then((data) => setCars(data.filter((c) => c.active).slice(0, 10)))
      .catch((err) => console.error('Error fetching cars:', err))
      .finally(() => setLoading(false))
  }, [])

  return (
    <section id="masini" className="s-section s-section--tint">
      <div className="s-container">
        <div className="s-head s-head--split">
          <div className="p-stack" style={{ gap: 14 }}>
            <span className="s-eyebrow">Flota noastră</span>
            <h2 className="s-h2">Mașini Disponibile</h2>
            <p className="s-lede">Alege dintr-o gamă variată de mașini verificate, pregătite special pentru Uber și Bolt.</p>
          </div>
          <div className="s-actions">
            {!loading && cars.length > 0 && (
              <>
                <IconButton icon={LuChevronLeft} outline label="Mașinile anterioare" onClick={() => scrollByPage(-1)} disabled={edges.atStart} />
                <IconButton icon={LuChevronRight} outline label="Mașinile următoare" onClick={() => scrollByPage(1)} disabled={edges.atEnd} />
              </>
            )}
          </div>
        </div>

        <div ref={trackRef} onScroll={measure} className="s-rail">
          {loading ? (
            [1, 2, 3, 4].map((i) => (
              <div key={i} className="s-rail__item">
                <div className="p-car" style={{ height: '100%' }}>
                  <Skeleton h="auto" r={0} style={{ aspectRatio: '4 / 3', display: 'block' }} />
                  <div className="p-stack p-stack--sm" style={{ padding: 14 }}>
                    <Skeleton h={20} w="65%" />
                    <Skeleton h={14} w="45%" />
                    <Skeleton h={38} />
                  </div>
                </div>
              </div>
            ))
          ) : cars.length === 0 ? (
            <p className="s-text" style={{ padding: '24px 0' }}>
              Momentan nu există mașini disponibile.
            </p>
          ) : (
            cars.map((car) => (
              <div key={car.id} className="s-rail__item">
                <CarListCard car={car} />
              </div>
            ))
          )}
        </div>

        <div className="s-actions" style={{ marginTop: 28 }}>
          <Button variant="ink" size="xl" iconRight={LuArrowRight} to="/masini">
            Vezi toată flota disponibilă
          </Button>
        </div>
      </div>
    </section>
  )
}
