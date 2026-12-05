import { useState, useEffect, type ReactNode } from 'react'
import { ROUTES } from '../../constants/routes'
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'

import { DashboardRoutes } from './DashboardRoutes'
import { DashboardThemeProvider } from './DashboardThemeProvider'
import { PfaShell } from './shell/PfaShell'
import { IS_DARK_SKIN } from './dashboardSkin'
import { Loading } from './pfa-ui'
import { PfaFiscalProfileProvider } from '../../shared/fiscal-profile'

import { authService } from '../../services/auth.service'
import { userService } from '../../services/user.service'
import { stripeService, type SubscriptionPaymentRetry, type SubscriptionResponse } from '../../services/stripe.service'
import { PaymentRetryBanner } from './PaymentRetryBanner'
import { OpenBankingDecision } from './OpenBankingDecision'
import { canAccessDashboard, resolveClientPath } from '../../utils/clientOnboarding'
import { useRecurringDocumentationReminder } from '../../hooks/useRecurringDocumentationReminder'
import { LEGACY_SECTION_ROUTES, PFA_PATHS } from '../../config/pfaNavigation'
import { DEFAULT_PLAN_ACCESS, PlanAccessContext, planAccessOf, type PlanAccess } from './planAccess'
import { IS_NATIVE_APP, nativeUnavailablePath } from '../../native/platform'


/**
 * Traduce adresele dinaintea rutării reale. Se aplică doar pe rădăcina dashboard-ului,
 * singurul loc unde ajungeau vechile linkuri.
 *
 * Două categorii, ambele încă în circulație:
 *  - `?section=<id>` — linkuri plecate în notificări push, e-mailuri și redirect-uri Stripe;
 *  - callback-ul bancar al providerilor vechi (`?ref=`, `?state=&code=`). Providerul actual nu
 *    redirecționează înapoi la noi, deci nu mai apar callback-uri noi — dar linkuri vechi pot
 *    exista încă în e-mailuri, iar ele trebuie să aterizeze pe pagina de cont bancar, nu în gol.
 */
function resolveLegacyTarget(pathname: string, params: URLSearchParams): string | null {
  if (pathname !== PFA_PATHS.home) return null

  const section = params.get('section')
  if (section) {
    const target = LEGACY_SECTION_ROUTES[section] ?? PFA_PATHS.home
    const rest = new URLSearchParams(params)
    rest.delete('section')
    const query = rest.toString()
    return query ? `${target}?${query}` : target
  }

  const isBankCallback = params.has('ref') || (params.has('state') && (params.has('code') || params.has('error')))
  if (isBankCallback) {
    return `${PFA_PATHS.bankAccount}?${params.toString()}`
  }

  return null
}

/**
 * Tema închisă sau deschisă îmbracă tot dashboardul, inclusiv ecranul de așteptare și decizia
 * Open Banking: altfel acestea ar clipi în alb înaintea unui dashboard negru.
 */
export default function DashboardPage() {
  return (
    <DashboardThemeProvider>
      <PfaRoot>
        <DashboardPageContent />
      </PfaRoot>
    </DashboardThemeProvider>
  )
}

/** Rădăcina kitului PFA: variabilele de temă și fontul ajung la tot ce e dedesubt, inclusiv în portaluri. */
function PfaRoot({ children }: { children: ReactNode }) {
  return (
    <div className="p-root" data-theme={IS_DARK_SKIN ? 'dark' : 'light'} style={{ minHeight: '100dvh' }}>
      {children}
    </div>
  )
}

const PLAN_LABEL: Record<string, string> = { pfalone: 'PFAlone', 'pfa-full': 'PFA Full' }

function DashboardPageContent() {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const [pfaRegistrationId, setPfaRegistrationId] = useState<string | null>(null)
  const [planAccess, setPlanAccess] = useState<PlanAccess>(DEFAULT_PLAN_ACCESS)
  // PFAlone la finalul lunii gratuite de Open Banking: abonamentul, ca ecranul de decizie să-l știe.
  const [openBankingDecision, setOpenBankingDecision] = useState<SubscriptionResponse | null>(null)
  // Reînnoirea n-a trecut: bannerul cu motivul și cu plata manuală, deasupra oricărei pagini.
  const [paymentRetry, setPaymentRetry] = useState<SubscriptionPaymentRetry | null>(null)

  // PFA approval gate
  const [pfaStatus, setPfaStatus] = useState<string | null | 'loading'>('loading')

  useRecurringDocumentationReminder(pfaStatus === 'Approved')

  useEffect(() => {
    // Dashboardul este accesibil doar după onboarding complet + abonament activ;
    // altfel userul e trimis înapoi în fluxul de onboarding/plată.
    // Excepție: întoarcerea din checkout (?subscribed=1) — webhookul Stripe poate întârzia.
    const returnParams = new URLSearchParams(window.location.search)
    const returnedFromCheckout = returnParams.get('subscribed') === '1'
    const boot = async () => {
      try {
        const [summary, sub, sessionPaid] = await Promise.all([
          userService.getDashboardSummary(),
          stripeService.getSubscriptionStatus(),
          // Parametrul singur nu dovedește nimic: toleranța se dă doar pe o sesiune Stripe plătită.
          returnedFromCheckout ? stripeService.isSessionPaid(returnParams.get('session_id')) : Promise.resolve(false),
        ])
        const justSubscribed = returnedFromCheckout && sessionPaid
        // Fail-closed: panelul se arată DOAR cu PFA aprobat + secțiunile de onboarding
        // validate + abonament activ. ?subscribed=1 (întoarcerea din checkout) tolerează
        // doar webhookul Stripe întârziat al abonamentului — nu și onboardingul nevalidat.
        const allowed =
          summary.pfaStatus === 'Approved' &&
          sub?.onboardingSectionsValidated === true &&
          (justSubscribed || canAccessDashboard(sub))
        if (!allowed) {
          // În aplicație nu există onboarding sau plată spre care să trimitem.
          navigate(IS_NATIVE_APP ? '/app' : resolveClientPath(sub), { replace: true })
          return
        }
        setPlanAccess(planAccessOf(sub))
        setPaymentRetry(sub?.paymentRetry ?? null)
        // Întoarcerea din plata opțiunii: webhookul poate întârzia, deci nu întrebăm din nou.
        // În aplicația mobilă nu se plătește nimic, deci nici nu blocăm acolo.
        const justPaidOpenBanking = new URLSearchParams(window.location.search).get('open_banking') === '1'
        setOpenBankingDecision(sub?.openBankingDecisionDue && !justPaidOpenBanking && !IS_NATIVE_APP ? sub : null)
        setPfaStatus(summary.pfaStatus)
        setPfaRegistrationId(summary.pfaRegistrationId ?? null)
      } catch {
        // Fail-closed: dacă nu putem verifica dreptul de acces, nu arătăm panelul.
        navigate(IS_NATIVE_APP ? nativeUnavailablePath('eroare') : '/onboarding', { replace: true })
      }
    }
    void boot()
  }, [navigate])

  const handleLogout = async () => {
    await authService.logout()
    navigate(ROUTES.login, { replace: true })
  }

  // Înainte de orice randare: adresele vechi ajung pe ruta nouă, fără să treacă prin Acasă.
  const legacyTarget = resolveLegacyTarget(location.pathname, searchParams)
  if (legacyTarget) {
    return <Navigate to={legacyTarget} replace />
  }

  if (openBankingDecision) {
    return (
      <OpenBankingDecision
        subscription={openBankingDecision}
        onDeclined={() => {
          setOpenBankingDecision(null)
          setPlanAccess((access) => ({ ...access, includesOpenBanking: false }))
        }}
      />
    )
  }

  // Show spinner while checking PFA status
  if (pfaStatus === 'loading') {
    return (
      <div style={{ height: '100dvh', display: 'grid', placeItems: 'center' }}>
        <Loading />
      </div>
    )
  }

  return (
    <PlanAccessContext.Provider value={planAccess}>
      <PfaShell
        onLogout={handleLogout}
        managesOwnBooks={planAccess.managesOwnBooks}
        planName={planAccess.plan ? PLAN_LABEL[planAccess.plan] : null}
        banner={paymentRetry && <PaymentRetryBanner retry={paymentRetry} />}
      >
        <PfaFiscalProfileProvider>
          <DashboardRoutes pfaRegistrationId={pfaRegistrationId} />
        </PfaFiscalProfileProvider>
      </PfaShell>
    </PlanAccessContext.Provider>
  )
}
