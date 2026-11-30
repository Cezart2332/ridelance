import { Suspense } from 'react'
import { lazyWithRetry } from './utils/lazyWithRetry'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useReloadOnNewVersion } from './utils/appVersion'
import { ScrollToTop } from './components/layout/ScrollToTop'
import { RouteFallback } from './components/common/RouteFallback'
import { ErrorBoundary } from './components/common/ErrorBoundary'

// Auth (kept eager — small, needed immediately on /autentificare)
import LoginPage from './components/auth/LoginPage'
import RegisterPage from './components/auth/RegisterPage'
import VerifyEmailPage from './components/auth/VerifyEmailPage'
import ForgotPasswordPage from './components/auth/ForgotPasswordPage'
import StaffInvitationPage from './components/auth/StaffInvitationPage'
import { ROUTES } from './constants/routes'
import RegistrationSuccessPage from './components/auth/RegistrationSuccessPage'
import SubscriptionSelectPage from './components/auth/SubscriptionSelectPage'
import ProtectedRoute from './components/auth/ProtectedRoute'
import { RoleAreaGate } from './components/auth/RoleAreaGate'
import { FleetAccessGate } from './components/onboarding/fleet/FleetAccessGate'
import RoleRedirect from './components/auth/RoleRedirect'
import { SRL_ROOT } from './config/srlNavigation'
import { SkinBoundary } from './components/dashboard/SkinBoundary'
import { PrivateAreaRobots } from './seo/PrivateAreaRobots'
import { StaleHeadReset } from './seo/StaleHeadReset'
import { DocumentViewerHost } from './components/common/documentViewerHost'
import { CookieBanner } from './components/cookies/CookieBanner'
import { SignDocumentPage } from './pages/SignDocumentPage'
import { OwnerConsentPage } from './pages/OwnerConsentPage'
import { IS_NATIVE_APP } from './native/platform'
import { NativeApp } from './native/NativeApp'

/**
 * Ruta de dinainte de mutarea dashboard-ului SRL sub `/app`. Păstrează query string-ul:
 * sesiunile Stripe create înainte de mutare se întorc pe `/poster?car_paid=1&...`, iar un
 * `Navigate` simplu ar fi tăiat exact partea care spune ce s-a întâmplat.
 */
function LegacySrlRedirect() {
  const { search, hash } = useLocation()
  return <Navigate to={`${SRL_ROOT}${search}${hash}`} replace />
}

// Dashboards & marketing shell — lazy-loaded to split the production bundle
const DashboardPage = lazyWithRetry(() => import('./components/dashboard/DashboardPage'))
const DashboardDemoPage = lazyWithRetry(() => import('./components/dashboard-demo/DashboardDemoPage'))
const AdminDashboard = lazyWithRetry(() =>
  import('./pages/AdminDashboard').then((m) => ({ default: m.AdminDashboard })),
)
const ContabilDashboard = lazyWithRetry(() =>
  import('./pages/ContabilDashboard').then((m) => ({ default: m.ContabilDashboard })),
)
const CarPosterDashboard = lazyWithRetry(() =>
  import('./pages/CarPosterDashboard').then((m) => ({ default: m.CarPosterDashboard })),
)
const AppLayout = lazyWithRetry(() =>
  import('./components/layout/AppLayout').then((m) => ({ default: m.AppLayout })),
)
const CheckoutPage = lazyWithRetry(() => import('./pages/CheckoutPage'))
const BankReturnPage = lazyWithRetry(() => import('./pages/BankReturnPage'))
const NotificationOpenPage = lazyWithRetry(() => import('./components/notifications/NotificationOpenPage'))

// Onboarding (fără acces la panel până la validarea completă)
const FleetOnboardingPage = lazyWithRetry(() => import('./components/onboarding/fleet/FleetOnboardingPage'))
const OnboardingShell = lazyWithRetry(() => import('./components/onboarding/OnboardingShell'))
const OnboardingRedirect = lazyWithRetry(() =>
  import('./components/onboarding/OnboardingShell').then((m) => ({ default: m.OnboardingRedirect })),
)
const OnboardingPfaPage = lazyWithRetry(() => import('./components/onboarding/OnboardingPfaPage'))
const OnboardingEligibilityPage = lazyWithRetry(() => import('./components/onboarding/OnboardingEligibilityPage'))
const CompanyFormationPersonalDataPage = lazyWithRetry(
  () => import('./components/onboarding/companyFormation/CompanyFormationPersonalDataPage'),
)
const CompanyFormationOfficePage = lazyWithRetry(
  () => import('./components/onboarding/companyFormation/CompanyFormationOfficePage'),
)
const CompanyFormationConsentPage = lazyWithRetry(
  () => import('./components/onboarding/companyFormation/CompanyFormationConsentPage'),
)
const OnboardingStep2Page = lazyWithRetry(() => import('./components/onboarding/OnboardingStep2Page'))
const OnboardingArrFleetPage = lazyWithRetry(() => import('./components/onboarding/OnboardingArrFleetPage'))
const OnboardingDonePage = lazyWithRetry(() => import('./components/onboarding/OnboardingDonePage'))
const OnboardingSubscriptionsPage = lazyWithRetry(
  () => import('./components/onboarding/OnboardingSubscriptionsPage'),
)

// Debug-ul modulului de contabilitate (spec F0): doar în dev, eliminat din bundle-ul de producție.
const AccountingDebugPage = import.meta.env.DEV
  ? lazyWithRetry(() => import('./shared/accounting/debug/AccountingDevShell'))
  : null

/** După un deploy nou, pagina se reîncarcă la navigare, nu la un clic oarecare (`utils/appVersion`). */
function ReloadOnNewVersion() {
  useReloadOnNewVersion()
  return null
}

function App() {
  // Aplicația mobilă: doar autentificarea și dashboardurile PFA/SRL (vezi `native/platform.ts`).
  if (IS_NATIVE_APP) return <NativeApp />

  return (
    <>
      <ScrollToTop />
      <SkinBoundary />
      <PrivateAreaRobots />
      <StaleHeadReset />
      <ReloadOnNewVersion />
      {/* Suprapunere unică pentru vizualizarea documentelor, apelabilă din orice pagină. */}
      <DocumentViewerHost />
      <CookieBanner />
      <ErrorBoundary>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          {/* ── Public auth pages ── */}
          <Route path={ROUTES.login} element={<LoginPage />} />
          <Route path={ROUTES.register} element={<RegisterPage />} />
          {/* Singura ramificație reală dinainte de crearea contului: rolul `CarPoster`. */}
          <Route path={ROUTES.registerCarPoster} element={<RegisterPage role="CarPoster" />} />
          <Route path={ROUTES.verifyEmail} element={<VerifyEmailPage />} />
          {/* Semnarea din email. Fără `ProtectedRoute`: cine semnează n-are cont. */}
          <Route path={ROUTES.signDocument} element={<SignDocumentPage />} />
          <Route path={ROUTES.ownerConsent} element={<OwnerConsentPage />} />
          <Route path={ROUTES.forgotPassword} element={<ForgotPasswordPage />} />
          <Route path="/invitatie/:token" element={<StaffInvitationPage />} />
          <Route path="/auth" element={<Navigate to={ROUTES.login} replace />} />
          <Route path="/inregistrare/pfa" element={<Navigate to="/onboarding/pfa" replace />} />
          <Route path="/inregistrare/abonament" element={<SubscriptionSelectPage />} />
          <Route path="/inregistrare/succes" element={<RegistrationSuccessPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/banca/retur" element={<BankReturnPage />} />

          {/* ── Protected routes ── */}
          <Route element={<ProtectedRoute />}>
            <Route path="/app/notificari/:id" element={<NotificationOpenPage />} />
            <Route path="/onboarding-srl" element={<RoleAreaGate><FleetOnboardingPage /></RoleAreaGate>} />
            <Route path="/app" element={<RoleRedirect />} />
            {/* Un singur shell pentru toți cei 6 pași: rail-ul, datele și poll-ul trăiesc aici,
                deci schimbarea pasului nu remontează nimic. */}
            <Route path="/onboarding" element={<RoleAreaGate><OnboardingShell /></RoleAreaGate>}>
              <Route index element={<OnboardingRedirect />} />
              <Route path="eligibility" element={<OnboardingEligibilityPage />} />
              <Route path="pfa" element={<OnboardingPfaPage />} />
              {/* Ramura „Nu am PFA": dosarul de înființare, pe trei etape. */}
              <Route path="pfa/date-personale" element={<CompanyFormationPersonalDataPage />} />
              <Route path="pfa/sediu" element={<CompanyFormationOfficePage />} />
              <Route path="pfa/consimtamant" element={<CompanyFormationConsentPage />} />
              <Route path="step2" element={<OnboardingStep2Page />} />
              <Route path="arr-fleet" element={<OnboardingArrFleetPage />} />
              {/* Fostele pagini ARR, Uber & Bolt și Vehicul: linkurile vechi duc la pasul care le-a înlocuit. */}
              <Route path="arr" element={<Navigate to="/onboarding/arr-fleet" replace />} />
              <Route path="platforms" element={<Navigate to="/onboarding/arr-fleet" replace />} />
              <Route path="vehicle" element={<Navigate to="/onboarding/arr-fleet" replace />} />
              {/* Anunțată în rail cu lacăt; conținutul se definește separat. */}
              <Route path="finalizat" element={<OnboardingDonePage />} />
              <Route path="abonamente" element={<OnboardingSubscriptionsPage />} />
              {/* Rutele vechi pe secțiuni au dispărut — un singur onboarding, pe cei 6 pași. */}
              <Route path="sections/*" element={<Navigate to="/onboarding" replace />} />
            </Route>
            <Route path="/app/dashboard/*" element={<RoleAreaGate><DashboardPage /></RoleAreaGate>} />
            <Route path="/contabil/*" element={<RoleAreaGate><ContabilDashboard /></RoleAreaGate>} />
            <Route path="/admin/*" element={<RoleAreaGate><AdminDashboard /></RoleAreaGate>} />
            <Route path={`${SRL_ROOT}/*`} element={<RoleAreaGate><FleetAccessGate><CarPosterDashboard /></FleetAccessGate></RoleAreaGate>} />
            <Route path="/poster/*" element={<LegacySrlRedirect />} />
          </Route>

          {AccountingDebugPage && <Route path="/dev/contabilitate" element={<AccountingDebugPage />} />}
          <Route path="/demo/*" element={<DashboardDemoPage />} />
          <Route path="/*" element={<AppLayout />} />
        </Routes>
      </Suspense>
      </ErrorBoundary>
    </>
  )
}

export default App
