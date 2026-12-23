import { LuArrowRight } from 'react-icons/lu'
import { MdVerified } from 'react-icons/md'

import { uploadUrl } from '../../../lib/api'
import type { CompanyPageBlock } from '../../../services/company.service'
import { OwnerAvatar } from '../../common/OwnerAvatar'
import { cx } from '../../dashboard/pfa-ui'
import { withAlpha } from '../companyTheme'
import { avatarStyle, buttonHref, type SiteContext } from './shared'

/**
 * Antetul: textul firmei și fotografia principală. Fără fotografie încărcată se folosește prima
 * mașină din flotă; fără niciuna, textul ocupă tot rândul.
 */
export function SiteHero({ block, context }: { block: CompanyPageBlock; context: SiteContext }) {
  const { company, theme, editing } = context
  const { variant } = block
  const withPhotos = company.cars.filter((car) => car.images.length > 0)
  const firstCar = withPhotos[0]
  // Calea vine relativă de la API; fără origine, fundalul s-ar cere de la adresa paginii.
  const photo = variant === 'tipografic' ? '' : uploadUrl(company.coverImageUrl ?? firstCar?.images[0]?.imageUrl)
  const caption = !company.coverImageUrl && firstCar ? `${firstCar.brand} ${firstCar.model}, ${firstCar.year}` : null
  const collage = variant === 'colaj' ? withPhotos.map((car) => uploadUrl(car.images[0].imageUrl)).filter((url) => url !== photo).slice(0, 2) : []

  const target = block.buttonTarget || 'flota'
  const mainHref = buttonHref(target, block.buttonUrl, context)
  const contactHref = target === 'contact' ? null : buttonHref('contact', null, context)
  const cover = variant === 'acoperire' && photo.length > 0
  const shade = Math.max(theme.heroOverlayOpacity, 40) / 100

  return (
    <div className={cx('cs-hero', `cs-hero--${variant}`, photo && 'cs-hero--photo', cover && 'cs-hero--cover', !photo && editing && variant !== 'tipografic' && 'cs-hero--empty')}>
      {cover && (
        <div className="cs-hero__backdrop" style={{ backgroundImage: `url("${photo}")` }}>
          <span style={{ background: withAlpha(theme.heroOverlay, theme.heroOverlayOpacity / 100) }} />
        </div>
      )}

      <div className="cs-hero__text">
        <div className="cs-hero__brand">
          <OwnerAvatar name={company.legalName} logoUrl={company.logoUrl} size={52} className="cs-hero__avatar" style={avatarStyle(company)} />
          {company.location && (
            <span className="cs-hero__place">
              <i aria-hidden />
              {company.location}
            </span>
          )}
        </div>

        <h1 className="cs-hero__title">
          {block.title.trim() || company.legalName}
          {/* În titlu, nu lângă el: bifa rămâne lipită de ultimul cuvânt. */}
          {company.isVerified && <MdVerified className="cs-hero__verified" title="Flotă verificată RIDElance" />}
        </h1>

        {company.tagline && <p className="cs-hero__tagline">{company.tagline}</p>}

        {(mainHref || contactHref) && (
          <div className="cs-hero__actions">
            {mainHref && (
              <a href={mainHref} className="cs-btn cs-btn--main" {...(target === 'link' ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
                {block.buttonLabel.trim() || 'Vezi mașinile'}
                <LuArrowRight aria-hidden />
              </a>
            )}
            {contactHref && <a href={contactHref} className="cs-btn cs-btn--second">Contact</a>}
          </div>
        )}

        {variant === 'impartit' && <span aria-hidden className="cs-hero__ring" />}
      </div>

      {photo && !cover && (
        <div className="cs-hero__media">
          <div className="cs-hero__photo" style={{ backgroundImage: `url("${photo}")` }}>
            {variant === 'impartit' && (
              <>
                <span className="cs-hero__shade" style={{ background: `linear-gradient(0deg, ${withAlpha(theme.heroOverlay, shade)}, transparent 55%)` }} />
                {company.isVerified && <span className="cs-hero__badge">Partener verificat RIDElance</span>}
                {caption && <p className="cs-hero__caption">{caption}</p>}
              </>
            )}
          </div>
          {collage.map((url) => (
            <div key={url} className="cs-hero__photo" style={{ backgroundImage: `url("${url}")` }} />
          ))}
        </div>
      )}
    </div>
  )
}
