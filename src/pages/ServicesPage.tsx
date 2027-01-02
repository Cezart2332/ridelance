import { useState } from 'react'

import { SitePage } from '../components/site/SitePage'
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
    <SitePage thin="Serviciile" bold="noastre." photo="boulevard">
      <section className="s-section">
        <div className="s-container">
          <ServiceCards onOrder={setOrdering} headingLevel="h2" />
        </div>
      </section>
      <ServiceOrderWizard open={ordering !== null} serviceKey={ordering} onClose={() => setOrdering(null)} />
    </SitePage>
  )
}
