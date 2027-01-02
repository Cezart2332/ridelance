import { LuArrowRight } from 'react-icons/lu'

import { Button } from '../dashboard/pfa-ui'
import { homeSec6 } from '../../data/constants'
import type { ServiceKey } from '../../services/stripe.service'

/** Serviciile individuale, aceeași listă pe prima pagină și pe pagina Servicii: prețul întâi. */
export function ServiceCards({ onOrder, headingLevel: Heading = 'h3' }: { onOrder: (key: ServiceKey) => void; headingLevel?: 'h2' | 'h3' }) {
  return (
    <ul className="s-services">
      {homeSec6.map((service) => (
        <li key={service.serviceKey} data-reveal>
          <strong className="s-services__price">{service.price}</strong>
          <div>
            <Heading className="s-h3">{service.title}</Heading>
            <p className="s-text">{service.desc}</p>
            {service.serviceKey === 'start_ride' && <p className="s-services__note">{service.priceNote}</p>}
          </div>
          <Button variant="secondary" size="lg" iconRight={LuArrowRight} onClick={() => onOrder(service.serviceKey)}>
            {service.cta}
          </Button>
        </li>
      ))}
    </ul>
  )
}
