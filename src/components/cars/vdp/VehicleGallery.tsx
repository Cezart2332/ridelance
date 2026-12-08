import { useEffect, useRef, useState } from 'react'
import { LuCamera, LuCheck, LuShare } from 'react-icons/lu'
import { MdDirectionsCarFilled } from 'react-icons/md'

import { cx } from '../../dashboard/pfa-ui'
import { getCarImageUrl, type CarImage } from '../../../services/cars.service'
import { altFor } from './galleryAlt'

/**
 * Galeria din capul paginii. Pe desktop, o grilă asimetrică: fotografia principală ocupă două
 * treimi, celelalte două stau stivuite în dreapta. Pe mobil devine carusel `scroll-snap` cu puncte.
 * Containerul are raport fix, ca nimic de sub galerie să nu sară la încărcare.
 */

interface VehicleGalleryProps {
  images: CarImage[]
  /** „Dacia Logan 2022” — intră în `alt`-ul fiecărei imagini. */
  title: string
  onOpen: (index: number) => void
  /** Linkul trimis din butonul de distribuire. Implicit adresa paginii. */
  shareUrl?: string
}

export function VehicleGallery({ images, title, onOpen, shareUrl }: VehicleGalleryProps) {
  if (images.length === 0) {
    return <EmptyGallery />
  }

  return (
    <>
      <div className="s-gallery-desktop">
        <DesktopGallery images={images} title={title} onOpen={onOpen} shareUrl={shareUrl} />
      </div>
      <div className="s-gallery-mobile">
        <MobileGallery images={images} title={title} onOpen={onOpen} shareUrl={shareUrl} />
      </div>
    </>
  )
}

function GalleryImage({ image, alt, priority, onClick }: { image: CarImage; alt: string; priority: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={`Deschide ${alt}`} className="s-gallery__image">
      <img
        src={getCarImageUrl(image.imageUrl)}
        alt={alt}
        // Prima imagine e LCP-ul paginii; restul pot aștepta scroll-ul.
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        decoding={priority ? 'sync' : 'async'}
      />
    </button>
  )
}

function DesktopGallery({ images, title, onOpen, shareUrl }: VehicleGalleryProps) {
  const total = images.length
  // Grila asimetrică are sens de la trei poze în sus.
  const asymmetric = total >= 3
  const shown = asymmetric ? images.slice(0, 3) : images.slice(0, 2)

  return (
    <div className="s-gallery">
      <div className={cx('s-gallery__grid', total === 1 && 's-gallery__grid--one', asymmetric && 's-gallery__grid--three')}>
        {shown.map((image, index) => (
          <div key={image.id} className={cx('s-gallery__cell', asymmetric && index === 0 && 's-gallery__cell--main')}>
            <GalleryImage image={image} alt={altFor(title, index, total)} priority={index === 0} onClick={() => onOpen(index)} />
          </div>
        ))}
      </div>

      <ShareButton title={title} url={shareUrl} />

      {total > 1 && (
        <button type="button" className="s-gallery__all" onClick={() => onOpen(0)}>
          <LuCamera aria-hidden />
          Vezi toate pozele ({total})
        </button>
      )}
    </div>
  )
}

function MobileGallery({ images, title, onOpen, shareUrl }: VehicleGalleryProps) {
  const total = images.length
  const [active, setActive] = useState(0)
  const trackRef = useRef<HTMLDivElement | null>(null)

  // Punctele urmăresc scroll-ul real: swipe-ul e al browserului, noi doar îl citim.
  useEffect(() => {
    const track = trackRef.current
    if (!track) return

    const onScroll = () => {
      const index = Math.round(track.scrollLeft / track.clientWidth)
      setActive(Math.min(Math.max(index, 0), total - 1))
    }

    track.addEventListener('scroll', onScroll, { passive: true })
    return () => track.removeEventListener('scroll', onScroll)
  }, [total])

  return (
    <div className="s-gallery">
      <div ref={trackRef} className="s-gallery__track">
        {images.map((image, index) => (
          <div key={image.id} className="s-gallery__slide">
            <GalleryImage image={image} alt={altFor(title, index, total)} priority={index === 0} onClick={() => onOpen(index)} />
          </div>
        ))}
      </div>

      <ShareButton title={title} url={shareUrl} />

      {total > 1 && (
        <div className="s-gallery__dots" aria-hidden>
          {images.map((image, index) => (
            <span key={image.id} className={cx(index === active && 'is-on')} />
          ))}
        </div>
      )}
    </div>
  )
}

/** Butonul rotund din colțul galeriei: o pagină de anunț chiar se trimite mai departe. */
function ShareButton({ title, url: sharedUrl }: { title: string; url?: string }) {
  const [copied, setCopied] = useState(false)

  const share = async () => {
    const url = sharedUrl ?? window.location.href
    if (navigator.share) {
      await navigator.share({ title, url }).catch(() => {})
      return
    }
    await navigator.clipboard.writeText(url).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <button type="button" className="s-gallery__share" onClick={share} aria-label={copied ? 'Link copiat' : 'Trimite anunțul'}>
      {copied ? <LuCheck /> : <LuShare />}
    </button>
  )
}

function EmptyGallery() {
  return (
    <div className="s-gallery-empty">
      <div>
        <MdDirectionsCarFilled aria-hidden />
        <p>Fotografii în curs de adăugare</p>
      </div>
    </div>
  )
}
