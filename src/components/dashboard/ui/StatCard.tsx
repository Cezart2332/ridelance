import type { ReactNode } from 'react'

import { cx } from '../pfa-ui'

export interface StatCardProps {
  label: string
  value: string
  helper?: string
  /** Accent = cifra principală a ecranului; default = restul. */
  variant?: 'default' | 'accent'
  size?: 'sm' | 'md' | 'lg'
  icon?: ReactNode
  onClick?: () => void
}

/** Etichetă sus, cifră jos. Aceeași formă peste tot, ca tile-urile să se alinieze. */
export function StatCard({ label, value, helper, variant = 'default', size = 'md', icon, onClick }: StatCardProps) {
  const className = cx('p-d-stat', `p-d-stat--${size}`, variant === 'accent' && 'p-d-stat--accent', onClick && 'p-d-stat--click')
  const body = (
    <>
      <span className="p-d-stat__label">
        {icon && <span className="p-d-stat__icon">{icon}</span>}
        <span className="p-d-stat__text">{label}</span>
      </span>
      <span className="p-d-stat__value">{value}</span>
      {helper && <span className="p-d-stat__helper">{helper}</span>}
    </>
  )

  return onClick ? (
    <button type="button" className={className} onClick={onClick}>
      {body}
    </button>
  ) : (
    <div className={className}>{body}</div>
  )
}

export default StatCard
