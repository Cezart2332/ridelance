import { useEffect, useState } from 'react'
import type { IconType } from 'react-icons'
import { LuArrowRight, LuBuilding2, LuCar, LuFileText } from 'react-icons/lu'

import { PFA_PATHS } from '../../../../config/pfaNavigation'
import { ONE_TIME_SERVICES, type ServiceKey } from '../../../../services/stripe.service'
import { userService, type UserProfile } from '../../../../services/user.service'
import { ServiceOrderWizard } from '../../../services/ServiceOrderWizard'
import { Badge, Button, Page, PageHeader } from '../../pfa-ui'

const ICONS: Record<ServiceKey, IconType> = { infiintare_pfa: LuFileText, sediu_social: LuBuilding2, start_ride: LuCar }

/** Servicii plătite o dată: înființare PFA, sediu social, pachetul de start. */
export function IndividualServicesPage() {
  const services = ONE_TIME_SERVICES.filter((svc) => svc.ownerTypes.includes('Pfa'))
  const [ordering, setOrdering] = useState<ServiceKey | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)

  useEffect(() => {
    userService.getProfile().then(setProfile).catch(() => {})
  }, [])

  return (
    <Page>
      <PageHeader title="Servicii individuale" />
      <div className="p-grid p-grid--3">
        {services.map((svc) => {
          const Icon = ICONS[svc.key]
          return (
            <div key={svc.key} className="p-svc-offer">
              <div className="p-row" style={{ justifyContent: 'space-between' }}>
                <span className="p-tile__icon">
                  <Icon aria-hidden />
                </span>
                {svc.key === 'start_ride' && <Badge tone="accent">Recomandat</Badge>}
              </div>
              <div className="p-tile__title">{svc.title}</div>
              <div className="p-svc-offer__price">
                {svc.price}
                {svc.priceNote && <span className="p-small p-subtle"> {svc.priceNote}</span>}
              </div>
              <p className="p-small p-muted" style={{ margin: 0, flex: 1 }}>
                {svc.desc}
              </p>
              <Button variant="primary" iconRight={LuArrowRight} onClick={() => setOrdering(svc.key)}>
                {svc.cta}
              </Button>
            </div>
          )
        })}
      </div>
      <ServiceOrderWizard
        open={ordering !== null}
        serviceKey={ordering}
        onClose={() => setOrdering(null)}
        contact={profile ? { name: `${profile.firstName ?? ''} ${profile.lastName ?? ''}`.trim(), email: profile.email, phone: profile.phoneNumber ?? '' } : undefined}
        successUrl={`${window.location.origin}${PFA_PATHS.svcIndividual}?service_paid=1`}
        cancelUrl={PFA_PATHS.svcIndividual}
      />
    </Page>
  )
}
