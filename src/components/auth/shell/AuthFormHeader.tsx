import type { ReactNode } from 'react'
import { AuthAlert } from './authUi'

interface AuthFormHeaderProps {
  title: string
  /** Rândul de sub titlu — de obicei „Ai deja un cont? Autentifică-te", cu link. */
  subtitle: ReactNode
  /** Eroare de la server. Stă deasupra titlului, cu `role="alert"` — niciodată în toast. */
  error?: ReactNode
}

/** Titlul formularului. Logoul de sus nu e un heading, deci titlul ăsta e `<h1>`-ul paginii. */
export function AuthFormHeader({ title, subtitle, error }: AuthFormHeaderProps) {
  return (
    <div className="a-head">
      {error && <AuthAlert severity="error">{error}</AuthAlert>}
      <h1 className="a-head__title">{title}</h1>
      <div className="a-head__sub">{subtitle}</div>
    </div>
  )
}
