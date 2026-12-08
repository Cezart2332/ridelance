import type { CSSProperties } from 'react'

import { AUTH_COLORS } from '../../components/auth/shell/authTheme'
import '../native.css'

/**
 * Butonul de login din aplicație. Cât se verifică datele, se strânge într-o pastilă cu trei puncte
 * care sar; după conectare, cortina acoperă ecranul pornind de aici.
 *
 * Nu e un buton cu `loading`: acela înlocuiește textul cu un cerc, dar lasă butonul cât era.
 */
export function NativeLoginButton({ loading, style }: { loading: boolean; style?: CSSProperties }) {
  return (
    <div className="n-login" style={style}>
      <button
        type="submit"
        aria-busy={loading}
        aria-label={loading ? 'Se verifică datele' : undefined}
        className={loading ? 'n-login__btn is-loading' : 'n-login__btn'}
        style={{ backgroundColor: AUTH_COLORS.primary, color: AUTH_COLORS.onPrimary }}
      >
        {loading ? (
          <span aria-hidden className="n-login__dots">
            <span />
            <span />
            <span />
          </span>
        ) : (
          'Intră în RIDElance'
        )}
      </button>
    </div>
  )
}
