import { Suspense, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { App as CapacitorApp } from '@capacitor/app'
import { SystemBars, SystemBarsStyle } from '@capacitor/core'

import LoginPage from '../components/auth/LoginPage'
import RegisterPage from '../components/auth/RegisterPage'
import VerifyEmailPage from '../components/auth/VerifyEmailPage'
import ForgotPasswordPage from '../components/auth/ForgotPasswordPage'
import RegistrationSuccessPage from '../components/auth/RegistrationSuccessPage'
import SubscriptionSelectPage from '../components/auth/SubscriptionSelectPage'
import ProtectedRoute from '../components/auth/ProtectedRoute'
import { FleetAccessGate } from '../components/onboarding/fleet/FleetAccessGate'
import { RoleAreaGate } from '../components/auth/RoleAreaGate'
import { ErrorBoundary } from '../components/common/ErrorBoundary'
import { RouteFallback } from '../components/common/RouteFallback'
import { DocumentViewerHost } from '../components/common/documentViewerHost'
import { ScrollToTop } from '../components/layout/ScrollToTop'
import { SRL_ROOT } from '../config/srlNavigation'
import { ROUTES } from '../constants/routes'
import { lazyWithRetry } from '../utils/lazyWithRetry'
import { NativeCurtain } from './launch/NativeCurtain'
import { isAuthPath } from './launch/launchRoutes'
import { useCurtainPhase } from './launch/curtainStore'
import { NativeRoleRedirect } from './NativeRoleRedirect'
import { useNativeExternalLinks } from './nativeLinks'
import { NativeUnavailablePage } from './NativeUnavailablePage'
import { NATIVE_UNAVAILABLE_PATH } from './platform'

const DashboardPage = lazyWithRetry(() => import('../components/dashboard/DashboardPage'))
const CarPosterDashboard = lazyWithRetry(() =>
  import('../pages/CarPosterDashboard').then((m) => ({ default: m.CarPosterDashboard })),
)
const NotificationOpenPage = lazyWithRetry(() => import('../components/notifications/NotificationOpenPage'))
const CheckoutPage = lazyWithRetry(() => import('../pages/CheckoutPage'))

// Înrolarea, aceleași pagini ca pe site.
const FleetOnboardingPage = lazyWithRetry(() => import('../components/onboarding/fleet/FleetOnboardingPage'))
const OnboardingShell = lazyWithRetry(() => import('../components/onboarding/OnboardingShell'))
const OnboardingRedirect = lazyWithRetry(() =>
  import('../components/onboarding/OnboardingShell').then((m) => ({ default: m.OnboardingRedirect })),
)
const OnboardingPfaPage = lazyWithRetry(() => import('../components/onboarding/OnboardingPfaPage'))
const OnboardingEligibilityPage = lazyWithRetry(() => import('../components/onboarding/OnboardingEligibilityPage'))
const CompanyFormationPersonalDataPage = lazyWithRetry(
  () => import('../components/onboarding/companyFormation/CompanyFormationPersonalDataPage'),
)
const CompanyFormationOfficePage = lazyWithRetry(
  () => import('../components/onboarding/companyFormation/CompanyFormationOfficePage'),
)
const CompanyFormationConsentPage = lazyWithRetry(
  () => import('../components/onboarding/companyFormation/CompanyFormationConsentPage'),
)
const OnboardingStep2Page = lazyWithRetry(() => import('../components/onboarding/OnboardingStep2Page'))
const OnboardingArrFleetPage = lazyWithRetry(() => import('../components/onboarding/OnboardingArrFleetPage'))
const OnboardingDonePage = lazyWithRetry(() => import('../components/onboarding/OnboardingDonePage'))
const OnboardingSubscriptionsPage = lazyWithRetry(() => import('../components/onboarding/OnboardingSubscriptionsPage'))

/**
 * Rutele aplicației mobile: contul nou (înregistrare, confirmare, abonament, plată), înrolarea și
 * dashboardurile PFA și SRL. Fără site-ul public și fără zonele de admin și contabil; paginile
 * publice (termeni, politici) se deschid în browser — vezi `nativeLinks.ts`.
 *
 * Orice adresă necunoscută ajunge la `/app`, care alege pagina după rol și starea contului.
 */
export function NativeApp() {
  useNativeShell()
  useNativeExternalLinks()

  return (
    <>
      <ScrollToTop />
      <DocumentViewerHost />
      <NativeCurtain />
      <ErrorBoundary>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path={ROUTES.login} element={<LoginPage />} />
          <Route path={ROUTES.register} element={<RegisterPage />} />
          <Route path={ROUTES.registerCarPoster} element={<RegisterPage role="CarPoster" />} />
          <Route path={ROUTES.verifyEmail} element={<VerifyEmailPage />} />
          <Route path={ROUTES.forgotPassword} element={<ForgotPasswordPage />} />
          <Route path="/inregistrare/pfa" element={<Navigate to="/onboarding/pfa" replace />} />
          <Route path="/inregistrare/abonament" element={<SubscriptionSelectPage />} />
          <Route path="/inregistrare/succes" element={<RegistrationSuccessPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />

          <Route element={<ProtectedRoute />}>
            <Route path="/onboarding-srl" element={<RoleAreaGate><FleetOnboardingPage /></RoleAreaGate>} />
            <Route path="/onboarding" element={<RoleAreaGate><OnboardingShell /></RoleAreaGate>}>
              <Route index element={<OnboardingRedirect />} />
              <Route path="eligibility" element={<OnboardingEligibilityPage />} />
              <Route path="pfa" element={<OnboardingPfaPage />} />
              <Route path="pfa/date-personale" element={<CompanyFormationPersonalDataPage />} />
              <Route path="pfa/sediu" element={<CompanyFormationOfficePage />} />
              <Route path="pfa/consimtamant" element={<CompanyFormationConsentPage />} />
              <Route path="step2" element={<OnboardingStep2Page />} />
              <Route path="arr-fleet" element={<OnboardingArrFleetPage />} />
              <Route path="arr" element={<Navigate to="/onboarding/arr-fleet" replace />} />
              <Route path="platforms" element={<Navigate to="/onboarding/arr-fleet" replace />} />
              <Route path="vehicle" element={<Navigate to="/onboarding/arr-fleet" replace />} />
              <Route path="finalizat" element={<OnboardingDonePage />} />
              <Route path="abonamente" element={<OnboardingSubscriptionsPage />} />
              <Route path="sections/*" element={<Navigate to="/onboarding" replace />} />
            </Route>
            <Route path="/app" element={<NativeRoleRedirect />} />
            <Route path={NATIVE_UNAVAILABLE_PATH} element={<NativeUnavailablePage />} />
            <Route path="/app/notificari/:id" element={<NotificationOpenPage />} />
            <Route path="/app/dashboard/*" element={<RoleAreaGate><DashboardPage /></RoleAreaGate>} />
            <Route
              path={`${SRL_ROOT}/*`}
              element={
                <RoleAreaGate>
                  <FleetAccessGate>
                    <CarPosterDashboard />
                  </FleetAccessGate>
                </RoleAreaGate>
              }
            />
          </Route>

          <Route path="*" element={<Navigate to="/app" replace />} />
        </Routes>
      </Suspense>
      </ErrorBoundary>
    </>
  )
}

/**
 * Ce ține de telefon, nu de pagini: butonul „Înapoi” de pe Android și culoarea barei de sus.
 *
 * Fără handler, „Înapoi” închidea aplicația de pe orice ecran. Acum merge înapoi prin istoric și
 * închide aplicația doar când nu mai are unde.
 */
function useNativeShell() {
  const phase = useCurtainPhase()
  const { pathname } = useLocation()
  // Cortina și antetul login-ului sunt închise la culoare: bara de sus trece pe text deschis, iar
  // fundalul paginii (cel care se vede și în spatele barei de sus pe iPhone) se închide și el.
  const dark = phase !== 'hidden' || isAuthPath(pathname)

  useEffect(() => {
    document.documentElement.dataset.surface = dark ? 'dark' : 'light'
    // În browser (dev, teste) pluginul poate arunca pe loc, nu doar respinge promisiunea.
    try {
      void SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => undefined)
    } catch {
      // Fără bară de sistem de colorat.
    }
  }, [dark])

  useEffect(() => {
    const listener = CapacitorApp.addListener('backButton', ({ canGoBack }) => {
      if (canGoBack) {
        window.history.back()
      } else {
        void CapacitorApp.exitApp()
      }
    })

    return () => {
      void listener.then((handle) => handle.remove())
    }
  }, [])
}
