import { useCallback, useState } from 'react'
import { LuChevronLeft, LuChevronRight, LuX } from 'react-icons/lu'

import { FullScreen } from '../../dashboard/pfa-ui'
import { getCarImageUrl, type CarImage } from '../../../services/cars.service'
import { useSwipeGallery } from '../useSwipeGallery'
import { altFor } from './galleryAlt'

/** Galeria pe tot ecranul: ESC închide, săgețile (și cele de pe tastatură) schimbă fotografia. */
interface VehicleLightboxProps {
  images: CarImage[]
  title: string
  /** De la ce fotografie pornește; părintele montează componenta abia la deschidere. */
  startIndex: number
  open: boolean
  onClose: () => void
}

export default function VehicleLightbox({ images, title, startIndex, open, onClose }: VehicleLightboxProps) {
  const [index, setIndex] = useState(startIndex)
  const { swipeHandlers, goNext, goPrev } = useSwipeGallery(images.length, setIndex)

  const onKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      if (event.key === 'ArrowRight') goNext()
      if (event.key === 'ArrowLeft') goPrev()
    },
    [goNext, goPrev],
  )

  const image = images[index]
  if (!image) return null

  return (
    <FullScreen open={open} onClose={onClose} label={`Galerie foto — ${title}`} onKeyDown={onKeyDown} className="s-lightbox">
      <div className="s-lightbox__stage" {...swipeHandlers}>
        <img src={getCarImageUrl(image.imageUrl)} alt={altFor(title, index, images.length)} />

        <button type="button" className="s-lightbox__btn s-lightbox__close" onClick={onClose} aria-label="Închide galeria">
          <LuX />
        </button>

        {images.length > 1 && (
          <>
            <button type="button" className="s-lightbox__btn s-lightbox__prev" onClick={goPrev} aria-label="Fotografia anterioară">
              <LuChevronLeft />
            </button>
            <button type="button" className="s-lightbox__btn s-lightbox__next" onClick={goNext} aria-label="Fotografia următoare">
              <LuChevronRight />
            </button>
            <span className="s-lightbox__count">
              {index + 1} / {images.length}
            </span>
          </>
        )}
      </div>
    </FullScreen>
  )
}
