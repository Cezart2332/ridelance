import { Navigate, Route, Routes } from 'react-router-dom'

import { AbonamenteTab } from './sections/AbonamenteTab'
import { AccountantChatTab } from './sections/AccountantChatTab'
import { BankTab } from './sections/BankTab'
import { BeneficiiTab } from './sections/BeneficiiTab'
import { ReferralsTab } from './sections/ReferralsTab'
import { ExpensesPage } from './sections/accounting/ExpensesPage'
import { FinancialOverviewPage } from './sections/accounting/FinancialOverviewPage'
import { RegistersPage } from './sections/accounting/RegistersPage'
import { OwnDeclarationsPage } from './sections/accounting/OwnDeclarationsPage'
import { AddonGate } from './AddonGate'
import { usePlanAccess } from './planAccess'
import { AnafMessagesPage } from './sections/accounting/AnafMessagesPage'
import { CashRegisterPage } from './sections/accounting/cashRegister/CashRegisterPage'
import { TransactionsPage } from './sections/accounting/TransactionsPage'
import { TaxesPage } from './sections/accounting/TaxesPage'
import { FiscalProfilePage } from './sections/accounting/FiscalProfilePage'
import { BoltConnectionPage } from './sections/connections/BoltConnectionPage'
import { UberConnectionPage } from './sections/connections/UberConnectionPage'
import { EldriveConnectionPage } from './sections/connections/EldriveConnectionPage'
import { CarDetailView } from './sections/CarDetailView'
import { CarsView } from './sections/CarsView'
import { DocumentsGroupPage } from './sections/documents/DocumentsGroupPage'
import { ExpensesRecurringTab } from './sections/ExpensesRecurringTab'
import { HomeDashboardView } from './sections/HomeDashboardView'
import { InsuranceTab } from './sections/InsuranceTab'
import { ProfileSection } from './sections/ProfileSection'
import { ServiciiTab } from './sections/ServiciiTab'
import { SupportChatTab } from './sections/SupportChatTab'
import { RideInvoicesPage } from './invoices/RideInvoicesPage'
import { useSectionNavigate } from './useSectionNavigate'
import { PFA_PATHS } from '../../config/pfaNavigation'
import { ErrorPage } from '../common/ErrorPage'
import { PFA_DASHBOARD_FAQ } from '../../data/faq'
import { IS_NATIVE_APP } from '../../native/platform'

type DashboardRoutesProps = {
  pfaRegistrationId: string | null
  onSnackbar: (message: string, severity: 'success' | 'error') => void
}

/**
 * Tabelul de rute al dashboard-ului PFA. Căile vin exclusiv din `PFA_PATHS`, ca sidebar-ul
 * și rutarea să nu poată diverge — un slug schimbat într-un singur loc mută și meniul, și ruta.
 *
 * Rutele de categorie nu au pagină proprie: trimit la primul copil, cum cere spec-ul §5.2.
 */
export function DashboardRoutes({ pfaRegistrationId, onSnackbar }: DashboardRoutesProps) {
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
      <Route path={rel(PFA_PATHS.ownDeclarations)} element={managesOwnBooks ? <OwnDeclarationsPage /> : <Navigate to={PFA_PATHS.taxes} replace />} />
      <Route path={rel(PFA_PATHS.anaf)} element={<AnafMessagesPage />} />
      <Route path={rel(PFA_PATHS.expenses)} element={<ExpensesPage pfaRegistrationId={pfaRegistrationId} />} />
      <Route path={rel(PFA_PATHS.taxes)} element={<TaxesPage />} />
      <Route path={rel(PFA_PATHS.fiscalProfile)} element={<FiscalProfilePage />} />
      <Route
        path={rel(PFA_PATHS.bankAccount)}
        element={<AddonGate addon="open-banking" title="Cont bancar"><BankTab onNavigate={navigateToSection} /></AddonGate>}
      />
      {/* Construită o singură dată, folosită de ambele dashboard-uri (spec §3.3.1). */}
      <Route path={rel(PFA_PATHS.invoices)} element={<RideInvoicesPage />} />
      <Route path={rel(PFA_PATHS.cashRegister)} element={<CashRegisterPage />} />
      <Route path={rel(PFA_PATHS.accountantChat)} element={managesOwnBooks ? <Navigate to={PFA_PATHS.support} replace /> : <AccountantChatTab />} />

      {/* ── Documente ── */}
      <Route path={rel(PFA_PATHS.documents)} element={<Navigate to={PFA_PATHS.docsPersonal} replace />} />
      <Route path={rel(PFA_PATHS.docsPersonal)} element={<DocumentsGroupPage group="personal" />} />
      <Route path={rel(PFA_PATHS.docsPfa)} element={<DocumentsGroupPage group="pfa" />} />
      <Route path={rel(PFA_PATHS.docsVehicle)} element={<DocumentsGroupPage group="vehicle" />} />
      <Route path={rel(PFA_PATHS.docsTransport)} element={<DocumentsGroupPage group="transport" />} />
      <Route
        path={rel(PFA_PATHS.docsRecurring)}
        element={
          <ExpensesRecurringTab
            pfaRegistrationId={pfaRegistrationId}
            viewMode="doc_recurring"
            onSnackbar={onSnackbar}
          />
        }
      />

      {/* ── Conexiuni ── */}
      <Route path={rel(PFA_PATHS.connections)} element={<Navigate to={PFA_PATHS.connBolt} replace />} />
      <Route path={rel(PFA_PATHS.connBolt)} element={<BoltConnectionPage />} />
      <Route path={rel(PFA_PATHS.connUber)} element={<UberConnectionPage />} />
      {/* Conexiunea Oblio nu mai există: facturile curselor vin din SPV. Link-urile vechi duc la ele. */}
      <Route path="conexiuni/oblio" element={<Navigate to={PFA_PATHS.invoices} replace />} />
      <Route path={rel(PFA_PATHS.connEldrive)} element={<EldriveConnectionPage />} />
      {/* Casa de marcat a ieșit din Conexiuni. Link-urile vechi duc la pagina ei. */}
      <Route path="conexiuni/fiscallink" element={<Navigate to={PFA_PATHS.cashRegister} replace />} />
      {/* Banca e o singură pagină; sub Conexiuni apare doar ca punct de intrare. */}
      <Route path={rel(PFA_PATHS.connBank)} element={<Navigate to={PFA_PATHS.bankAccount} replace />} />

      {/* ── Beneficii ── */}
      <Route path={rel(PFA_PATHS.benefits)} element={<BeneficiiTab audience="pfa" onNavigate={navigateToSection} />} />
      <Route path={rel(PFA_PATHS.referrals)} element={<ReferralsTab />} />

      {/* ── Servicii ── */}
      <Route path={rel(PFA_PATHS.services)} element={<Navigate to={PFA_PATHS.svcCars} replace />} />
      <Route path={rel(PFA_PATHS.svcCars)} element={<CarsView />} />
      <Route path={`${rel(PFA_PATHS.svcCars)}/:slug`} element={<CarDetailView />} />
      {/* În aplicația mobilă nu se plătește nimic: paginile de abonament și servicii duc acasă. */}
      <Route
        path={rel(PFA_PATHS.svcSubscriptions)}
        element={IS_NATIVE_APP ? <Navigate to={PFA_PATHS.home} replace /> : <AbonamenteTab />}
      />
      <Route
        path={rel(PFA_PATHS.svcIndividual)}
        element={IS_NATIVE_APP ? <Navigate to={PFA_PATHS.home} replace /> : <ServiciiTab />}
      />
      <Route path={rel(PFA_PATHS.svcInsurance)} element={<InsuranceTab />} />

      {/* ── Suport, Profil ── */}
      <Route path={rel(PFA_PATHS.support)} element={<SupportChatTab accountantChatPath={PFA_PATHS.accountantChat} faq={PFA_DASHBOARD_FAQ} />} />
      <Route path={rel(PFA_PATHS.profile)} element={<ProfileSection />} />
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
