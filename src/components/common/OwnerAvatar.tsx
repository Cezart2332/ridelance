import type { CSSProperties } from 'react'

import { uploadUrl } from '../../lib/api'
import { cx } from '../dashboard/pfa-ui'

/**
 * Avatarul unui proprietar — firmă sau PFA — cu logo dacă există și inițiale dacă nu. Aceeași regulă
 * peste tot: un proprietar cu alt cerc colorat pe marketplace decât în dashboard arată ca doi.
 */

/**
 * Familia albastru → violet → ardezie: verdele, ambra și roșul au înțeles de stare. Toate au
 * contrast ≥ 4.5:1 cu textul alb.
 */
const AVATAR_PALETTE = ['#0E7FA8', '#1D4ED8', '#4F46E5', '#6D28D9', '#9333EA', '#334155'] as const

/** Maximum două litere, din primele două cuvinte care chiar sunt cuvinte. */
function initialsFrom(name: string): string {
  const words = name
    .split(/[\s.-]+/)
    .map((word) => word.trim())
    .filter((word) => /\p{L}/u.test(word))

  if (words.length === 0) return '?'

  return words
    .slice(0, 2)
    .map((word) => [...word][0]?.toUpperCase() ?? '')
    .join('')
}

/** Culoarea de fundal, derivată determinist din suma codurilor de caracter ale numelui. */
function avatarColorFor(name: string): string {
  const sum = [...name].reduce((acc, char) => acc + char.codePointAt(0)!, 0)
  return AVATAR_PALETTE[sum % AVATAR_PALETTE.length]
}

export interface OwnerAvatarProps {
  /** Denumirea proprietarului. Sursa inițialelor și a culorii de fallback. */
  name: string
  /** Logo-ul încărcat, ca și cale relativă întoarsă de API; originea o adaugă componenta. */
  logoUrl?: string | null
  /** Diametrul în px. */
  size?: number
  style?: CSSProperties
  className?: string
}

export function OwnerAvatar({ name, logoUrl, size = 34, style, className }: OwnerAvatarProps) {
  const src = uploadUrl(logoUrl) || undefined
  return (
    <span
      aria-hidden
      className={cx('p-owner-avatar', className)}
      style={{
        width: size,
        height: size,
        // Inițialele scalează cu cercul; sub ~0.4 din diametru arată pierdute în mijloc.
        fontSize: Math.round(size * 0.4),
        background: avatarColorFor(name),
        ...style,
      }}
    >
      {/* Numele e mereu scris lângă avatar, deci alt-ul l-ar dubla pentru un screen reader. */}
      {src ? <img src={src} alt="" /> : initialsFrom(name)}
    </span>
  )
}
