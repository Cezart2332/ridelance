import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import { Button, Note } from '../components/dashboard/pfa-ui'

import RentFormModal from '../components/cars/RentFormModal'
import { SimilarVehicles } from '../components/cars/vdp/SimilarVehicles'
import { VehicleBreadcrumbs } from '../components/cars/vdp/VehicleBreadcrumbs'
import { VehicleDescription } from '../components/cars/vdp/VehicleDescription'
import { VehicleDetailSkeleton } from '../components/cars/vdp/VehicleDetailSkeleton'
import { VehicleFeatureList } from '../components/cars/vdp/VehicleFeatureList'
import { VehicleGallery } from '../components/cars/vdp/VehicleGallery'
import { VehicleHeader } from '../components/cars/vdp/VehicleHeader'
import { VehicleMobilePriceBar } from '../components/cars/vdp/VehicleMobilePriceBar'
import { VehiclePlatformBadges } from '../components/cars/vdp/VehiclePlatformBadges'
import { VehiclePriceCard } from '../components/cars/vdp/VehiclePriceCard'
import { VehicleSection } from '../components/cars/vdp/VehicleSection'
import { VehicleSectionNav, type NavSection } from '../components/cars/vdp/VehicleSectionNav'
import { VehicleSeo } from '../components/cars/vdp/VehicleSeo'
import { useVehicle } from '../hooks/useVehicle'
import { useVehicleViewTracking } from '../hooks/useVehicleViewTracking'
import { carsService } from '../services/cars.service'
import { isCarRentDisabled } from '../utils/carLabels'
import { hasActiveDiscount } from '../utils/carPricing'

// Lightbox-ul e cod pe care majoritatea vizitatorilor nu-l deschid niciodată.
const VehicleLightbox = lazy(() => import('../components/cars/vdp/VehicleLightbox'))

/**
 * Pagina de detaliu a unei mașini, după specul de design.
 *
 * Rol: generare de lead. Nu există checkout, nu există sumă totală, nu se cere niciun instrument de
 * plată. Tot ce face pagina e să arate mașina și să deschidă formularul de cerere.
 *
 * Secțiunile din spec pentru care nu avem date (ce include prețul, extras, recenzii, gazdă, reguli)
 * lipsesc cu totul, în loc să apară ca liste goale. Bara de secțiuni se construiește din ce chiar
 * s-a randat, deci nu poate trimite într-un gol.
 */
export default function VehicleDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const { car, state, retry } = useVehicle(slug)

  const [modalOpen, setModalOpen] = useState(false)
  const [lightbox, setLightbox] = useState<number | null>(null)
  const [barVisible, setBarVisible] = useState(false)
  const [galleryEl, setGalleryEl] = useState<HTMLDivElement | null>(null)
  const inlineCardRef = useRef<HTMLDivElement | null>(null)

  useVehicleViewTracking(car?.id, state === 'ready')

  // Bara de jos apare abia după ce prețul inline a ieșit din ecran.
  useEffect(() => {
    const target = inlineCardRef.current
    if (!target) return

    const observer = new IntersectionObserver(
      ([entry]) => setBarVisible(!entry.isIntersecting && entry.boundingClientRect.top < 0),
      { threshold: 0 },
    )

    observer.observe(target)
    return () => observer.disconnect()
  }, [car])

  const hasDescription = (car?.description.trim().length ?? 0) > 0
  const hasPlatforms = (car?.uberCategories.length ?? 0) + (car?.boltCategories.length ?? 0) > 0

  const sections: NavSection[] = useMemo(() => {
    if (!car) return []
    return [
      { id: 'prezentare', label: 'Prezentare' },
      ...(hasDescription ? [{ id: 'descriere', label: 'Descriere' }] : []),
      { id: 'dotari', label: 'Dotări' },
      ...(hasPlatforms ? [{ id: 'platforme', label: 'Platforme' }] : []),
      { id: 'similare', label: 'Similare' },
    ]
  }, [car, hasDescription, hasPlatforms])

  const openRequest = () => {
    if (car) carsService.trackClick(car.id).catch(() => {})
    setModalOpen(true)
  }

  if (state === 'loading') {
    return (
      <PageShell>
        <VehicleDetailSkeleton />
      </PageShell>
    )
  }

  if (state === 'not-found' || (state === 'ready' && !car)) {
    return <PageMessage title="Mașina nu mai există" body="Anunțul a fost șters sau nu mai este publicat." />
  }

  if (state === 'error' || !car) {
    return (
      <PageMessage
        title="Nu am putut încărca mașina"
        body="Conexiunea a căzut pe drum. Încearcă din nou."
        onRetry={retry}
      />
    )
  }

  const waitlist = isCarRentDisabled(car.status)
  const title = `${car.brand} ${car.model} ${car.year}`
  const ctaLabel = waitlist ? 'Anunță-mă' : 'Solicită mașina'

  return (
    // `overflow-x: clip` pe html/body/#root vine din CSS (`:has(.s-vdp-page)`): `hidden` ar fi
    // anulat `position: sticky` pentru bara de secțiuni și coloana dreaptă.
    <div className="s-vdp-page">
      <VehicleSeo car={car} />

      <VehicleSectionNav
        sections={sections}
        priceAnchor={galleryEl}
        pricePerWeek={car.pricePerWeek}
        oldPrice={car.oldPrice}
        discounted={hasActiveDiscount(car)}
        ctaLabel={ctaLabel}
        onCta={openRequest}
      />

      <PageShell>
        <div ref={setGalleryEl} className="s-vdp__gallery">
          <VehicleGallery images={car.images} title={title} onOpen={setLightbox} />
        </div>

        {waitlist && (
          <div className="s-vdp__waitlist">
            <Note tone="warn">Mașina nu e disponibilă acum. Lasă-ne datele și te anunțăm în clipa în care se eliberează.</Note>
          </div>
        )}

        <div className="s-vdp__grid s-vdp__grid--page">
          <div className="s-vdp__main">
            {/* Blocul de titlu nu trece prin `VehicleSection`: titlul lui e chiar H1-ul paginii. */}
            <div id="prezentare" className="s-vdp__section">
              <VehicleHeader car={car} />
              <hr className="s-vdp__rule" />
            </div>

            {/* Pe mobil prețul stă aici, în fluxul paginii; pe desktop, în coloana din dreapta. */}
            <div ref={inlineCardRef} className="s-vdp__inline-price">
              <VehiclePriceCard car={car} waitlist={waitlist} onRequest={openRequest} />
            </div>

            {hasDescription && (
              <VehicleSection id="descriere" title="Despre mașină">
                <VehicleDescription text={car.description} />
              </VehicleSection>
            )}

            <VehicleSection id="dotari" title="Dotări și detalii">
              <VehicleFeatureList car={car} />
            </VehicleSection>

            {hasPlatforms && (
              <VehicleSection id="platforme" title="Platforme acceptate">
                <VehiclePlatformBadges car={car} />
              </VehicleSection>
            )}

            {/* Caruselul își poartă singur antetul: titlul stă pe același rând cu săgețile. */}
            <SimilarVehicles car={car} />
          </div>

          <aside className="s-vdp__aside">
            <VehiclePriceCard car={car} waitlist={waitlist} onRequest={openRequest} />
          </aside>
        </div>
      </PageShell>

      <VehicleBreadcrumbs current={title} />

      <VehicleMobilePriceBar pricePerWeek={car.pricePerWeek} waitlist={waitlist} visible={barVisible && !modalOpen} onRequest={openRequest} />

      <RentFormModal open={modalOpen} onClose={() => setModalOpen(false)} car={car} intent={waitlist ? 'Waitlist' : 'Request'} />

      {lightbox !== null && (
        <Suspense fallback={null}>
          <VehicleLightbox images={car.images} title={title} startIndex={lightbox} open onClose={() => setLightbox(null)} />
        </Suspense>
      )}
    </div>
  )
}

/** Grila centrală: 1184px cu 24px de gardă, aceeași pentru tot ce nu e bandă full-bleed. */
function PageShell({ children }: { children: React.ReactNode }) {
  return <div className="s-vdp__shell s-vdp__page">{children}</div>
}

function PageMessage({ title, body, onRetry }: { title: string; body: string; onRetry?: () => void }) {
  return (
    <div className="s-vdp-msg">
      <h1>{title}</h1>
      <p>{body}</p>
      <div className="s-vdp-msg__actions">
        {onRetry && (
          <Button variant="primary" size="lg" onClick={onRetry}>
            Reîncearcă
          </Button>
        )}
        <Link to="/masini" className="p-btn p-btn--secondary p-btn--lg">
          Vezi toate mașinile
        </Link>
      </div>
    </div>
  )
}
