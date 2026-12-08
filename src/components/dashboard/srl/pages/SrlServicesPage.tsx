import { useState } from 'react'

import { InsuranceTab } from '../../sections/InsuranceTab'
import { ServiciiTab } from '../../sections/ServiciiTab'
import { Tabs } from '../../pfa-ui'
import { IS_NATIVE_APP } from '../../../../native/platform'

/**
 * Serviciile disponibile unui SRL (spec §3.2). Două pagini nu justifică o categorie în meniu,
 * deci stau ca tab-uri. Ambele sunt componentele PFA, nu copii.
 */
const TABS = [
  { value: 'individuale', label: 'Servicii individuale' },
  { value: 'asigurari', label: 'Asigurări' },
] as const

type TabId = (typeof TABS)[number]['value']

export function SrlServicesPage() {
  const [active, setActive] = useState<TabId>('individuale')

  // Aplicația mobilă nu vinde servicii: rămân doar asigurările, care se încheie la partener.
  if (IS_NATIVE_APP) {
    return (
      <div style={{ width: '100%', maxWidth: 1280, margin: '0 auto' }}>
        <InsuranceTab />
      </div>
    )
  }

  return (
    <div className="p-stack" style={{ gap: 20, width: '100%', maxWidth: 1280, margin: '0 auto' }}>
      <Tabs value={active} items={TABS} onChange={setActive} label="Servicii" />
      {active === 'individuale' ? <ServiciiTab ownerType="Srl" /> : <InsuranceTab />}
    </div>
  )
}
