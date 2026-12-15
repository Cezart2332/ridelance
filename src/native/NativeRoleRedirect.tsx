import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { Spinner } from '../components/dashboard/pfa-ui'

import { SRL_ROOT } from '../config/srlNavigation'
import { ROUTES } from '../constants/routes'
import { stripeService, type SubscriptionResponse } from '../services/stripe.service'
import { useAppSelector } from '../store/hooks'
import { resolveClientPath } from '../utils/clientOnboarding'
import { nativeUnavailablePath } from './platform'

/**
 * `RoleRedirect`, pentru aplicație: clientul ajunge, ca pe site, în înrolare, la abonament sau în
 * dashboard. Conturile de admin și contabil n-au zonă în aplicație și primesc ecranul explicativ.
 */
export function NativeRoleRedirect() {
  const role = useAppSelector((s) => s.auth.role)
  const [sub, setSub] = useState<SubscriptionResponse | null | undefined>(undefined)

  useEffect(() => {
    if (role !== 'Client') return
    stripeService
      .getSubscriptionStatus()
      .then(setSub)
      .catch(() => setSub(null))
  }, [role])

  if (role === 'CarPoster') return <Navigate to={SRL_ROOT} replace />
  if (role === 'Admin' || role === 'Contabil') return <Navigate to={nativeUnavailablePath('rol')} replace />
  if (role !== 'Client') return <Navigate to={ROUTES.login} replace />

  if (sub === undefined) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <Spinner size="lg" />
      </div>
    )
  }

  // Ca pe site: înrolarea, alegerea abonamentului sau dashboardul, după starea contului.
  return <Navigate to={resolveClientPath(sub)} replace />
}
