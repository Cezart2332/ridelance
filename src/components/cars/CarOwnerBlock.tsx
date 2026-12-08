import { Link } from 'react-router-dom'
import { MdVerified } from 'react-icons/md'

import { OwnerAvatar } from '../common/OwnerAvatar'
import type { CarOwner } from '../../services/cars.service'

/**
 * Cine închiriază mașina — pe cardul din marketplace și pe pagina de detaliu. Agnostică la tipul
 * de cont. E un `<a>` real către mini-site, imbricat într-un card clicabil, deci oprește
 * propagarea: un click pe numele firmei duce la firmă, nu la mașină.
 */

interface CarOwnerBlockProps {
  owner: CarOwner
  /** 28px pe cardul din listă, 32px pe pagina de detaliu. */
  size?: 28 | 32
}

export function CarOwnerBlock({ owner, size = 28 }: CarOwnerBlockProps) {
  return (
    <Link
      to={`/${owner.slug}`}
      target="_blank"
      rel="noopener"
      onClick={(event) => event.stopPropagation()}
      aria-label={`Vezi pagina publică a proprietarului ${owner.displayName}`}
      className={size === 32 ? 's-owner s-owner--lg' : 's-owner'}
    >
      <OwnerAvatar name={owner.displayName} logoUrl={owner.logoUrl} size={size} />
      <span className="s-owner__name" title={owner.displayName}>
        {owner.displayName}
      </span>
      {owner.verified && <MdVerified className="s-owner__verified" title="Proprietar verificat" />}
    </Link>
  )
}
