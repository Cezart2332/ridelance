import { useState } from 'react'
import { LuMinus, LuPlus } from 'react-icons/lu'

import { Button, Dialog, IconButton, Tip, cx } from '../dashboard/pfa-ui'
import { FLEET_ANONYMIZATION_LEI, FLEET_EXTRA_AD_LEI, type BillingCycle, type Plan } from '../../data/plans'
import { BCR_DISCOUNT } from '../../data/bcrDiscount'
import { BcrDiscountCheckbox } from './BcrDiscountCheckbox'
import { PlanFeatureItem } from './PlanFeatureItem'
import { PricingPartnersDialog } from './PricingPartnersDialog'

const amount = (value: number) =>
  value.toLocaleString('ro-RO', { minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits: 2 })

const money = (value: number) => `${amount(value)} lei`

/** Oferta publică: opțiunile calculează doar o estimare locală, fără apeluri de plată. */
export function PublicPlanCard({
  plan,
  cycle = 'monthly',
  bcrDiscount,
  onBcrDiscountChange,
  onStart,
}: {
  plan: Plan
  cycle?: BillingCycle
  bcrDiscount: boolean
  onBcrDiscountChange: (checked: boolean) => void
  onStart: () => void
}) {
  const [selectedAddons, setSelectedAddons] = useState<string[]>([])
  const [extraAds, setExtraAds] = useState(0)
  const [anonymousAds, setAnonymousAds] = useState(0)
  const [partnersOpen, setPartnersOpen] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const addons = plan.addons ?? []
  const selected = addons.filter((addon) => !addon.included && selectedAddons.includes(addon.key))
  const extraMonthly = selected.reduce((sum, addon) => sum + addon.monthlyLei, 0) + extraAds * FLEET_EXTRA_AD_LEI
  const annual = cycle === 'annual' && plan.pricing.annualTotalLei != null
  const basePrice = annual ? plan.pricing.annualTotalLei! : plan.pricing.monthlyLei
  const discount = bcrDiscount ? BCR_DISCOUNT.monthlyLei * (annual ? BCR_DISCOUNT.months : 1) : 0
  // La anual BCR scade 6 × 50 lei din prima factură, nu 50 lei din fiecare lună a anului.
  const displayPrice = basePrice - discount
  const total = displayPrice + (annual ? 0 : extraMonthly)
  const fleet = plan.audience === 'srl' && !plan.comingSoon

  return (
    <article aria-label={plan.title} className={cx('s-plan', plan.recommended && 's-plan--featured', plan.comingSoon && 's-plan--soon')}>
      <div className="s-plan__head">
        <h3 className="s-plan__title">{plan.title}</h3>
        {(plan.recommended || plan.comingSoon) && <span className="s-plan__flag">{plan.comingSoon ? 'În curând' : 'Recomandat'}</span>}
      </div>

      <div className="s-plan__pricing">
        {plan.comingSoon ? (
          <div className="s-plan__launch">Preț la lansare</div>
        ) : (
          <div data-testid="plan-price" className="s-plan__price">
            <div>
              <s aria-hidden={!bcrDiscount} className="s-plan__was" style={{ visibility: bcrDiscount ? 'visible' : 'hidden' }}>
                {bcrDiscount ? money(basePrice) : null}
              </s>
              <div className="s-plan__amount">
                <strong className={cx(annual && 's-plan__amount--annual')}>{amount(displayPrice)}</strong> <span>lei {annual ? '/ an' : '/ lună'}</span>
              </div>
            </div>
            <p data-testid="bcr-price-note" className="s-plan__bcr-note" style={{ visibility: bcrDiscount ? 'visible' : 'hidden' }}>
              {/* Fără ofertă bifată locul rămâne, dar gol: textul ascuns doar prin stil tot ajunge la un cititor automat. */}
              {bcrDiscount && (annual ? `primul an, apoi ${money(basePrice)}/an.` : `primele 6 luni, apoi ${money(basePrice)}/lună.`)}
            </p>
          </div>
        )}
        <p className="s-plan__billing">
          {plan.comingSoon ? plan.noteMonthly : annual ? `${money(displayPrice)} facturați anual · reducere 10%` : 'Abonament lunar, cu reînnoire automată.'}
        </p>
        {!plan.comingSoon && <BcrDiscountCheckbox checked={bcrDiscount} onChange={onBcrDiscountChange} />}
      </div>

      <div>
        <p className="s-plan__intro">{plan.intro}</p>
        <ul className="s-plan__features s-plan__features--2">
          {plan.features.map((feature, index) => (
            <PlanFeatureItem key={index} feature={{ ...feature, text: undefined }} showPartnerLogo={false} />
          ))}
        </ul>
      </div>

      {addons.length > 0 && (
        <div className="s-plan__options">
          <p className="s-plan__intro">{addons.every((addon) => addon.included) ? 'Automatizări incluse' : 'Opțiuni suplimentare'}</p>
          {addons.map((addon) => (
            <div key={addon.key} className="s-option">
              {addon.included ? (
                <span className="s-option__name">{addon.title}</span>
              ) : (
                <label className="s-option__name s-option__check">
                  <input
                    type="checkbox"
                    checked={selectedAddons.includes(addon.key)}
                    onChange={(event) => {
                      const checked = event.target.checked
                      setSelectedAddons((previous) => (checked ? [...previous, addon.key] : previous.filter((key) => key !== addon.key)))
                    }}
                  />
                  {addon.title}
                </label>
              )}
              <span className={cx('s-option__price', addon.included && 's-option__price--included')}>
                {addon.included ? 'Inclus' : `+${money(addon.monthlyLei)}/lună`}
              </span>
              <Tip label={`Detalii ${addon.title}`}>{`${addon.text} ${addon.alternative ?? ''}`}</Tip>
            </div>
          ))}
          {fleet && (
            <>
              <FleetOption title="Anunțuri suplimentare" price={`+${money(FLEET_EXTRA_AD_LEI)}/lună / anunț`} value={extraAds} onChange={setExtraAds} />
              <FleetOption title="Anunțuri anonimizate" price={`${money(FLEET_ANONYMIZATION_LEI)} / anunț · plată unică`} value={anonymousAds} onChange={setAnonymousAds} />
            </>
          )}
        </div>
      )}

      <div className="s-plan__foot">
        {!plan.comingSoon && (
          <div aria-live="polite" className="s-plan__total">
            <SummaryLine label={annual ? 'Total anual' : 'Total lunar'} value={money(total)} emphasized />
            {extraMonthly > 0 && annual && <p className="s-plan__fine">Opțiuni facturate separat: {money(extraMonthly)}/lună.</p>}
            {anonymousAds > 0 && <SummaryLine label={`Plată unică anonimizare (${anonymousAds})`} value={money(anonymousAds * FLEET_ANONYMIZATION_LEI)} />}
          </div>
        )}
        <div className="s-plan__links">
          <button type="button" onClick={() => setDetailsOpen(true)}>
            Detalii și calcul
          </button>
          {!plan.comingSoon && (
            <button type="button" onClick={() => setPartnersOpen(true)}>
              Beneficii parteneri
            </button>
          )}
        </div>
        <Button onClick={onStart} disabled={plan.comingSoon} variant="ink" size="xl" block>
          {plan.cta}
        </Button>
        <p className="s-plan__fine">
          {plan.comingSoon
            ? 'Prețul și condițiile vor fi anunțate la lansare.'
            : fleet
              ? '10 anunțuri incluse · 0% comision din chirii.'
              : plan.recommended
                ? 'Open Banking și automatizarea casei de marcat sunt incluse.'
                : 'Depunerea declarațiilor fiscale nu este inclusă.'}
        </p>
      </div>

      <PricingPartnersDialog audience={plan.audience} open={partnersOpen} onClose={() => setPartnersOpen(false)} />
      <Dialog open={detailsOpen} onClose={() => setDetailsOpen(false)} title={`${plan.title} — detalii`} closeLabel="Închide detaliile" width={600}>
        <div className="p-stack">
          <p className="p-muted">{plan.summary}</p>
          <div>
            <p className="s-plan__intro">{plan.intro}</p>
            <ul className="s-plan__features s-plan__features--loose">
              {plan.features.map((feature, index) => (
                <PlanFeatureItem key={index} feature={feature} showPartnerLogo={false} />
              ))}
            </ul>
          </div>
          {addons.map((addon) => (
            <div key={addon.key}>
              <strong>
                {addon.title} · {addon.included ? 'inclus' : `+${money(addon.monthlyLei)}/lună`}
              </strong>
              <p className="p-small p-muted">{addon.text}</p>
              <p className="p-small p-muted">{addon.alternative}</p>
            </div>
          ))}
          {!plan.comingSoon && (
            <div className="s-plan__total">
              <SummaryLine label={annual ? 'Abonament anual, cu reducere 10%' : plan.title} value={money(basePrice)} />
              {bcrDiscount && <SummaryLine label={annual ? 'BCR: 50 lei × 6 luni, în primul an' : 'BCR: reducere lunară, timp de 6 luni'} value={`−${money(discount)}`} />}
              {selected.map((addon) => (
                <SummaryLine key={addon.key} label={addon.title} value={`+${money(addon.monthlyLei)}/lună`} />
              ))}
              {extraAds > 0 && <SummaryLine label={`Anunțuri suplimentare (${extraAds})`} value={`+${money(extraAds * FLEET_EXTRA_AD_LEI)}/lună`} />}
              <SummaryLine label={annual ? 'Total anual' : 'Total lunar'} value={money(total)} emphasized />
              {annual && <p className="s-plan__fine">Reducerea de 10% se aplică abonamentului. Opțiunile suplimentare se facturează lunar, separat.</p>}
              {anonymousAds > 0 && <SummaryLine label={`Plată unică anonimizare (${anonymousAds})`} value={money(anonymousAds * FLEET_ANONYMIZATION_LEI)} />}
            </div>
          )}
          <p className="p-small p-muted">{plan.footnote}</p>
        </div>
      </Dialog>
    </article>
  )
}

function FleetOption({ title, price, value, onChange }: { title: string; price: string; value: number; onChange: (value: number) => void }) {
  return (
    <div className="s-option">
      <div className="s-option__name">
        <span>{title}</span>
        <small>{price}</small>
      </div>
      <div className="s-stepper">
        <IconButton icon={LuMinus} size="sm" outline label={`Scade ${title.toLowerCase()}`} disabled={value === 0} onClick={() => onChange(Math.max(0, value - 1))} />
        <output aria-label={title}>{value}</output>
        <IconButton icon={LuPlus} size="sm" outline label={`Adaugă ${title.toLowerCase()}`} onClick={() => onChange(value + 1)} />
      </div>
    </div>
  )
}

function SummaryLine({ label, value, emphasized = false }: { label: string; value: string; emphasized?: boolean }) {
  return (
    <div className={cx('s-sum', emphasized && 's-sum--total')}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}
