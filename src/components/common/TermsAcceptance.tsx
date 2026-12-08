import { cx } from '../dashboard/pfa-ui'

interface TermsAcceptanceProps {
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
  /**
   * Adaugă și linkul către politica de confidențialitate, în formularea scurtă cerută de
   * ecranul de înregistrare. Apelanții existenți rămân pe textul lung, cu un singur link.
   */
  withPrivacy?: boolean
  /** `dark` pe ecranele de autentificare, care au fond închis. */
  tone?: 'light' | 'dark'
}

const stop = (event: React.MouseEvent) => event.stopPropagation()

export function TermsAcceptance({ checked, onChange, disabled = false, withPrivacy = false, tone = 'light' }: TermsAcceptanceProps) {
  return (
    <label className={cx('p-terms', tone === 'dark' && 'p-terms--dark')}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
      <span>
        {withPrivacy ? (
          <>
            Sunt de acord cu{' '}
            <a href="/termeni-si-conditii" target="_blank" rel="noopener noreferrer" onClick={stop}>
              Termenii
            </a>{' '}
            și{' '}
            <a href="/privacy-policy" target="_blank" rel="noopener noreferrer" onClick={stop}>
              Politica de confidențialitate
            </a>
            .
          </>
        ) : (
          <>
            Am citit si accept{' '}
            <a href="/termeni-si-conditii" target="_blank" rel="noopener noreferrer" onClick={stop}>
              Termenii si Conditiile RIDElance
            </a>
            .
          </>
        )}
      </span>
    </label>
  )
}
