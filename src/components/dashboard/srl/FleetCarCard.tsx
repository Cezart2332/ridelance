import { useState } from 'react'
import type { IconType } from 'react-icons'
import { LuCalendarCheck, LuCar, LuEllipsisVertical, LuFileText, LuFolderOpen, LuNotebookText } from 'react-icons/lu'

import { getCarImageUrl, type Car } from '../../../services/cars.service'
import type { Rental } from '../../../services/rentals.service'
import { Button, IconButton, MenuItem, Popover, cx } from '../pfa-ui'
import { Amount, StatusChip } from '../ui'
import type { StatusTone } from '../ui'
import { ListingScoreIndicator } from './ListingScoreIndicator'

/**
 * O mașină din flotă, ca și card.
 *
 * Lista era un tabel de nouă coloane, bun la comparat anunțuri și prost la operat o flotă: ca să
 * dai mașina cuiva trebuia să pleci din ea, în altă pagină, și să o alegi din nou dintr-un select.
 * Cardul pune în același loc ce e mașina, ce se întâmplă cu ea acum și cele patru lucruri care se
 * fac pe ea — deschis dosarul, închiriere, contract, proces-verbal.
 *
 * Restul — publicare, editare, scoatere din flotă — stau în meniul din colț: se fac rar și n-au
 * de ce să concureze vizual cu operațiunile zilnice.
 */

const LISTING_STATE: Record<string, { label: string; tone: StatusTone }> = {
  Draft: { label: 'Nepublicat', tone: 'neutral' },
  Published: { label: 'Publicat', tone: 'active' },
  Paused: { label: 'Pe pauză', tone: 'neutral' },
  Archived: { label: 'Scoasă din flotă', tone: 'neutral' },
}

/** Doar stările care cer ceva. „Aprobat" nu se anunță. Plata nu mai există: anunțurile sunt în abonament. */
const APPROVAL_WARNINGS: Record<string, { label: string; tone: StatusTone }> = {
  Pending: { label: 'În validare', tone: 'warning' },
  Rejected: { label: 'Respins', tone: 'error' },
}

const formatDate = (iso: string): string =>
  new Date(iso).toLocaleDateString('ro-RO', { day: '2-digit', month: 'short' })

const formatKm = (km: number | null | undefined): string | null =>
  km == null ? null : `${km.toLocaleString('ro-RO')} km`

/**
 * A doua linie a blocului de închiriere.
 *
 * O închiriere care n-a început încă e tot o mașină ocupată, dar data care contează e alta: „până
 * la" pe un contract viitor ar fi ascuns tocmai faptul că mașina e liberă până atunci.
 */
function rentalLine(rental: Rental): string {
  const upcoming = rental.status === 'upcoming' || rental.status === 'draft'
  return upcoming
    ? `${rental.publicCode} · de la ${formatDate(rental.startAtUtc)}`
    : `${rental.publicCode} · până la ${formatDate(rental.endAtUtc)}`
}

export interface FleetCarCardProps {
  car: Car
  /** Închirierea care ține mașina acum, dacă e vreuna. */
  rental: Rental | null
  onOpen: () => void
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
  onOpen,
  onNewRental,
  onContract,
  onProtocol,
  onEdit,
  onTogglePublish,
  onArchive,
  onCancelExtra,
  noListingsLeft = false,
}: FleetCarCardProps) {
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null)
  const closeMenu = () => setMenuAnchor(null)
  const run = (action: () => void) => () => {
    closeMenu()
    action()
  }

  const listing = LISTING_STATE[car.listingStatus] ?? { label: car.listingStatus, tone: 'neutral' as StatusTone }
  const approval = APPROVAL_WARNINGS[car.approvalStatus]
  const archived = car.listingStatus === 'Archived'
  const cover = getCarImageUrl(car.images[0]?.imageUrl)
  const [coverFailed, setCoverFailed] = useState(false)
  const identity = [car.details?.plateNumber, formatKm(car.details?.mileage)].filter(Boolean).join(' · ')

  return (
    <article className={cx('p-fleetcard', archived && 'is-archived')}>
      <div className="p-fleetcard__media">
        {cover && !coverFailed ? (
          <img src={cover} alt="" onError={() => setCoverFailed(true)} />
        ) : (
          <LuCar aria-hidden className="p-fleetcard__placeholder" />
        )}

        <div className="p-fleetcard__chips">
          <StatusChip label={listing.label} tone={listing.tone} size="sm" />
          {approval && <StatusChip label={approval.label} tone={approval.tone} size="sm" />}
          {car.paymentStatus === 'Paid' && <StatusChip label="Anunț extra" tone="active" size="sm" />}
          {car.plateHidden && <StatusChip label="Număr ascuns" tone="neutral" size="sm" />}
        </div>

        <IconButton
          size="sm"
          icon={LuEllipsisVertical}
          label={`Mai multe pentru ${car.brand} ${car.model}`}
          className="p-fleetcard__more"
          onClick={(event) => setMenuAnchor(event.currentTarget)}
        />
      </div>

      <div className="p-fleetcard__body">
        <div style={{ minWidth: 0 }}>
          <div className="p-row p-row--between" style={{ gap: 8, alignItems: 'baseline' }}>
            <span className="p-fleetcard__name p-ellipsis">
              {car.brand} {car.model}
            </span>
            <span className="p-xs p-subtle" style={{ fontWeight: 700 }}>
              {car.year}
            </span>
          </div>
          <div className="p-xs p-muted p-ellipsis">{identity || 'Fără număr de înmatriculare'}</div>
        </div>

        {/* Cine are mașina acum. Fără închiriere, se spune că e liberă — nu se lasă gol. */}
        <div className={cx('p-fleetcard__rental', rental && 'is-rented')}>
          <div style={{ minWidth: 0 }}>
            <div className="p-ellipsis" style={{ fontSize: 13, fontWeight: 800 }}>
              {rental ? rental.tenant.name : 'Liberă'}
            </div>
            <div className="p-ellipsis p-xs p-muted">{rental ? rentalLine(rental) : 'Nicio închiriere în desfășurare'}</div>
          </div>
          <div style={{ flexShrink: 0, textAlign: 'right' }}>
            <Amount value={car.pricePerWeek} unit="lei/săpt." size="row" decimals={0} />
          </div>
        </div>

        {/* Scorul e vizibil doar proprietarului, pe anunțul lui (spec §5.2). */}
        {car.recommendationScore != null && (
          <ListingScoreIndicator score={car.recommendationScore} suggestions={car.scoreSuggestions ?? []} />
        )}

        <div style={{ flexGrow: 1 }} />

        <div className="p-stack" style={{ gap: 7 }}>
          <Button variant="primary" block icon={LuFolderOpen} onClick={onOpen}>
            Deschide dosarul
          </Button>

          <div className="p-fleetcard__quick">
            <QuickAction label="Închiriere" icon={LuCalendarCheck} onClick={onNewRental} disabled={archived} />
            <QuickAction label="Contract" icon={LuFileText} onClick={onContract} />
            <QuickAction label="Proces-verbal" icon={LuNotebookText} onClick={onProtocol} />
          </div>
        </div>
      </div>

      <Popover anchor={menuAnchor} onClose={closeMenu} width={230} label={`Mai multe pentru ${car.brand} ${car.model}`}>
        <MenuItem onClick={run(onEdit)}>Editează mașina</MenuItem>
        <MenuItem
          onClick={() => {
            closeMenu()
            window.open(`/masini/${car.slug}`, '_blank', 'noopener')
          }}
        >
          Vezi anunțul public
        </MenuItem>
        {car.listingStatus === 'Published' ? (
          <MenuItem onClick={run(onTogglePublish)}>Retrage anunțul</MenuItem>
        ) : archived ? (
          <div className="p-pn-menu-disabled">Publică anunțul</div>
        ) : (
          <MenuItem
            onClick={run(onTogglePublish)}
            hint={noListingsLeft && car.paymentStatus !== 'Paid' ? 'Anunț extra: 39,90 lei / lună' : undefined}
          >
            Publică anunțul
          </MenuItem>
        )}
        {car.paymentStatus === 'Paid' && onCancelExtra && <MenuItem onClick={run(onCancelExtra)}>Oprește anunțul extra</MenuItem>}
        {archived ? (
          <div className="p-pn-menu-disabled">Scoate din flotă</div>
        ) : (
          <MenuItem danger onClick={run(onArchive)}>
            Scoate din flotă
          </MenuItem>
        )}
      </Popover>
    </article>
  )
}

/** Butoanele mici de sub acțiunea principală. Aceeași greutate între ele, mai mică decât a ei. */
function QuickAction({ label, icon: Icon, onClick, disabled }: { label: string; icon: IconType; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" className="p-fleetcard__qa" onClick={onClick} disabled={disabled}>
      <Icon aria-hidden />
      {label}
    </button>
  )
}

export default FleetCarCard
