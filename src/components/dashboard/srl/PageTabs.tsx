import { useLocation } from 'react-router-dom'

import { SRL_PATHS } from '../../../config/srlNavigation'
import { LinkTabs } from '../pfa-ui'
import { IS_SAMPLE } from './data/sampleMode'

/** Paginile care se citesc împreună stau pe taburi, nu ca rânduri separate în meniu. */
const GROUPS = {
  account: [
    { to: SRL_PATHS.profile, label: 'Firmă' },
    { to: SRL_PATHS.settings, label: 'Închirieri' },
    ...(IS_SAMPLE ? [{ to: SRL_PATHS.team, label: 'Echipă' }] : []),
  ],
  documents: [
    { to: SRL_PATHS.companyDocuments, label: 'Firmă' },
    { to: SRL_PATHS.carDocuments, label: 'Mașini' },
  ],
  invoices: [
    { to: SRL_PATHS.invoices, label: 'Emise' },
    { to: SRL_PATHS.spv, label: 'SPV și e-Factura' },
  ],
  transactions: [
    { to: SRL_PATHS.transactions, label: 'Înregistrate' },
    { to: SRL_PATHS.bankAccount, label: 'Cont bancar' },
  ],
} as const

const LABELS: Record<keyof typeof GROUPS, string> = { account: 'Cont', documents: 'Documente', invoices: 'Facturi', transactions: 'Tranzacții' }

export function SrlTabs({ group }: { group: keyof typeof GROUPS }) {
  const { pathname } = useLocation()
  return <LinkTabs label={LABELS[group]} items={GROUPS[group].map((item) => ({ ...item, active: item.to === pathname }))} />
}
