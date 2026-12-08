import { LuCheck, LuHourglass, LuLock, LuCircleAlert } from 'react-icons/lu'

import type { StepViewState } from '../stepModel'

/**
 * Indexul pasului, care devine iconiță de status când pasul are ceva de spus.
 *
 * Numărul e forma implicită: e ancora pe care userul o folosește ca să se orienteze („sunt la 3
 * din 6"). Se înlocuiește doar când starea contrazice numărul — finalizat, în verificare, respins,
 * blocat. Cifrele sunt scrise `01`…`06`, ca lățimea rândurilor să nu salte.
 */
export function StepStatusIcon({
  state,
  order,
  size = 28,
}: {
  state: StepViewState
  order: number
  /** Păstrat pentru compatibilitatea apelanților; animația de „se descheie" a fost scoasă. */
  unchecking?: boolean
  size?: number
}) {
  const icon = () => {
    switch (state) {
      case 'locked':
        return <LuLock aria-hidden />
      case 'pending_review':
        return <LuHourglass aria-hidden />
      case 'rejected':
        return <LuCircleAlert aria-hidden />
      case 'approved':
        return <LuCheck aria-hidden />
      default:
        return <span className="o-num">{String(order + 1).padStart(2, '0')}</span>
    }
  }

  return (
    <span className={`o-stepicon o-stepicon--${state}`} style={{ width: size, height: size }}>
      {icon()}
    </span>
  )
}
