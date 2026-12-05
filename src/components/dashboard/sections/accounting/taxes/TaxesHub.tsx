import { useLocation } from 'react-router-dom'

import { PFA_PATHS } from '../../../../../config/pfaNavigation'
import { Page, PageHeader, LinkTabs } from '../../../pfa-ui'
import { usePlanAccess } from '../../../planAccess'
import { DeclarationsTab } from './DeclarationsTab'
import { EstimatesTab } from './EstimatesTab'
import { FiscalProfileTab } from './FiscalProfileTab'
import { OwnDeclarationsTab } from './OwnDeclarationsTab'

export type TaxesTab = 'estimates' | 'declarations' | 'profile'

const TAB_PATH: Record<TaxesTab, string> = {
  estimates: PFA_PATHS.taxes,
  declarations: PFA_PATHS.ownDeclarations,
  profile: PFA_PATHS.fiscalProfile,
}

/**
 * Contabilitate → Taxe și declarații: estimările RIDElance, declarațiile (generate de PFAlone sau
 * depuse de contabil) și profilul fiscal, pe taburi. Fiecare tab are ruta lui, ca link-urile vechi
 * să ducă exact unde duceau.
 */
export function TaxesHub({ tab }: { tab: TaxesTab }) {
  const { managesOwnBooks } = usePlanAccess()
  const { pathname } = useLocation()

  return (
    <Page>
      <PageHeader title="Taxe și declarații" />
      <LinkTabs
        label="Taxe și declarații"
        items={[
          { to: TAB_PATH.estimates, label: 'Estimări', active: tab === 'estimates' },
          { to: TAB_PATH.declarations, label: 'Declarații', active: tab === 'declarations' },
          { to: TAB_PATH.profile, label: 'Profil fiscal', active: tab === 'profile' },
        ]}
      />
      <div key={pathname} className="p-stack p-enter">
        {tab === 'estimates' && <EstimatesTab />}
        {tab === 'declarations' && (managesOwnBooks ? <OwnDeclarationsTab /> : <DeclarationsTab />)}
        {tab === 'profile' && <FiscalProfileTab />}
      </div>
    </Page>
  )
}
