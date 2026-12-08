import { Dialog } from '../dashboard/pfa-ui'
import { getPartnerBenefit } from '../../data/benefits'
import type { Audience } from '../../data/plans'

const benefits = [
  { slug: 'bcr', text: '50 lei/lună reducere la abonament timp de 6 luni, pentru un cont eligibil deschis prin RIDElance.', audience: ['pfa', 'srl'] },
  { slug: 'benefit-edenred', text: 'Acces la platforma Benefit, cu reduceri și oferte pentru cumpărături, servicii, timp liber și nevoi de zi cu zi.', audience: ['pfa'] },
  { slug: 'eldrive', text: 'Reducere de 0,80 lei/kWh la stațiile Eldrive incluse în promoția RIDElance.', audience: ['pfa'] },
  { slug: 'eldrive', text: 'Beneficii pentru încărcarea vehiculelor electrice în stațiile incluse în promoțiile active.', audience: ['srl'] },
  { slug: 'zeus-service', text: 'Case de marcat fiscale Daisy și Beko avizate ANAF, cu instalare, service și suport tehnic.', audience: ['pfa', 'srl'] },
  { slug: 'asigurari-ro', text: 'Acces online la oferte de asigurare, direct prin ecosistemul RIDElance, pentru a compara și alege oferta potrivită.', audience: ['pfa', 'srl'] },
]

export function PricingPartnersDialog({ audience, open, onClose }: { audience: Audience; open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Beneficii prin partenerii oficiali" closeLabel="Închide beneficiile" width={560}>
      <div className="p-stack p-stack--sm">
        {benefits
          .filter((benefit) => benefit.audience.includes(audience))
          .map((benefit) => {
            const partner = getPartnerBenefit(benefit.slug)
            return (
              <div key={`${benefit.slug}-${benefit.audience.join()}`} className="s-benefit">
                <div className="s-benefit__head">
                  {partner && <img src={partner.image} alt="" />}
                  <strong>{partner?.name}</strong>
                </div>
                <p>{benefit.text}</p>
              </div>
            )
          })}
        <p className="p-small p-muted">
          Beneficiile, valorile și condițiile comerciale pot varia în funcție de eligibilitate și de campaniile active ale partenerilor.
        </p>
      </div>
    </Dialog>
  )
}
