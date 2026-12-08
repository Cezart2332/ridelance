import { useState } from 'react'
import { ROUTES } from '../../constants/routes'
import { useNavigate } from 'react-router-dom'
import { LuShieldCheck } from 'react-icons/lu'

import { useAppSelector } from '../../store/hooks'
import { authService } from '../../services/auth.service'
import './shell/auth.css'

/**
 * Floating warning shown while an admin is viewing another user's account.
 * Offers a one-click way back to the admin dashboard.
 */
export function ImpersonationBanner() {
  const impersonation = useAppSelector((s) => s.auth.impersonation)
  const navigate = useNavigate()
  const [returning, setReturning] = useState(false)

  if (!impersonation) return null

  const handleReturn = async () => {
    setReturning(true)
    try {
      await authService.stopImpersonation()
      navigate('/admin', { replace: true })
    } catch {
      // The admin refresh cookie is gone — fall back to a clean login.
      await authService.logout()
      navigate(ROUTES.login, { replace: true })
    } finally {
      setReturning(false)
    }
  }

  return (
    <div role="alert" className="a-imp">
      <span className="a-imp__icon">
        <LuShieldCheck aria-hidden />
      </span>
      <p className="a-imp__text">
        Ești conectat ca admin și vizualizezi contul „{impersonation.targetName}”.
        Orice modificare se face în numele acestui utilizator.
      </p>
      <button type="button" onClick={handleReturn} disabled={returning} className="a-imp__btn">
        {returning ? <span className="a-spin" style={{ width: 16, height: 16 }} aria-label="Se revine" /> : 'Revino la admin'}
      </button>
    </div>
  )
}
