import { AuthLink } from './authUi'

interface AuthSwitchLinkProps {
  prompt: string
  linkLabel: string
  to: string
}

/** „Ai deja un cont? Autentifică-te" — rândul de sub titlu care duce pe celălalt formular. */
export function AuthSwitchLink({ prompt, linkLabel, to }: AuthSwitchLinkProps) {
  return (
    <>
      {prompt}{' '}
      <AuthLink to={to} className="a-link--underline">
        {linkLabel}
      </AuthLink>
    </>
  )
}
