import { useState } from 'react'
import { LuArrowUpRight, LuLandmark, LuWallet } from 'react-icons/lu'

import { SRL_PATHS } from '../../../../config/srlNavigation'
import { Badge, Button, Card, Money, Note, Page, PageHeader, Stat, Stats } from '../../pfa-ui'
import { total } from '../data/fleet'
import { movementsOf } from '../data/movements'
import { IS_SAMPLE } from '../data/sampleMode'
import { useFleet, type Fleet } from '../data/useFleet'
import { cardFee, useWorkspace } from '../data/workspace'
import { MoneyTable } from '../MoneyTable'
import { Lines, PageError, PageLoading, SoonPage } from '../parts'
import { useBalance } from '../useBalance'
import { useCompanyProfile } from '../useCompanyProfile'
import { WithdrawDialog } from '../WithdrawDialog'

const TITLE = 'Sold și retrageri'

export function SrlWalletPage() {
  return IS_SAMPLE ? <WalletPage /> : <SoonPage title={TITLE} icon={LuWallet} />
}

function WalletPage() {
  const { data, error, reload } = useFleet()
  if (error && !data) return <PageError title={TITLE} message={error} onRetry={reload} />
  if (!data) return <PageLoading title={TITLE} />
  return <WalletContent fleet={data} />
}

function WalletContent({ fleet }: { fleet: Fleet }) {
  const workspace = useWorkspace()
  const { data: company } = useCompanyProfile()
  const [withdrawing, setWithdrawing] = useState(false)
  const balance = useBalance(fleet.income)
  const card = fleet.income.filter((entry) => entry.method === 'Card')
  const active = workspace.activation === 'active'

  return (
    <Page>
      <PageHeader title={TITLE} />
      {!active && <Note tone="warn" title="Plățile online nu sunt active" actions={<Button size="sm" to={SRL_PATHS.payments}>Activează</Button>} />}
      <div className="p-srlhero p-srlhero--even">
        <section className="p-balance">
          <div className="p-balance__label"><LuWallet aria-hidden />Sold disponibil</div>
          <div className="p-balance__value"><Money value={balance} /></div>
          <div className="p-balance__actions">
            <Button variant="primary" icon={LuArrowUpRight} onClick={() => setWithdrawing(true)} disabled={!active || balance <= 0}>Retrage bani</Button>
          </div>
        </section>
        <Card title="Cont de decontare" icon={LuLandmark} aside={<Badge>RON</Badge>}>
          <Lines
            rows={[
              ['Titular', company?.legalName ?? 'Firma ta SRL'],
              ['IBAN', <span key="iban" className="p-mono">{company?.iban ?? 'RO00 EXMP 0000 0000 0000 0000'}</span>],
              ['Comision RIDElance', '0 lei'],
            ]}
          />
        </Card>
      </div>
      <Stats cols={3}>
        <Stat label="Încasat cu cardul" value={<Money value={total(card)} unit={null} />} unit="lei" />
        <Stat label="Cost de procesare" value={<Money value={card.reduce((sum, entry) => sum + cardFee(entry.amount), 0)} unit={null} />} unit="lei" />
        <Stat label="Retras" value={<Money value={total(workspace.withdrawals)} unit={null} />} unit="lei" />
      </Stats>
      <Card title="Retrageri" flush bare>
        <MoneyTable movements={movementsOf([], workspace.withdrawals)} empty="Nicio retragere încă." />
      </Card>
      <WithdrawDialog open={withdrawing} balance={balance} onClose={() => setWithdrawing(false)} />
    </Page>
  )
}
