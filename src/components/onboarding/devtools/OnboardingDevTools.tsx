import { useOnboarding } from '../useOnboarding'
import OnboardingDevPanel from './OnboardingDevPanel'

/**
 * Punctul unic de intrare al uneltelor de dezvoltare. Panoul se randează ori de câte ori serverul
 * spune `devToolsEnabled`. Bannerul e legat de starea dosarului, nu de panou: o sesiune atinsă de
 * unelte rămâne în sandbox și după ce panoul e închis.
 */
export function OnboardingDevTools() {
  const { state } = useOnboarding()

  return (
    <div>
      {state?.isDevSession && (
        <div role="status" className="o-devbar">
          MOD DEV — date de test, integrările externe sunt simulate
        </div>
      )}
      <OnboardingDevPanel />
    </div>
  )
}
