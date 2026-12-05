import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { LuArrowLeftRight, LuCheck, LuExternalLink } from 'react-icons/lu'

import { PFA_PATHS } from '../../../../config/pfaNavigation'
import { stripeService, subscriptionPlansFor, type AddonKey, type PlanKey, type SubscriptionResponse } from '../../../../services/stripe.service'
import { cycleLabel, formatRomanianDate, nextBillingDate as projectNextBilling } from '../../../../utils/billing'
import { Badge, Button, Card, Check, Loading, Note, Page, PageHeader, PolicyCheck, Status, useToast } from '../../pfa-ui'

/** Abonamentul: planul curent, opțiunile PFAlone și schimbarea planului. */
export function SubscriptionPage() {
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [sub, setSub] = useState<SubscriptionResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [showPlans, setShowPlans] = useState(false)
  const [policy, setPolicy] = useState(false)
  const [addonChoice, setAddonChoice] = useState<AddonKey[] | null>(null)

  // Întoarcerea de la Stripe: anunțul o dată, apoi parametrul dispare din URL.
  useEffect(() => {
    if (params.get('plan_changed') !== '1') return
    toast('Plata a fost înregistrată. Noul abonament este activ.', 'success')
    const next = new URLSearchParams(params)
    next.delete('plan_changed')
    setParams(next, { replace: true })
  }, [params, setParams, toast])

  useEffect(() => {
    stripeService
      .getSubscriptionStatus()
      .then(setSub)
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <Loading />

  const cycle = sub?.billingCycle === 'Annual' ? 'annual' : 'monthly'
  const plans = subscriptionPlansFor(cycle)
  const currentKey: PlanKey = sub?.plan ?? 'pfa-full'
  const current = plans.find((p) => p.key === currentKey) ?? plans[0]
  const nextBilling = sub?.nextBillingDateUtc ? new Date(sub.nextBillingDateUtc) : projectNextBilling(new Date(), sub?.billingCycle ?? 'Monthly')

  const paidAddons: AddonKey[] = [...(sub?.hasOpenBankingAddon ? (['open-banking'] as const) : []), ...(sub?.hasCashRegisterAddon ? (['cash-register'] as const) : [])]
  const chosen = addonChoice ?? paidAddons
  const trialEnds = sub?.openBankingTrialEndsAtUtc && new Date(sub.openBankingTrialEndsAtUtc) > new Date() ? new Date(sub.openBankingTrialEndsAtUtc) : null
  const addonsChanged = chosen.length !== paidAddons.length || chosen.some((k) => !paidAddons.includes(k))
  const toggle = (key: AddonKey) => setAddonChoice(chosen.includes(key) ? chosen.filter((k) => k !== key) : [...chosen, key])

  const checkout = (key: PlanKey, addons: AddonKey[] = []) => {
    if (!policy) return
    const origin = window.location.origin
    stripeService
      .redirectToPlan(key, `${origin}${PFA_PATHS.svcSubscriptions}?plan_changed=1`, `${origin}${PFA_PATHS.svcSubscriptions}`, { isPlanChange: true, cycle, addons })
      .catch(() => toast('Nu am putut deschide plata. Încearcă din nou.', 'error'))
  }

  return (
    <Page>
      <PageHeader
        title="Abonament"
        actions={
          <Button variant="ghost" icon={LuExternalLink} href="https://billing.stripe.com/p/login/test_00g">
            Facturi Stripe
          </Button>
        }
      />

      <div className="p-plan">
        <div className="p-plan__head">
          <div>
            <div className="p-row" style={{ gap: 8 }}>
              <span className="p-plan__name">{current.title}</span>
              <Status tone="pos">Activ</Status>
            </div>
            <div className="p-plan__price">{current.price}</div>
          </div>
          <Button icon={LuArrowLeftRight} onClick={() => setShowPlans((v) => !v)}>
            Schimbă planul
          </Button>
        </div>
        <dl className="p-kv">
          <dt>Următoarea plată</dt>
          <dd>
            {formatRomanianDate(nextBilling)} · {cycleLabel(sub?.billingCycle)}
          </dd>
        </dl>
        <ul className="p-ticks">
          {current.list.map((feat) => (
            <li key={feat}>
              <LuCheck aria-hidden />
              {feat}
            </li>
          ))}
        </ul>

        {currentKey === 'pfalone' && current.addons.length > 0 && (
          <div className="p-plan__addons">
            <span className="p-label">Opțiuni</span>
            {current.addons.map((addon) => (
              <Check key={addon.key} checked={chosen.includes(addon.key)} onChange={() => toggle(addon.key)}>
                {addon.title} · <b className="p-num">+{addon.monthlyLei} lei / lună</b>
                {addon.key === 'open-banking' && trialEnds && !chosen.includes('open-banking') && <> · gratuit până la {formatRomanianDate(trialEnds)}</>}
              </Check>
            ))}
            {addonsChanged && (
              <div className="p-stack p-stack--sm" style={{ alignItems: 'flex-start' }}>
                <PolicyCheck checked={policy} onChange={setPolicy} />
                <Button variant="primary" size="sm" disabled={!policy} onClick={() => checkout('pfalone', chosen)}>
                  Actualizează opțiunile
                </Button>
              </div>
            )}
          </div>
        )}
      </div>

      {showPlans && (
        <Card title="Celelalte planuri">
          <div className="p-stack">
            <div className="p-grid p-grid--2">
              {plans.map((plan) => {
                const isCurrent = plan.key === currentKey
                return (
                  <div key={plan.key} className="p-plan-option" data-current={isCurrent || undefined}>
                    <div className="p-row" style={{ gap: 8, justifyContent: 'space-between' }}>
                      <span className="p-strong">{plan.title}</span>
                      {plan.highlighted && <Badge tone="accent">Popular</Badge>}
                    </div>
                    <div className="p-plan-option__price">{plan.price}</div>
                    <Button variant={isCurrent ? 'secondary' : 'primary'} block disabled={isCurrent || !policy} onClick={() => checkout(plan.key)}>
                      {isCurrent ? 'Plan curent' : 'Treci la acest plan'}
                    </Button>
                  </div>
                )
              })}
            </div>
            <PolicyCheck checked={policy} onChange={setPolicy} />
          </div>
        </Card>
      )}
      {!showPlans && sub == null && <Note tone="neutral">Nu am putut citi abonamentul.</Note>}
    </Page>
  )
}
