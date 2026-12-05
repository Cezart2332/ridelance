import { Navigate, Route, Routes } from 'react-router-dom'

import { AccountantChatTab } from './sections/AccountantChatTab'
import { ExpensesPage } from './sections/accounting/ExpensesPage'
import { FinancialOverviewPage } from './sections/accounting/FinancialOverviewPage'
import { RegistersPage } from './sections/accounting/RegistersPage'
import { usePlanAccess } from './planAccess'
import { AnafMessagesPage } from './sections/accounting/AnafMessagesPage'
import { CashRegisterPage } from './sections/accounting/cashRegister/CashRegisterPage'
import { TransactionsPage } from './sections/accounting/TransactionsPage'
import { TaxesHub } from './sections/accounting/taxes/TaxesHub'
import { DocumentsPage } from './sections/documents/DocumentsPage'
import { ConnectionsPage } from './sections/connections/ConnectionsPage'
import { HomeDashboardView } from './sections/HomeDashboardView'
import { BenefitsPage } from './sections/services/BenefitsPage'
import { CarDetailPage } from './sections/services/CarDetailPage'
import { CarsPage } from './sections/services/CarsPage'
import { IndividualServicesPage } from './sections/services/IndividualServicesPage'
import { InsurancePage } from './sections/services/InsurancePage'
import { ReferralsPage } from './sections/services/ReferralsPage'
import { SubscriptionPage } from './sections/services/SubscriptionPage'
import { ProfilePage } from './sections/profile/kit/ProfilePage'
import { SupportPage } from './sections/support/SupportPage'
import { RideInvoicesPage } from './invoices/RideInvoicesPage'
import { useSectionNavigate } from './useSectionNavigate'
import { PFA_PATHS } from '../../config/pfaNavigation'
import { ErrorPage } from '../common/ErrorPage'
import { IS_NATIVE_APP } from '../../native/platform'

type DashboardRoutesProps = {
  pfaRegistrationId: string | null
}

/**
 * Tabelul de rute al dashboard-ului PFA. Căile vin exclusiv din `PFA_PATHS`, ca sidebar-ul
 * și rutarea să nu poată diverge — un slug schimbat într-un singur loc mută și meniul, și ruta.
 *
 * Rutele de categorie nu au pagină proprie: trimit la primul copil, cum cere spec-ul §5.2.
 */
export function DashboardRoutes({ pfaRegistrationId }: DashboardRoutesProps) {
  const navigateToSection = useSectionNavigate()
  const { managesOwnBooks } = usePlanAccess()

  // Rutele se declară relativ la `/app/dashboard/*`, splat-ul din App.tsx.
  const rel = (path: string) => path.slice(`${PFA_PATHS.home}/`.length)

  return (
    <Routes>
      <Route index element={<HomeDashboardView onNavigate={navigateToSection} />} />

      {/* ── Contabilitate ── */}
      <Route path={rel(PFA_PATHS.accounting)} element={<Navigate to={PFA_PATHS.financialOverview} replace />} />
      <Route path={rel(PFA_PATHS.financialOverview)} element={<FinancialOverviewPage />} />
      <Route path={rel(PFA_PATHS.transactions)} element={<TransactionsPage />} />
      {/* Registrele și generatorul sunt ale PFAlone; la PFA Full le ține contabilul. */}
      <Route path={rel(PFA_PATHS.registers)} element={managesOwnBooks ? <RegistersPage /> : <Navigate to={PFA_PATHS.home} replace />} />
      <Route path={rel(PFA_PATHS.ownDeclarations)} element={<TaxesHub tab="declarations" />} />
      <Route path={rel(PFA_PATHS.anaf)} element={<AnafMessagesPage />} />
      <Route path={rel(PFA_PATHS.expenses)} element={<ExpensesPage pfaRegistrationId={pfaRegistrationId} />} />
      <Route path={rel(PFA_PATHS.taxes)} element={<TaxesHub tab="estimates" />} />
      <Route path={rel(PFA_PATHS.fiscalProfile)} element={<TaxesHub tab="profile" />} />
      <Route path={rel(PFA_PATHS.bankAccount)} element={<ConnectionsPage tab="bank" />} />
      {/* Construită o singură dată, folosită de ambele dashboard-uri (spec §3.3.1). */}
      <Route path={rel(PFA_PATHS.invoices)} element={<RideInvoicesPage />} />
      <Route path={rel(PFA_PATHS.cashRegister)} element={<CashRegisterPage />} />
      <Route path={rel(PFA_PATHS.accountantChat)} element={managesOwnBooks ? <Navigate to={PFA_PATHS.support} replace /> : <AccountantChatTab />} />

      {/* ── Documente ── */}
      <Route path={rel(PFA_PATHS.documents)} element={<DocumentsPage tab="all" />} />
      <Route path={rel(PFA_PATHS.docsPersonal)} element={<DocumentsPage tab="personal" />} />
      <Route path={rel(PFA_PATHS.docsPfa)} element={<DocumentsPage tab="pfa" />} />
      <Route path={rel(PFA_PATHS.docsVehicle)} element={<DocumentsPage tab="vehicle" />} />
      <Route path={rel(PFA_PATHS.docsTransport)} element={<DocumentsPage tab="transport" />} />
      <Route path={rel(PFA_PATHS.docsRecurring)} element={<DocumentsPage tab="monthly" />} />

      {/* ── Conexiuni ── */}
      <Route path={rel(PFA_PATHS.connections)} element={<Navigate to={PFA_PATHS.connBolt} replace />} />
      <Route path={rel(PFA_PATHS.connBolt)} element={<ConnectionsPage tab="bolt" />} />
      <Route path={rel(PFA_PATHS.connUber)} element={<ConnectionsPage tab="uber" />} />
      {/* Conexiunea Oblio nu mai există: facturile curselor vin din SPV. Link-urile vechi duc la ele. */}
      <Route path="conexiuni/oblio" element={<Navigate to={PFA_PATHS.invoices} replace />} />
      <Route path={rel(PFA_PATHS.connEldrive)} element={<ConnectionsPage tab="eldrive" />} />
      {/* Casa de marcat a ieșit din Conexiuni. Link-urile vechi duc la pagina ei. */}
      <Route path="conexiuni/fiscallink" element={<Navigate to={PFA_PATHS.cashRegister} replace />} />
      {/* Banca e o singură pagină; sub Conexiuni apare doar ca punct de intrare. */}
      <Route path={rel(PFA_PATHS.connBank)} element={<Navigate to={PFA_PATHS.bankAccount} replace />} />

      {/* ── Beneficii ── */}
      <Route path={rel(PFA_PATHS.benefits)} element={<BenefitsPage onNavigate={navigateToSection} />} />
      <Route path={rel(PFA_PATHS.referrals)} element={<ReferralsPage />} />

      {/* ── Servicii ── */}
      <Route path={rel(PFA_PATHS.services)} element={<Navigate to={PFA_PATHS.svcCars} replace />} />
      <Route path={rel(PFA_PATHS.svcCars)} element={<CarsPage />} />
      <Route path={`${rel(PFA_PATHS.svcCars)}/:slug`} element={<CarDetailPage />} />
      {/* În aplicația mobilă nu se plătește nimic: paginile de abonament și servicii duc acasă. */}
      <Route
        path={rel(PFA_PATHS.svcSubscriptions)}
        element={IS_NATIVE_APP ? <Navigate to={PFA_PATHS.home} replace /> : <SubscriptionPage />}
      />
      <Route
        path={rel(PFA_PATHS.svcIndividual)}
        element={IS_NATIVE_APP ? <Navigate to={PFA_PATHS.home} replace /> : <IndividualServicesPage />}
      />
      <Route path={rel(PFA_PATHS.svcInsurance)} element={<InsurancePage />} />

      {/* ── Suport, Profil ── */}
      <Route path={rel(PFA_PATHS.support)} element={<SupportPage accountantChatPath={managesOwnBooks ? undefined : PFA_PATHS.accountantChat} />} />
      <Route path={rel(PFA_PATHS.profile)} element={<ProfilePage />} />
      {/* Istoricul plăților e o secțiune în Profil; calea proprie rămâne doar ca punct de
          aterizare pentru notificările deja trimise. */}
      <Route
        path={rel(PFA_PATHS.paymentHistory)}
        element={<Navigate to={PFA_PATHS.paymentHistoryAnchor} replace />}
      />

      <Route path="*" element={<ErrorPage code={404} embedded homePath={PFA_PATHS.home} />} />
    </Routes>
  )
}
