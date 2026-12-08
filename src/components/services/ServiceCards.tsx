import { LuArrowRight } from 'react-icons/lu'

import { Button } from '../dashboard/pfa-ui'
import { homeSec6 } from '../../data/constants'
import type { ServiceKey } from '../../services/stripe.service'

/** Serviciile individuale, aceleași carduri pe prima pagină și pe pagina Servicii. */
export function ServiceCards({ onOrder }: { onOrder: (key: ServiceKey) => void }) {
  return (
    <div className="s-grid s-grid--3">
      {homeSec6.map((svc) => (
        <article key={svc.serviceKey} className="s-card s-service">
          <h3 className="s-h3">{svc.title}</h3>
          <div className="s-service__price">
            <strong>{svc.price}</strong>
            {'priceNote' in svc && svc.priceNote && <span>{svc.priceNote}</span>}
          </div>
          <p className="s-card__text">{svc.desc}</p>
          {'tagline' in svc && svc.tagline && <p className="s-service__tagline">{svc.tagline}</p>}
          <div className="s-card__foot">
            <Button variant="secondary" iconRight={LuArrowRight} onClick={() => onOrder(svc.serviceKey)}>
              {svc.cta}
            </Button>
          </div>
        </article>
      ))}
    </div>
  )
}
