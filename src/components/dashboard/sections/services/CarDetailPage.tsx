import { Suspense, lazy, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { LuArrowLeft, LuCarFront, LuShare2 } from 'react-icons/lu'

import RentFormModal from '../../../cars/RentFormModal'
import { PFA_PATHS } from '../../../../config/pfaNavigation'
import { useVehicle } from '../../../../hooks/useVehicle'
import { useVehicleViewTracking } from '../../../../hooks/useVehicleViewTracking'
import { PUBLIC_SITE_URL } from '../../../../native/platform'
import { carsService, getCarImageUrl } from '../../../../services/cars.service'
import { formatCarOfferType, isCarRentDisabled } from '../../../../utils/carLabels'
import { hasActiveDiscount } from '../../../../utils/carPricing'
import { approxDailyPrice, formatLei } from '../../../../utils/vehiclePricing'
import { Badge, Button, Card, Empty, IconButton, Note, Page, Skeleton, useToast } from '../../pfa-ui'

const VehicleLightbox = lazy(() => import('../../../cars/vdp/VehicleLightbox'))

/** Pagina unei mașini, în dashboard: galerie, detalii și cererea, fără ce ține de site. */
export function CarDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const { car, state, retry } = useVehicle(slug)
  const [modal, setModal] = useState(false)
  const [shown, setShown] = useState(0)
  const [lightbox, setLightbox] = useState<number | null>(null)
  const toast = useToast()

  useVehicleViewTracking(car?.id, state === 'ready')

  const back = (
    <Link to={PFA_PATHS.svcCars} className="p-back">
      <LuArrowLeft aria-hidden /> Mașini
    </Link>
  )

  if (state === 'loading') {
    return (
      <Page>
        {back}
        <Skeleton h={360} r={14} />
        <Skeleton h={120} r={14} />
      </Page>
    )
  }
  if (state !== 'ready' || !car) {
    const gone = state === 'not-found' || state === 'ready'
    return (
      <Page>
        {back}
        <Empty
          icon={LuCarFront}
          title={gone ? 'Mașina nu mai există' : 'Nu am putut încărca mașina'}
          action={gone ? <Button to={PFA_PATHS.svcCars}>Vezi toate mașinile</Button> : <Button onClick={retry}>Reîncearcă</Button>}
        />
      </Page>
    )
  }

  const waitlist = isCarRentDisabled(car.status)
  const discounted = hasActiveDiscount(car)
  const title = `${car.brand} ${car.model}`
  const images = car.images
  const d = car.details
  const platforms = [...car.uberCategories.map((c) => `Uber ${c}`), ...car.boltCategories.map((c) => `Bolt ${c}`)]
  const rows: Array<[string, string | number | null | undefined]> = [
    ['An', car.year],
    ['Motorizare', car.engine],
    ['Cutie', car.transmission],
    ['Oraș', d?.zone ? `${car.location}, ${d.zone}` : car.location],
    ['Ofertă', formatCarOfferType(car.offerType)],
    ['Kilometraj', d?.mileage != null ? `${formatLei(d.mileage)} km` : null],
    ['Locuri', d?.seats],
    ['Culoare', d?.color],
    ['Perioadă minimă', d?.minimumPeriod],
  ]

  const request = () => {
    carsService.trackClick(car.id).catch(() => {})
    setModal(true)
  }
  const share = async () => {
    const url = `${PUBLIC_SITE_URL}/masini/${car.slug}`
    try {
      if (navigator.share) await navigator.share({ title, url })
      else {
        await navigator.clipboard.writeText(url)
        toast('Link copiat', 'success')
      }
    } catch {
      // Anulat de utilizator.
    }
  }

  return (
    <Page>
      {back}
      <div className="p-vdp">
        <div className="p-vdp__media">
          <button type="button" className="p-vdp__hero" onClick={() => images.length && setLightbox(shown)} aria-label="Mărește poza">
            {images[shown] ? <img src={getCarImageUrl(images[shown].imageUrl)} alt={title} /> : <LuCarFront aria-hidden />}
          </button>
          {images.length > 1 && (
            <div className="p-vdp__thumbs">
              {images.slice(0, 8).map((img, i) => (
                <button key={img.id} type="button" data-on={i === shown || undefined} onClick={() => setShown(i)} aria-label={`Poza ${i + 1}`}>
                  <img src={getCarImageUrl(img.imageUrl)} alt="" loading="lazy" />
                </button>
              ))}
            </div>
          )}
        </div>

        <aside className="p-vdp__side">
          <div className="p-row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div style={{ minWidth: 0 }}>
              <h1 className="p-vdp__title">{title}</h1>
              <div className="p-small p-muted">
                {car.year} · {car.location}
              </div>
            </div>
            <IconButton icon={LuShare2} label="Distribuie" outline onClick={() => void share()} />
          </div>
          <div className="p-vdp__price">
            {discounted && <s className="p-subtle">{formatLei(car.oldPrice!)} lei</s>}
            <span className="p-num">{formatLei(car.pricePerWeek)} lei</span>
            <span className="p-small p-muted">/ săptămână · ≈ {formatLei(approxDailyPrice(car.pricePerWeek))} lei / zi</span>
          </div>
          {car.garantie != null && car.garantie > 0 && (
            <div className="p-lines">
              <div>
                <span>Garanție restituibilă</span>
                <span className="p-num">{formatLei(car.garantie)} lei</span>
              </div>
            </div>
          )}
          {waitlist && <Note tone="warn">Mașina nu e disponibilă acum. Te anunțăm când se eliberează.</Note>}
          <Button variant="primary" size="lg" block onClick={request}>
            {waitlist ? 'Anunță-mă când e liberă' : 'Solicită mașina'}
          </Button>
        </aside>
      </div>

      <div className="p-grid p-grid--main">
        <Card title="Detalii">
          <dl className="p-kv">
            {rows
              .filter(([, v]) => v != null && v !== '')
              .map(([k, v]) => (
                <div key={k} style={{ display: 'contents' }}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
          </dl>
          {(car.badges.length > 0 || platforms.length > 0) && (
            <div className="p-row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 16 }}>
              {platforms.map((p) => (
                <Badge key={p} tone="accent">
                  {p}
                </Badge>
              ))}
              {car.badges.map((b) => (
                <Badge key={b}>{b}</Badge>
              ))}
            </div>
          )}
        </Card>
        {car.description.trim() && (
          <Card title="Despre mașină">
            <p className="p-prose">{car.description}</p>
            {d?.conditions && <p className="p-prose p-muted">{d.conditions}</p>}
          </Card>
        )}
      </div>

      <RentFormModal open={modal} onClose={() => setModal(false)} car={car} intent={waitlist ? 'Waitlist' : 'Request'} />
      {lightbox !== null && (
        <Suspense fallback={null}>
          <VehicleLightbox images={images} title={title} startIndex={lightbox} open onClose={() => setLightbox(null)} />
        </Suspense>
      )}
    </Page>
  )
}
