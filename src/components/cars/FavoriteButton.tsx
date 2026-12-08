import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { MdFavorite, MdFavoriteBorder } from 'react-icons/md'
import { LuX } from 'react-icons/lu'
import { Link as RouterLink } from 'react-router-dom'

import { cx } from '../dashboard/pfa-ui'
import { ROUTES } from '../../constants/routes'
import { carFavorites, useFavoriteCarIds } from '../../services/carFavorites'

/** Anunțul „salvat pe dispozitiv" apare o singură dată pe sesiune, nu la fiecare inimă. */
let localHintShown = false

interface FavoriteButtonProps {
  carId: string
  carTitle: string
  /** `overlay` — cerc alb peste poza cardului; `outlined` — lângă titlul paginii mașinii. */
  variant?: 'overlay' | 'outlined'
}

type Notice = { tone: 'info' | 'error'; text: string; showSignup?: boolean }

/**
 * Inima de favorite. Fără cont salvează în browser, iar la logare favoritele se mută în cont.
 * Clickul nu ajunge la card: cardul întreg e clicabil și ar deschide anunțul.
 */
export function FavoriteButton({ carId, carTitle, variant = 'overlay' }: FavoriteButtonProps) {
  const favoriteIds = useFavoriteCarIds()
  const favorite = favoriteIds.includes(carId)
  const [notice, setNotice] = useState<Notice | null>(null)

  useEffect(() => {
    if (!notice) return undefined
    const timer = window.setTimeout(() => setNotice(null), notice.showSignup ? 8000 : 5000)
    return () => window.clearTimeout(timer)
  }, [notice])

  const toggle = async (event: React.MouseEvent) => {
    event.preventDefault()
    event.stopPropagation()
    try {
      const result = await carFavorites.toggle(carId)
      if (result.favorite && result.localOnly && !localHintShown) {
        localHintShown = true
        setNotice({
          tone: 'info',
          text: 'Am salvat mașina pe acest dispozitiv. Fă-ți cont ca s-o ai oriunde — favoritele se mută automat.',
          showSignup: true,
        })
      }
    } catch {
      setNotice({ tone: 'error', text: 'Nu am putut actualiza favoritele. Încearcă din nou.' })
    }
  }

  const label = favorite ? `Scoate ${carTitle} de la favorite` : `Salvează ${carTitle} la favorite`
  const Icon = favorite ? MdFavorite : MdFavoriteBorder

  return (
    <>
      <button
        type="button"
        onClick={(event) => void toggle(event)}
        aria-label={label}
        aria-pressed={favorite}
        title={favorite ? 'Scoate de la favorite' : 'Salvează la favorite'}
        className={cx('s-fav', `s-fav--${variant}`, favorite && 'is-on')}
      >
        <Icon aria-hidden />
      </button>

      {/* Portal: cardul are `transform` la hover și `overflow: hidden`, iar un element fixat într-un
          astfel de părinte s-ar poziționa față de card, nu față de ecran. */}
      {notice &&
        createPortal(
          <div className="p-toast-host s-fav-toast" role="status" aria-live="polite" onClick={(event) => event.stopPropagation()}>
            <div className={cx('p-toast', notice.tone === 'error' && 'p-toast--error')}>
              <span>{notice.text}</span>
              {notice.showSignup && (
                <RouterLink to={ROUTES.register} className="s-fav-toast__link">
                  Creează cont
                </RouterLink>
              )}
              <button type="button" aria-label="Închide" className="s-fav-toast__close" onClick={() => setNotice(null)}>
                <LuX aria-hidden />
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}
