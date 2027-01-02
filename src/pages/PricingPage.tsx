import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { ROUTES } from '../constants/routes'
import { SitePage } from '../components/site/SitePage'
import { PublicPlanCard } from '../components/pricing/PublicPlanCard'
import { Switcher } from '../components/pricing/Switcher'
import { cx } from '../components/dashboard/pfa-ui'
import { readBcrDiscountIntent, writeBcrDiscountIntent } from '../data/bcrDiscount'
import { staticPageSeo, usePageSeo } from '../seo/pageSeo'
import { ANNUAL_DISCOUNT, plansFor, type Audience, type BillingCycle } from '../data/plans'
import { useAppSelector } from '../store/hooks'

const TITLE = 'Abonamente'
const SUBTITLE = 'Planuri simple. Beneficii reale. Sprijin complet.'

export function PricingPage() {
  usePageSeo(staticPageSeo(TITLE, '/abonamente-preturi', SUBTITLE))
  const navigate = useNavigate()
  const { accessToken, isInitialized } = useAppSelector((s) => s.auth)
  const [audience, setAudience] = useState<Audience>('pfa')
  const [cycle, setCycle] = useState<BillingCycle>('monthly')
  const [bcrDiscount, setBcrDiscount] = useState(readBcrDiscountIntent)
  const plans = plansFor(audience)

  const handleStart = () => {
    if (!isInitialized) return
    navigate(accessToken ? '/app' : ROUTES.login)
  }

  return (
    <SitePage
      thin="Alege-ți"
      bold="abonamentul."
      photo="car"
      aside={
        <div className="s-actions">
          <Switcher value={audience} onChange={setAudience} options={[{ value: 'pfa', label: 'PFA' }, { value: 'srl', label: 'SRL' }]} />
          <Switcher
            value={cycle}
            onChange={setCycle}
            options={[
              { value: 'monthly', label: 'Lunar' },
              { value: 'annual', label: 'Anual', badge: `-${Math.round(ANNUAL_DISCOUNT * 100)}%` },
            ]}
          />
        </div>
      }
    >
      <section className="s-section">
        <div className="s-container">
          <div className={cx('s-plans', plans.length === 2 && 's-plans--2')}>
            {plans.map((plan) => (
              <PublicPlanCard
                key={plan.key}
                plan={plan}
                cycle={cycle}
                onStart={handleStart}
                bcrDiscount={bcrDiscount}
                onBcrDiscountChange={(next) => {
                  setBcrDiscount(next)
                  writeBcrDiscountIntent(next)
                }}
              />
            ))}
          </div>
        </div>
      </section>
    </SitePage>
  )
}
