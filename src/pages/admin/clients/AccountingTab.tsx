import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { LuEllipsis, LuScale } from 'react-icons/lu'

import { ClientNotificationDialog } from '../../../components/contabil/ClientNotificationDialog'
import { DeductibleExpensesPanel } from '../../../components/dashboard/sections/DeductibleExpensesPanel'
import { Card, Empty, IconButton, Loading, MenuItem, MonthInput, Note, Popover, Tabs, useMenu, useToast } from '../../../components/dashboard/pfa-ui'
import { accountingApi } from '../../../shared/accounting/api/accountingApi'
import { formatDate } from '../../../shared/accounting/format'
import { AnnualTab } from '../../../shared/accounting/ui/annual/AnnualTab'
import { ClientHistorySection } from '../../../shared/accounting/ui/clients/ClientHistorySection'
import { TransactionsTab } from '../../../shared/accounting/ui/ledger/TransactionsTab'
import { AccountingConfigContext, CLIENT_SECTION_ALIASES, CLIENT_SECTION_LABEL, type ClientSection } from '../../../shared/accounting/ui/navigation'
import { NotifyContext, type NotifySeverity } from '../../../shared/accounting/ui/notify'
import type { DossierTabProps } from '../../../shared/accounting/ui/pfa/PfaDossierView'
import { useDossierMenu } from '../../../shared/accounting/ui/pfa/useDossierMenu'
import { RegistersTab } from '../../../shared/accounting/ui/registers/RegistersTab'
import { SettingsTab } from '../../../shared/accounting/ui/settings/SettingsTab'
import { useApi } from '../../../shared/accounting/ui/useApi'
import { AnafTab } from '../../../shared/accounting/ui/workspace/AnafTab'
import { MonthTab } from '../../../shared/accounting/ui/workspace/MonthTab'
import { currentCalendarPeriod, currentFiscalPeriod } from '../../../shared/accounting/ui/workspace/status'
import { ACCOUNTING_TABS } from '../adminNav'

/** Secțiunile contabile ale fișei. „Mesaje” a plecat în tabul „Mesaje” al fișei. */
const SECTIONS = ['luna', 'banca', 'cheltuieli', 'registre', 'anual', 'anaf', 'setari', 'istoric'] as const satisfies readonly ClientSection[]
type Section = (typeof SECTIONS)[number]

function sectionOf(raw: string | null): Section {
  if ((SECTIONS as readonly string[]).includes(raw ?? '')) return raw as Section
  const alias = CLIENT_SECTION_ALIASES[raw ?? '']
  return alias && (SECTIONS as readonly string[]).includes(alias) ? (alias as Section) : 'luna'
}

/**
 * Contextul modulului de contabilitate (rolul, taburile, mesajele scurte), pentru ecranele lui
 * montate în admin. Mesajele merg în toasturile kitului.
 */
export function AccountingProviders({ children }: { children: ReactNode }) {
  const toast = useToast()
  const config = useMemo(() => ({ role: 'Admin' as const, tabs: ACCOUNTING_TABS }), [])
  const notify = useCallback((message: string, severity: NotifySeverity = 'success') => toast(message, severity === 'error' ? 'error' : severity === 'success' ? 'success' : 'info'), [toast])
  return (
    <AccountingConfigContext.Provider value={config}>
      <NotifyContext.Provider value={notify}>{children}</NotifyContext.Provider>
    </AccountingConfigContext.Provider>
  )
}

function AccountingMenu({ items }: { items: Array<{ key: string; label: string; onClick: () => void; destructive?: boolean }> }) {
  const menu = useMenu()
  return (
    <>
      <IconButton icon={LuEllipsis} outline label="Acțiuni contabile" onClick={menu.toggle} aria-expanded={menu.open} />
      <Popover anchor={menu.anchor} onClose={menu.close} width={240} label="Acțiuni contabile">
        {items.map((item) => (
          <MenuItem
            key={item.key}
            danger={item.destructive}
            onClick={() => {
              menu.close()
              item.onClick()
            }}
          >
            {item.label}
          </MenuItem>
        ))}
      </Popover>
    </>
  )
}

/**
 * Tabul „Contabilitate” din fișa clientului: luna, banca, cheltuielile, registrele, anualul, ANAF,
 * setările și istoricul contabil — ce era înainte în „Clienți PFA → Fișe contabile”, alt ecran
 * cu altă listă de clienți. Luna se alege o dată, în bara tabului.
 */
export function AccountingTab({ pfaId, clientUserId, clientName }: { pfaId: string; clientUserId: string; clientName: string }) {
  const [params, setParams] = useSearchParams()
  const toast = useToast()
  const summary = useApi(() => accountingApi.pfas.getSummary(pfaId), [pfaId])
  const menu = useDossierMenu(summary.data, summary.reload)
  const [notifying, setNotifying] = useState(false)
  const [historyKey, setHistoryKey] = useState(0)

  const section = sectionOf(params.get('sectiune'))
  const current = currentFiscalPeriod()
  const period = params.get('luna') ?? summary.data?.currentPeriod ?? current
  const [year, month] = period.split('-').map(Number)

  const set = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)))
    setParams(next, { replace: true })
  }

  if (summary.error && !summary.data) {
    return (
      <Card>
        <Empty icon={LuScale} title="Contabilitatea nu e pornită pentru acest client" />
      </Card>
    )
  }
  if (!summary.data) return <Loading />
  const pfa = summary.data
  const tabProps: DossierTabProps = { summary: pfa, onSummaryChanged: summary.reload, periodInHeader: true }

  return (
    <div className="p-stack">
      <div className="a-subbar">
        <Tabs label="Secțiuni contabile" value={section} onChange={(next) => set({ sectiune: next })} items={SECTIONS.map((value) => ({ value, label: CLIENT_SECTION_LABEL[value] }))} />
        <div className="a-subbar__end">
          <MonthInput aria-label="Luna" value={period} max={currentCalendarPeriod()} required onChange={(value) => set({ luna: value })} style={{ width: 170 }} />
          <AccountingMenu items={[{ key: 'notify', label: 'Trimite notificare', onClick: () => setNotifying(true) }, ...menu.items]} />
        </div>
      </div>

      {pfa.readOnly && (
        <Note tone="neutral">
          Inactiv din {formatDate(pfa.engagement.endDate)}
          {pfa.retentionUntil && ` · păstrare până la ${formatDate(pfa.retentionUntil)}`}
        </Note>
      )}

      <div className="a-legacy">
        {section === 'luna' && <MonthTab key={period} summary={pfa} period={period} onSummaryChanged={summary.reload} />}
        {section === 'banca' && <TransactionsTab key={period} {...tabProps} period={period} />}
        {section === 'cheltuieli' && (
          <DeductibleExpensesPanel
            year={year}
            month={month}
            pfaRegistrationId={pfa.id}
            contabilContext={{ userId: clientUserId, pfaRegistrationId: pfa.id }}
            onSnackbar={(message, severity) => toast(message, severity)}
          />
        )}
        {section === 'registre' && <RegistersTab {...tabProps} />}
        {section === 'anual' && <AnnualTab {...tabProps} />}
        {section === 'anaf' && <AnafTab pfaId={pfa.id} />}
        {section === 'setari' && <SettingsTab {...tabProps} />}
        {section === 'istoric' && <ClientHistorySection pfaId={pfa.id} year={year} month={month} refreshKey={historyKey} />}
      </div>

      {menu.dialogs}
      <ClientNotificationDialog
        open={notifying}
        pfaId={pfa.id}
        clientName={clientName}
        onClose={() => setNotifying(false)}
        onSent={(pushSent) => {
          setNotifying(false)
          setHistoryKey((key) => key + 1)
          toast(pushSent > 0 ? 'Notificarea a fost trimisă, inclusiv pe telefon.' : 'Notificarea a fost trimisă în aplicație.', 'success')
        }}
      />
    </div>
  )
}
