import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react'
import { Link as RouterLink, type LinkProps } from 'react-router-dom'
import { LuCircleAlert, LuCircleCheck, LuInfo, LuTriangleAlert } from 'react-icons/lu'

import './auth.css'

const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ')

/**
 * Piesele ecranelor de autentificare. Câmpurile sunt umplute, fără etichetă vizibilă — doar
 * placeholder; numele accesibil vine din `aria-label`, pus de fiecare câmp.
 */

type AuthInputProps = InputHTMLAttributes<HTMLInputElement> & {
  error?: ReactNode
  /** Rândul de sub câmp când nu e eroare (ex. puterea parolei). */
  help?: ReactNode
  /** Buton în dreapta câmpului (ex. „arată parola"). */
  end?: ReactNode
  inputClassName?: string
}

export const AuthInput = forwardRef<HTMLInputElement, AuthInputProps>(function AuthInput(
  { error, help, end, className, inputClassName, disabled, ...rest },
  ref,
) {
  return (
    <div className={cx('a-field', className)}>
      <div className={cx('a-control', Boolean(error) && 'is-error', disabled && 'is-disabled')}>
        <input ref={ref} className={cx('a-input', inputClassName)} disabled={disabled} aria-invalid={Boolean(error) || undefined} {...rest} />
        {end && <span className="a-control__end">{end}</span>}
      </div>
      {error ? <p className="a-help a-help--error">{error}</p> : help}
    </div>
  )
})

type AuthButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  loading?: boolean
  variant?: 'primary' | 'outline' | 'text'
}

export function AuthButton({ loading, variant = 'primary', className, disabled, children, type = 'button', ...rest }: AuthButtonProps) {
  return (
    <button
      type={type}
      className={cx('a-btn', variant !== 'primary' && `a-btn--${variant}`, loading && 'is-loading', className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {children}
      {loading && <span className="a-spin" aria-hidden />}
    </button>
  )
}

const ALERT_ICON = {
  error: LuCircleAlert,
  success: LuCircleCheck,
  info: LuInfo,
  warning: LuTriangleAlert,
}

export function AuthAlert({
  severity,
  children,
  className,
  role,
}: {
  severity: keyof typeof ALERT_ICON
  children: ReactNode
  className?: string
  role?: string
}) {
  const IconCmp = ALERT_ICON[severity]
  return (
    <div className={cx('a-alert', `a-alert--${severity}`, className)} role={role ?? (severity === 'error' ? 'alert' : 'status')}>
      <IconCmp aria-hidden />
      <div>{children}</div>
    </div>
  )
}

export function AuthLink({ className, muted, small, ...rest }: LinkProps & { muted?: boolean; small?: boolean }) {
  return <RouterLink className={cx('a-link', muted && 'a-link--muted', small && 'a-link--sm', className)} {...rest} />
}

/** Spinnerul de pagină întreagă, cât se verifică sesiunea. */
export function PageSpinner() {
  return (
    <div className="a-pagespin" role="progressbar" aria-label="Se încarcă">
      <span className="a-spin a-spin--lg" aria-hidden />
    </div>
  )
}
