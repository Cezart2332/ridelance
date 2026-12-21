import { LuEllipsisVertical, LuExternalLink, LuFileText, LuFolderOpen, LuKeyRound, LuMegaphone, LuMegaphoneOff, LuPencil, LuPlus, LuTrash2 } from 'react-icons/lu'
import { Link } from 'react-router-dom'

import { srlCarPath } from '../../../config/srlNavigation'
import type { Car } from '../../../services/cars.service'
import type { Rental } from '../../../services/rentals.service'
import { Badge, Button, IconButton, MenuItem, Popover, cx, formatNumber, useMenu, type Tone } from '../pfa-ui'
import { carName, carSpecs, formatDay } from './data/fleet'
import { AvailabilityBadge, CarPhoto, CarPrice } from './FleetTile'
import { ListingScoreIndicator } from './ListingScoreIndicator'

/**
 * O mașină din flotă, ca și card: ce e, cine o are acum, cât costă și pasul următor.
 *
 * Pe card stau doar dosarul și acțiunea care are sens acum (închiriere pentru o mașină liberă,
 * contract pentru una închiriată). Restul sunt în meniul din colț: se fac rar.
 */

const LISTING_STATE: Record<string, { label: string; tone: Tone }> = {
  Draft: { label: 'Nepublicat', tone: 'neutral' },
  Published: { label: 'Publicat', tone: 'pos' },
  Paused: { label: 'Pe pauză', tone: 'neutral' },
  Archived: { label: 'Scoasă din flotă', tone: 'neutral' },
}

/** Doar stările care cer ceva. „Aprobat" nu se anunță. */
const APPROVAL_WARNINGS: Record<string, { label: string; tone: Tone }> = {
  Pending: { label: 'În validare', tone: 'warn' },
  Rejected: { label: 'Respins', tone: 'neg' },
}

/** O închiriere care n-a început încă e tot o mașină ocupată, dar data care contează e alta. */
const rentalPeriod = (rental: Rental): string =>
  rental.status === 'upcoming' || rental.status === 'draft' ? `de pe ${formatDay(rental.startAtUtc, false)}` : `până pe ${formatDay(rental.endAtUtc, false)}`

export interface FleetCarCardProps {
  car: Car
  /** Închirierea care ține mașina acum, dacă e vreuna. */
  rental: Rental | null
  onNewRental: () => void
  onContract: () => void
  onProtocol: () => void
  onEdit: () => void
  onTogglePublish: () => void
  onArchive: () => void
  /** Oprește abonamentul anunțului extra al mașinii. */
  onCancelExtra?: () => void
  /** Toate anunțurile incluse în abonament sunt folosite: publicarea cere un anunț extra plătit. */
  noListingsLeft?: boolean
}

export function FleetCarCard({
  car,
  rental,
  onNewRental,
  onContract,
  onProtocol,
  onEdit,
  onTogglePublish,
  onArchive,
  onCancelExtra,
  noListingsLeft = false,
}: FleetCarCardProps) {
  const menu = useMenu()
  const run = (action: () => void) => () => {
    menu.close()
    action()
  }

  const name = carName(car)
  const listing = LISTING_STATE[car.listingStatus] ?? { label: car.listingStatus, tone: 'neutral' as Tone }
  const approval = APPROVAL_WARNINGS[car.approvalStatus]
  const archived = car.listingStatus === 'Archived'
  const published = car.listingStatus === 'Published'
  const suggestions = car.scoreSuggestions ?? []

  return (
    <article className={cx('p-fcar', archived && 'is-archived')}>
      <div className="p-fcar__media">
        <Link to={srlCarPath(car.id)} aria-label={`Deschide dosarul ${name}`} className="p-fcar__photo">
          <CarPhoto car={car} />
        </Link>
        <div className="p-fcar__flag">
          <Badge tone={listing.tone}>{listing.label}</Badge>
          {approval && <Badge tone={approval.tone}>{approval.label}</Badge>}
          {car.paymentStatus === 'Paid' && <Badge tone="accent">Anunț extra</Badge>}
          {car.plateHidden && <Badge>Număr ascuns</Badge>}
        </div>
        <IconButton size="sm" icon={LuEllipsisVertical} label={`Mai multe pentru ${name}`} className="p-fcar__more" onClick={menu.toggle} aria-expanded={menu.open} />
      </div>

      <div className="p-fcar__body">
        <div className="p-row p-row--between">
          <strong className="p-fcar__name p-ellipsis">{name}</strong>
          <AvailabilityBadge rental={rental} />
        </div>
        <div className="p-small p-subtle p-ellipsis">
          {carSpecs(car)}
          {car.details?.mileage != null && ` · ${formatNumber(car.details.mileage, 0)} km`}
        </div>

        {rental && (
          <div className="p-fcar__tenant">
            <span className="p-ellipsis p-strong">{rental.tenant.name}</span>
            <span className="p-small p-muted p-nowrap">{rentalPeriod(rental)}</span>
          </div>
        )}
        {/* Scorul e vizibil doar proprietarului, și doar când are ce îmbunătăți. */}
        {!rental && car.recommendationScore != null && suggestions.length > 0 && <ListingScoreIndicator score={car.recommendationScore} suggestions={suggestions} />}

        <div className="p-fcar__foot">
          <CarPrice car={car} />
          <div className="p-row" style={{ gap: 6 }}>
            <Button size="sm" to={srlCarPath(car.id)} icon={LuFolderOpen}>Dosar</Button>
            {rental ? (
              <Button size="sm" onClick={onContract} icon={LuFileText}>Contract</Button>
            ) : (
              <Button size="sm" variant="primary" onClick={onNewRental} disabled={archived}>Închiriază</Button>
            )}
          </div>
        </div>
      </div>

      <Popover anchor={menu.anchor} onClose={menu.close} width={230} label={`Mai multe pentru ${name}`}>
        <MenuItem icon={LuPencil} onClick={run(onEdit)}>Editează mașina</MenuItem>
        <MenuItem icon={LuExternalLink} onClick={run(() => window.open(`/masini/${car.slug}`, '_blank', 'noopener'))}>Vezi anunțul public</MenuItem>
        {!archived && <MenuItem icon={LuPlus} onClick={run(onNewRental)}>Închiriere nouă</MenuItem>}
        <MenuItem icon={LuFileText} onClick={run(onContract)}>Contract</MenuItem>
        <MenuItem icon={LuKeyRound} onClick={run(onProtocol)}>Proces-verbal</MenuItem>
        {!archived && <div className="p-menu-sep" />}
        {published && <MenuItem icon={LuMegaphoneOff} onClick={run(onTogglePublish)}>Retrage anunțul</MenuItem>}
        {!published && !archived && (
          <MenuItem icon={LuMegaphone} onClick={run(onTogglePublish)} hint={noListingsLeft && car.paymentStatus !== 'Paid' ? 'Anunț extra: 39,90 lei / lună' : undefined}>
            Publică anunțul
          </MenuItem>
        )}
        {car.paymentStatus === 'Paid' && onCancelExtra && <MenuItem icon={LuMegaphoneOff} onClick={run(onCancelExtra)}>Oprește anunțul extra</MenuItem>}
        {!archived && <MenuItem icon={LuTrash2} danger onClick={run(onArchive)}>Scoate din flotă</MenuItem>}
      </Popover>
    </article>
  )
}
