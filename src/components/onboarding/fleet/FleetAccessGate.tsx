import { useEffect, useState, type ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { fleetOnboardingService } from '../../../services/fleetOnboarding.service'
import { useAppSelector } from '../../../store/hooks'
import { IS_NATIVE_APP, nativeUnavailablePath } from '../../../native/platform'
import { AuthAlert, AuthButton, PageSpinner } from '../../auth/shell/authUi'

export function FleetAccessGate({ children }: { children: ReactNode }) {
  const role = useAppSelector((s) => s.auth.role)
  const [allowed, setAllowed] = useState<boolean | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let cancelled = false
    fleetOnboardingService
      .get()
      .then((s) => {
        if (!cancelled) setAllowed(s.dashboardAllowed)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [])
  if (role !== 'CarPoster') return <Navigate to="/app" replace />
  if (failed)
    return (
      <div style={{ padding: 32, maxWidth: 480 }}>
        <AuthAlert severity="error">Nu am putut verifica accesul.</AuthAlert>
        <AuthButton variant="text" onClick={() => window.location.reload()} className="a-mt-sm">
          Reîncearcă
        </AuthButton>
      </div>
    )
  if (allowed === null) return <PageSpinner />
  // Configurarea contului SRL nu se face din aplicația mobilă.
  return allowed ? children : <Navigate to={IS_NATIVE_APP ? nativeUnavailablePath('srl') : '/onboarding-srl'} replace />
}
