import { useState } from 'react'

import { SectionHeader } from '../components/common/SectionHeader'
import { staticPageSeo, usePageSeo } from '../seo/pageSeo'
import { ServiceOrderWizard } from '../components/services/ServiceOrderWizard'
import { ServiceCards } from '../components/services/ServiceCards'
import type { ServiceKey } from '../services/stripe.service'

const TITLE = 'Serviciile noastre'
const SUBTITLE = 'Tot ce ai nevoie pentru activitatea ta, într-un singur loc.'

export function ServicesPage() {
  usePageSeo(staticPageSeo(TITLE, '/servicii', SUBTITLE))
  // Fiecare serviciu își are formularul: aceleași date ca în onboarding, apoi plata.
  const [ordering, setOrdering] = useState<ServiceKey | null>(null)

  return (
    <section className="s-section s-page-top">
      <div className="s-container">
        <SectionHeader as="h1" eyebrow="Servicii individuale" title={TITLE} subtitle={SUBTITLE} />
        <ServiceCards onOrder={setOrdering} />
      </div>
      <ServiceOrderWizard open={ordering !== null} serviceKey={ordering} onClose={() => setOrdering(null)} />
    </section>
  )
}
