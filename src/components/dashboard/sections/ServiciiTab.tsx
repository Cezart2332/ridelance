import { useEffect, useState } from 'react'
import { LuArrowRight, LuBuilding2, LuCar, LuClipboardList } from 'react-icons/lu'
import type { IconType } from 'react-icons'
import { ONE_TIME_SERVICES, type ServiceKey } from '../../../services/stripe.service'
import { userService, type UserProfile } from '../../../services/user.service'
import type { OwnerType } from '../../../config/ownerType'
import { PFA_PATHS } from '../../../config/pfaNavigation'
import { ServiceOrderWizard } from '../../services/ServiceOrderWizard'
import { Badge, Button, Card, Empty, Note } from '../pfa-ui'
import { PageHeader } from '../ui'

const SERVICE_ICONS: Record<ServiceKey, IconType> = {
  infiintare_pfa: LuClipboardList,
  sediu_social: LuBuilding2,
  start_ride: LuCar,
}

const SERVICE_BADGES: Record<ServiceKey, string | null> = {
  infiintare_pfa: null,
  sediu_social: null,
  start_ride: 'Recomandat',
}

interface ServiciiTabProps {
  /** Filtrează catalogul după tipul de cont (spec §3.2). Implicit PFA, contul care le are pe toate. */
  ownerType?: OwnerType
}

export function ServiciiTab({ ownerType = 'Pfa' }: ServiciiTabProps) {
  const services = ONE_TIME_SERVICES.filter((svc) => svc.ownerTypes.includes(ownerType))
  // Același formular ca pe site, cu contactul luat din cont. Termenii și politica de plăți se
  // acceptă în formular, la plată.
  const [ordering, setOrdering] = useState<ServiceKey | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)

  useEffect(() => {
    userService.getProfile().then(setProfile).catch(() => {})
  }, [])

  const origin = window.location.origin

  return (
    <div className="p-srlpage">
      <ServiceOrderWizard
        open={ordering !== null}
        serviceKey={ordering}
        onClose={() => setOrdering(null)}
        contact={
          profile
            ? {
                name: `${profile.firstName ?? ''} ${profile.lastName ?? ''}`.trim(),
                email: profile.email,
                phone: profile.phoneNumber ?? '',
              }
            : undefined
        }
        successUrl={`${origin}${PFA_PATHS.svcIndividual}?service_paid=1`}
        cancelUrl={PFA_PATHS.svcIndividual}
      />
      <div style={{ marginBottom: 24 }}>
        <PageHeader title="Servicii individuale" />
      </div>

      {services.length === 0 && (
        <Card>
          <Empty title="Momentan nu avem servicii individuale pentru SRL" />
        </Card>
      )}

      <div className="p-svc-grid">
        {services.map((svc) => {
          const badge = SERVICE_BADGES[svc.key]
          const Icon = SERVICE_ICONS[svc.key]

          return (
            <article key={svc.key} className="p-svc">
              <div className="p-row p-row--between" style={{ alignItems: 'flex-start' }}>
                <span className="p-svc__icon">
                  <Icon aria-hidden />
                </span>
                {badge && <Badge tone="accent">{badge}</Badge>}
              </div>

              <div>
                <h3 className="p-svc__title">{svc.title}</h3>
                <div className="p-svc__price">{svc.price}</div>
                {svc.priceNote && <div className="p-xs p-muted">{svc.priceNote}</div>}
              </div>

              <p className="p-svc__desc">{svc.desc}</p>

              {svc.tagline && <p className="p-svc__tagline">{svc.tagline}</p>}

              <Button variant="primary" block size="lg" iconRight={LuArrowRight} onClick={() => setOrdering(svc.key)}>
                {svc.cta}
              </Button>
            </article>
          )
        })}
      </div>

      {services.length > 0 && (
        <div style={{ marginTop: 32 }}>
          <Note>Serviciile individuale se plătesc o singură dată. Găzduirea sediului se plătește anual.</Note>
        </div>
      )}
    </div>
  )
}
