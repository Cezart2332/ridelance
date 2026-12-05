import { useLocation } from 'react-router-dom'

import { PFA_PATHS } from '../../../../config/pfaNavigation'
import { AddonGate } from '../../AddonGate'
import { LinkTabs, Page, PageHeader } from '../../pfa-ui'
import { BankConnection } from './BankConnection'
import { BoltTab } from './BoltTab'
import { EldriveTab } from './EldriveTab'
import { UberTab } from './UberTab'

export type ConnectionsTab = 'bolt' | 'uber' | 'bank' | 'eldrive'

/** Conexiuni: Bolt, Uber, banca și Eldrive, într-o pagină cu taburi. Fiecare tab are ruta lui. */
export function ConnectionsPage({ tab }: { tab: ConnectionsTab }) {
  const { pathname } = useLocation()
  return (
    <Page>
      <PageHeader title="Conexiuni" />
      <LinkTabs
        label="Conexiuni"
        items={[
          { to: PFA_PATHS.connBolt, label: 'Bolt', active: tab === 'bolt' },
          { to: PFA_PATHS.connUber, label: 'Uber', active: tab === 'uber' },
          { to: PFA_PATHS.bankAccount, label: 'Bancă', active: tab === 'bank' },
          { to: PFA_PATHS.connEldrive, label: 'Eldrive', active: tab === 'eldrive' },
        ]}
      />
      <div key={pathname} className="p-stack p-enter">
        {tab === 'bolt' && <BoltTab />}
        {tab === 'uber' && <UberTab />}
        {tab === 'bank' && (
          <AddonGate addon="open-banking" title="Bancă" inline>
            <BankConnection />
          </AddonGate>
        )}
        {tab === 'eldrive' && <EldriveTab />}
      </div>
    </Page>
  )
}
