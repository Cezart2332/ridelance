import type { ReactNode } from 'react'
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom'

import { SRL_LEGACY_ACCOUNTING_SEGMENT, SRL_PATHS } from '../../../config/srlNavigation'
import { SRL_DASHBOARD_FAQ } from '../../../data/faq'
import { ErrorPage } from '../../common/ErrorPage'
import { PageHeader } from '../pfa-ui'
import { AddCarWizard } from '../addCar/AddCarWizard'
import { BankTab } from '../sections/BankTab'
import { BeneficiiTab } from '../sections/BeneficiiTab'
import { ReferralsTab } from '../sections/ReferralsTab'
import { SupportChatTab } from '../sections/SupportChatTab'
import { SrlTabs } from './PageTabs'
import { SrlAlertsPage } from './pages/SrlAlertsPage'
import { SrlCarDocumentsPage } from './pages/SrlCarDocumentsPage'
import { SrlCarPage } from './pages/SrlCarPage'
import { SrlCarsPage } from './pages/SrlCarsPage'
import { SrlClientsPage } from './pages/SrlClientsPage'
import { SrlCompanyDocumentsPage } from './pages/SrlCompanyDocumentsPage'
import { SrlCompanyPagePage } from './pages/SrlCompanyPagePage'
import { SrlConnectionsPage } from './pages/SrlConnectionsPage'
import { SrlDuesPage } from './pages/SrlDuesPage'
import { SrlExpensesPage } from './pages/SrlExpensesPage'
import { SrlFinancePage } from './pages/SrlFinancePage'
import { SrlHandoversPage } from './pages/SrlHandoversPage'
import { SrlHomePage } from './pages/SrlHomePage'
import { SrlInvoicesPage } from './pages/SrlInvoicesPage'
import { SrlMaintenancePage } from './pages/SrlMaintenancePage'
import { SrlPaymentsPage } from './pages/SrlPaymentsPage'
import { SrlProfilePage } from './pages/SrlProfilePage'
import { SrlRentalsPage } from './pages/SrlRentalsPage'
import { SrlServicesPage } from './pages/SrlServicesPage'
import { SrlSettingsPage } from './pages/SrlSettingsPage'
import { SrlSpvPage } from './pages/SrlSpvPage'
import { SrlTeamPage } from './pages/SrlTeamPage'
import { SrlTransactionsPage } from './pages/SrlTransactionsPage'
import { SrlWalletPage } from './pages/SrlWalletPage'

/** Wizardul are nevoie de navigare la ieșire; ruta o furnizează, componenta rămâne pură. */
function AddCarRoute() {
  const navigate = useNavigate()
  const toCars = () => navigate(SRL_PATHS.cars)
  return <AddCarWizard onCancel={toCars} onSaved={toCars} />
}

/** Paginile comune cu alte zone nu-și pun singure marginile: le primesc de aici. */
const framed = (page: ReactNode) => <div className="p-page">{page}</div>

/**
 * Tabelul de rute al dashboardului SRL. Căile vin exclusiv din `SRL_PATHS`, ca meniul și rutarea să
 * nu poată diverge.
 */
export function SrlRoutes() {
  // Rutele se declară relativ la `/app/dashboard-srl/*`, splat-ul din App.tsx.
  const rel = (path: string) => path.slice(`${SRL_PATHS.home}/`.length)

  return (
    <Routes>
      <Route index element={<SrlHomePage />} />
      <Route path={rel(SRL_PATHS.alerts)} element={<SrlAlertsPage />} />
      {/* Pagina de meniu există doar pe telefon și o randează cadrul (`SrlShell`). */}
      <Route path={rel(SRL_PATHS.menu)} element={null} />

      {/* ── Flotă ── */}
      <Route path={rel(SRL_PATHS.cars)} element={<SrlCarsPage />} />
      {/* Adăugarea are rută proprie, nu dialog: un refresh la jumătate ar fi pierdut tot. */}
      <Route path={rel(SRL_PATHS.addCar)} element={framed(<AddCarRoute />)} />
      <Route path={rel(SRL_PATHS.car)} element={<SrlCarPage />} />
      <Route path={rel(SRL_PATHS.clients)} element={<SrlClientsPage />} />
      <Route path={rel(SRL_PATHS.rentals)} element={<SrlRentalsPage />} />
      <Route path={rel(SRL_PATHS.handovers)} element={<SrlHandoversPage />} />
      <Route path={rel(SRL_PATHS.maintenance)} element={<SrlMaintenancePage />} />

      {/* ── Financiar ── */}
      <Route path={rel(SRL_PATHS.finance)} element={<Navigate to={SRL_PATHS.financialOverview} replace />} />
      <Route path={rel(SRL_PATHS.financialOverview)} element={<SrlFinancePage />} />
      <Route path={rel(SRL_PATHS.transactions)} element={<SrlTransactionsPage />} />
      <Route
        path={rel(SRL_PATHS.bankAccount)}
        element={framed(
          <>
            <PageHeader title="Tranzacții" />
            <SrlTabs group="transactions" />
            <BankTab />
          </>,
        )}
      />
      <Route path={rel(SRL_PATHS.dues)} element={<SrlDuesPage />} />
      <Route path={rel(SRL_PATHS.invoices)} element={<SrlInvoicesPage />} />
      <Route path={rel(SRL_PATHS.spv)} element={<SrlSpvPage />} />
      <Route path={rel(SRL_PATHS.expenses)} element={<SrlExpensesPage />} />
      <Route path={rel(SRL_PATHS.wallet)} element={<SrlWalletPage />} />
      <Route path={rel(SRL_PATHS.payments)} element={<SrlPaymentsPage />} />
      {/* Segmentul de dinainte de „Financiar”: linkurile salvate ajung la pagina lor, nu în gol. */}
      <Route path={`${SRL_LEGACY_ACCOUNTING_SEGMENT}/facturi`} element={<Navigate to={SRL_PATHS.invoices} replace />} />
      <Route path={`${SRL_LEGACY_ACCOUNTING_SEGMENT}/*`} element={<Navigate to={SRL_PATHS.bankAccount} replace />} />

      {/* ── Firmă ── */}
      <Route path={rel(SRL_PATHS.companyDocuments)} element={<SrlCompanyDocumentsPage />} />
      <Route path={rel(SRL_PATHS.carDocuments)} element={<SrlCarDocumentsPage />} />
      <Route path={rel(SRL_PATHS.companyPage)} element={framed(<SrlCompanyPagePage />)} />
      <Route path={rel(SRL_PATHS.connections)} element={<SrlConnectionsPage />} />

      {/* ── Cont ── */}
      <Route path={rel(SRL_PATHS.profile)} element={<SrlProfilePage />} />
      <Route path={rel(SRL_PATHS.settings)} element={<SrlSettingsPage />} />
      <Route path={rel(SRL_PATHS.team)} element={<SrlTeamPage />} />

      {/* ── Platformă ── */}
      <Route path={rel(SRL_PATHS.services)} element={framed(<SrlServicesPage />)} />
      <Route path={rel(SRL_PATHS.benefits)} element={framed(<BeneficiiTab audience="srl" />)} />
      <Route path={rel(SRL_PATHS.referrals)} element={framed(<ReferralsTab />)} />
      {/* SRL-ul nu are contabil în platformă, deci trimiterea către chatul lui nu se afișează. */}
      <Route path={rel(SRL_PATHS.support)} element={framed(<SupportChatTab faq={SRL_DASHBOARD_FAQ} />)} />

      <Route path="*" element={<ErrorPage code={404} embedded homePath={SRL_PATHS.home} />} />
    </Routes>
  )
}
