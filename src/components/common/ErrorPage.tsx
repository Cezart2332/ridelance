import { useState } from 'react'
import { usePageSeo } from '../../seo/pageSeo'
import { useLocation, useNavigate } from 'react-router-dom'

import logo from '../../assets/logo.svg'
import { Button } from '../dashboard/pfa-ui'
import { useAppSelector } from '../../store/hooks'
import { authService } from '../../services/auth.service'
import { ROUTES } from '../../constants/routes'
import { roleLabel } from '../auth/loginDestination'

export type ErrorCode = 403 | 404 | 500

interface ErrorPageProps {
  code: ErrorCode
  /** 403: rolul căruia îi aparține pagina, ca mesajul să spună de ce nu intri. */
  requiredRole?: string | null
  /** În interiorul unui layout (site, dashboard): fără logo și fără înălțimea întregului ecran. */
  embedded?: boolean
  /** Unde duce butonul principal. Implicit: contul tău dacă ești logat, altfel prima pagină. */
  homePath?: string
}

const TITLES: Record<ErrorCode, string> = {
  403: 'Nu ai acces aici',
  404: 'Pagina nu există',
  500: 'Ceva n-a mers',
}

/**
 * Paginile de eroare: 403 (pagina e a altui tip de cont), 404 (adresa nu duce nicăieri), 500 (o
 * eroare în pagină). Înlocuiesc redirecționările tăcute: cine ajunge aici află ce s-a întâmplat.
 */
export function ErrorPage({ code, requiredRole, embedded = false, homePath }: ErrorPageProps) {
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const { accessToken, role } = useAppSelector((s) => s.auth)
  const [leaving, setLeaving] = useState(false)
  const loggedIn = Boolean(accessToken)
  const home = homePath ?? (loggedIn ? '/app' : '/')

  // Adresele inexistente răspund tot cu 200 (aplicația e servită pe orice cale), deci pagina își
  // spune singură că nu trebuie indexată.
  usePageSeo({ title: `${code} · ${TITLES[code]}`, noindex: true })

  const message =
    code === 403
      ? requiredRole && role
        ? `Pagina e pentru conturile de ${roleLabel(requiredRole)}, iar tu ești conectat cu un cont de ${roleLabel(role)}.`
        : 'Contul cu care ești conectat nu are acces la această pagină.'
      : code === 404
        ? 'Adresa e greșită sau pagina a fost mutată.'
        : 'A apărut o eroare în pagină. Reîncarcă și încearcă din nou.'

  const switchAccount = async () => {
    setLeaving(true)
    await authService.logout()
    navigate(ROUTES.login, { replace: true, state: { returnTo: pathname + search } })
  }

  return (
    <main className={embedded ? 's-error s-error--embedded' : 's-error'}>
      <div className="s-error__box">
        {!embedded && <img src={logo} alt="RIDElance" className="s-error__logo" />}
        <p className="s-error__code">{code}</p>
        <h1 className="s-error__title">{TITLES[code]}</h1>
        <p className="s-error__text">{message}</p>

        <div className="s-error__actions">
          {code === 500 ? (
            <Button variant="primary" size="lg" onClick={() => window.location.reload()}>
              Reîncarcă pagina
            </Button>
          ) : (
            <Button variant="primary" size="lg" onClick={() => navigate(home)}>
              {loggedIn ? 'Mergi la contul tău' : 'Prima pagină'}
            </Button>
          )}
          {code === 403 && loggedIn ? (
            <Button size="lg" onClick={switchAccount} disabled={leaving}>
              Schimbă contul
            </Button>
          ) : code === 500 ? (
            <Button
              size="lg"
              onClick={() => {
                window.location.href = home
              }}
            >
              {loggedIn ? 'Mergi la contul tău' : 'Prima pagină'}
            </Button>
          ) : (
            window.history.length > 1 && (
              <Button size="lg" onClick={() => navigate(-1)}>
                Înapoi
              </Button>
            )
          )}
        </div>
      </div>
    </main>
  )
}
