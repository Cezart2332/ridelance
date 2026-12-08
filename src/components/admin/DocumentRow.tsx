import { useState, type ReactNode } from 'react'
import { LuChevronDown, LuCircleCheck, LuCircleX, LuDownload, LuExternalLink, LuFile } from 'react-icons/lu'

import { Button, IconButton, Spinner, cx } from '../dashboard/pfa-ui'
import { StatusBadge, type StatusTone } from './StatusBadge'

/**
 * Un rând de document, citit de sus în jos: ce act e (denumirea cerută de platformă), apoi fișierul
 * încărcat de client, apoi verdictul. Totul pe un singur rând, cu acțiunile la dreapta.
 *
 * Datele citite automat stau ascunse: la verificare contează actul, nu cele zece câmpuri OCR.
 * Se deschid dintr-un buton mic, doar când e nevoie de ele.
 */
export function DocumentRow({
  title,
  meta,
  statusLabel,
  statusTone = 'neutral',
  onApprove,
  onReject,
  onOpen,
  onDownload,
  updatingStatus = false,
  opening = false,
  downloading = false,
  reviewNote,
  extra,
  details,
  detailsLabel = 'Date citite',
}: {
  /** Denumirea standard a actului („Atestat șofer"), nu numele fișierului. */
  title: string
  /** Fișierul și restul detaliilor, pe rândul mic de dedesubt. */
  meta: string
  statusLabel?: string
  statusTone?: StatusTone
  /** Disponibilitatea este decisă de ecranul care folosește rândul. */
  onApprove?: () => void
  onReject?: () => void
  onOpen: () => void
  onDownload: () => void
  updatingStatus?: boolean
  opening?: boolean
  downloading?: boolean
  reviewNote?: string | null
  extra?: ReactNode
  /** Ce se deschide din butonul de detalii (datele citite). Se montează abia la deschidere. */
  details?: ReactNode
  detailsLabel?: string
}) {
  const [detailsOpen, setDetailsOpen] = useState(false)

  return (
    <article aria-label={title} className="p-docrow">
      <div className="p-docrow__main">
        <div className="p-docrow__id">
          <span className="p-docrow__icon">
            <LuFile aria-hidden />
          </span>
          <div style={{ minWidth: 0 }}>
            <strong>{title}</strong>
            <small>{meta}</small>
          </div>
        </div>

        <div className="p-docrow__side">
          {/* Două grupuri care nu se rup în ele: verdictul, apoi acțiunile. Pe telefon stau pe două rânduri. */}
          <div className="p-docrow__group">
            {statusLabel && <StatusBadge label={statusLabel} tone={statusTone} />}
            {extra}
          </div>
          <div className="p-docrow__group p-docrow__group--tight">
            {onApprove && (
              <Button size="sm" className="p-docrow__approve" disabled={updatingStatus} onClick={onApprove} icon={LuCircleCheck}>
                Aprobă
              </Button>
            )}
            {onReject && (
              <Button size="sm" variant="ghost" className="p-docrow__reject" disabled={updatingStatus} onClick={onReject} icon={LuCircleX}>
                Respinge
              </Button>
            )}
            {updatingStatus && (onApprove || onReject) && (
              <span aria-label="Se salvează statusul">
                <Spinner size="sm" />
              </span>
            )}
            <RowAction title="Deschide" busy={opening} onClick={onOpen} icon={LuExternalLink} />
            <RowAction title="Descarcă" busy={downloading} onClick={onDownload} icon={LuDownload} />
            {details && (
              <IconButton
                icon={LuChevronDown}
                label={detailsLabel}
                title={detailsOpen ? `Ascunde ${detailsLabel.toLowerCase()}` : detailsLabel}
                size="sm"
                aria-expanded={detailsOpen}
                className={cx('p-docrow__more', detailsOpen && 'is-open')}
                onClick={() => setDetailsOpen((open) => !open)}
              />
            )}
          </div>
        </div>
      </div>

      {reviewNote && (
        <div className="p-docrow__note">
          <strong>Motivul respingerii:</strong> {reviewNote}
        </div>
      )}

      {details && detailsOpen && <div className="p-docrow__details">{details}</div>}
    </article>
  )
}

/** O acțiune de pe rând: iconiță, titlu și un indicator propriu cât timp cererea e în zbor. */
function RowAction({ title, busy, onClick, icon }: { title: string; busy: boolean; onClick: () => void; icon: typeof LuFile }) {
  if (busy) {
    return (
      <span className="p-docrow__busy" aria-label={title}>
        <Spinner size="sm" />
      </span>
    )
  }
  return <IconButton icon={icon} label={title} title={title} size="sm" className="p-docrow__act" onClick={onClick} />
}
