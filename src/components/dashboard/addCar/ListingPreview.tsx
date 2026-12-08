import { LuCar } from 'react-icons/lu'

import { Amount } from '../ui'
import type { CarDraft } from './wizardModel'

/**
 * Cum va arăta anunțul în marketplace, actualizat în timp ce se completează formularul. Prețul,
 * titlul și fotografia principală sunt tot ce vede cineva care derulează lista.
 */
interface ListingPreviewProps {
  draft: CarDraft
  /** Obiect-URL al primei fotografii alese. Lipsa lui e cazul obișnuit la început. */
  coverUrl: string | null
  photoCount: number
}

export function ListingPreview({ draft, coverUrl, photoCount }: ListingPreviewProps) {
  const title = [draft.brand, draft.model].filter(Boolean).join(' ')
  const meta = [draft.location, draft.engine, draft.transmission, draft.status].filter(Boolean)
  const price = Number(draft.pricePerWeek)

  return (
    <div className="p-lpreview">
      <div className="p-lpreview__cover">
        {coverUrl ? (
          <img src={coverUrl} alt="" />
        ) : (
          <span className="p-lpreview__empty">
            <LuCar aria-hidden />
            Fotografia principală
          </span>
        )}
        {photoCount > 1 && <span className="p-lpreview__count">{photoCount} poze</span>}
      </div>

      <div className="p-lpreview__body">
        <strong className="p-lpreview__title">
          {title || 'Marcă și model'}
          {draft.year ? `, ${draft.year}` : ''}
        </strong>
        {meta.length > 0 && <span className="p-lpreview__meta">{meta.join(' · ')}</span>}
        <div>
          {Number.isFinite(price) && price > 0 ? (
            <Amount value={price} unit="lei/săpt." size="card" decimals={0} />
          ) : (
            <span className="p-lpreview__noprice">— lei/săpt.</span>
          )}
        </div>
        {draft.badges.length > 0 && (
          <div className="p-lpreview__badges">
            {draft.badges.map((badge) => (
              <span key={badge}>{badge}</span>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
