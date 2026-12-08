import { useEffect, useState } from 'react'
import { ROUTES } from '../../constants/routes'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { LuArrowRight, LuInfo } from 'react-icons/lu'
import { subscriptionPlansFor, type AddonKey, type PlanKey, stripeService } from '../../services/stripe.service'
import { canAccessDashboard } from '../../utils/clientOnboarding'
import { ANNUAL_DISCOUNT, type BillingCycle } from '../../data/plans'
import { Switcher } from '../pricing/Switcher'
import { BcrDiscountCheckbox } from '../pricing/BcrDiscountCheckbox'
import { PlanCard } from '../pricing/PlanCard'
import { PlanPrice } from '../pricing/PlanPrice'
import { bcrDiscountedLei, readBcrDiscountIntent, writeBcrDiscountIntent } from '../../data/bcrDiscount'
import { advanceCreditFor, ONBOARDING_ADVANCE_LEI } from '../../data/onboardingAdvance'
import { TermsAcceptance } from '../common/TermsAcceptance'
import { PaymentPolicyAcceptance } from '../common/PaymentPolicyAcceptance'
import { AuthAlert, PageSpinner } from './shell/authUi'

export default function SubscriptionSelectPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [selected, setSelected] = useState<PlanKey | null>(null)
  const [termsAccepted, setTermsAccepted] = useState(false)
  const [paymentPolicyAccepted, setPaymentPolicyAccepted] = useState(false)
  const [cycle, setCycle] = useState<BillingCycle>('monthly')
  const plans = subscriptionPlansFor(cycle)
  const isSuspendedAccount = searchParams.get('reason') === 'suspended'
  const [gateChecking, setGateChecking] = useState(true)
  const [checkoutError, setCheckoutError] = useState<string | null>(null)
  /**
   * Avansul din onboarding e plătit, deci primul abonament vine cu reducere.
   *
   * Se citește din același răspuns ca poarta de mai jos — nu dintr-un al doilea apel — ca pagina
   * să nu poată afișa o reducere pe care backendul n-o va aplica la checkout.
   */
  const [advancePaid, setAdvancePaid] = useState(false)
  // Pornește de la ce a bifat omul pe pagina publică, dacă a trecut pe acolo în sesiunea asta.
  const [bcrDiscount, setBcrDiscount] = useState(readBcrDiscountIntent)
  // Opțiunile PFAlone bifate. La PFA Full sunt incluse, deci nu se trimit.
  const [addons, setAddons] = useState<AddonKey[]>([])

  // Abonamentul se alege doar după onboarding complet; cu abonament activ → dashboard.
  useEffect(() => {
    stripeService
      .getSubscriptionStatus()
      .then((sub) => {
        if (sub && !sub.onboardingSectionsValidated) {
          navigate('/onboarding', { replace: true })
          return
        }
        if (canAccessDashboard(sub)) {
          navigate('/app/dashboard', { replace: true })
          return
        }
        setAdvancePaid(sub?.hasPaidInfiintare === true)
        setGateChecking(false)
      })
      .catch(() => setGateChecking(false))
  }, [navigate])

  const handleSelect = (key: PlanKey) => {
    // Opțiunile țin de PFAlone: trecerea pe alt plan le golește.
    if (key !== selected) setAddons([])
    setSelected(key)
    stripeService.setSelectedPlan(key)
  }

  const handleContinue = () => {
    if (!selected || !termsAccepted || !paymentPolicyAccepted) return
    setCheckoutError(null)
    stripeService.redirectToPlan(selected, undefined, undefined, { cycle, bcrDiscountRequested: bcrDiscount, addons }).catch(() => {
      setCheckoutError('Nu am putut deschide plata. Încearcă din nou în câteva momente.')
    })
  }

  if (gateChecking) return <PageSpinner />

  return (
    <div className="a-plans">
      <div className="a-plans__inner">
        <h1 className="a-plans__title">Alege abonamentul tău</h1>

        {isSuspendedAccount && (
          <AuthAlert severity="warning" className="a-plans__note">
            Contul tău este suspendat. Pentru reactivare, alege un abonament sau contactează suportul dacă ai nevoie de ajutor.
          </AuthAlert>
        )}

        {checkoutError && (
          <AuthAlert severity="error" className="a-plans__note">
            {checkoutError}
          </AuthAlert>
        )}

        <div className="a-plans__info">
          <LuInfo aria-hidden />
          <p>
            {/*
              Banda spune de unde vine reducerea de pe carduri. Fără ea, prețurile de început ar
              fi arătat ca o promoție oarecare, nu ca banii pe care omul i-a dat deja la început.
            */}
            {advancePaid
              ? `Avansul de ${ONBOARDING_ADVANCE_LEI} lei plătit la înrolare se scade din primul abonament — vezi pe fiecare plan cât plătești la început. Din luna următoare, prețul e cel normal.`
              : 'Abonamentul se activează imediat după plată — nu mai aștepți nimic. Îl poți anula oricând din contul tău.'}
          </p>
        </div>

        {/* Lunar sau anual — aceeași alegere ca pe pagina publică de Abonamente. */}
        <Switcher
          value={cycle}
          onChange={setCycle}
          options={[
            { value: 'monthly', label: 'Lunar' },
            { value: 'annual', label: 'Anual', badge: `-${Math.round(ANNUAL_DISCOUNT * 100)}%` },
          ]}
        />

        <div className="a-plans__grid">
          {plans.map((plan) => (
            <PlanCard
              key={plan.key}
              title={plan.title}
              selected={selected === plan.key}
              highlighted={plan.highlighted}
              onSelect={() => handleSelect(plan.key)}
              price={
                <PlanPrice
                  monthlyLei={plan.monthlyLei}
                  unit={plan.priceUnit}
                  discounted={bcrDiscount}
                  size="md"
                  // Doar pe plata lunară: reducerea se aplică pe primele facturi, iar la plata
                  // anuală „prima lună" nu e o factură separată — ar fi o promisiune ambiguă.
                  //
                  // Calculat pe suma chiar facturată: cu bifa BCR pusă, cuponul avansului se
                  // aplică peste prețul deja redus, deci pe el trebuie socotit.
                  advanceCredit={
                    advancePaid && cycle === 'monthly'
                      ? advanceCreditFor(plan.key, bcrDiscount ? bcrDiscountedLei(plan.monthlyLei) : plan.monthlyLei)
                      : null
                  }
                />
              }
              priceNote={plan.priceNote}
              belowPrice={
                <>
                  <BcrDiscountCheckbox
                    checked={bcrDiscount}
                    onChange={(next) => {
                      setBcrDiscount(next)
                      writeBcrDiscountIntent(next)
                    }}
                    stopPropagation
                  />
                  {plan.addons.some((addon) => !addon.included) && (
                    // Bifa nu selectează cardul prin click, dar o opțiune bifată alege planul.
                    <div onClick={(event) => event.stopPropagation()} className="a-plans__addons">
                      {plan.addons.some((addon) => addon.key === 'open-banking' && !addon.included) && (
                        // Open Banking se conectează în onboarding și merge gratuit prima lună;
                        // după, îl întrebăm dacă îl plătește.
                        <p className="a-plans__addon">
                          Open Banking · <b>gratuit prima lună</b>
                        </p>
                      )}
                      {plan.addons
                        .filter((addon) => !addon.included && addon.key !== 'open-banking')
                        .map((addon) => (
                          <label key={addon.key} className="a-check a-plans__addon">
                            <input
                              type="checkbox"
                              checked={selected === plan.key && addons.includes(addon.key)}
                              onChange={(event) => {
                                const checked = event.target.checked
                                handleSelect(plan.key)
                                setAddons((previous) =>
                                  checked ? [...previous.filter((k) => k !== addon.key), addon.key] : previous.filter((k) => k !== addon.key),
                                )
                              }}
                            />
                            <span>
                              {addon.title} · <b>+{addon.monthlyLei} lei / lună</b>
                            </span>
                          </label>
                        ))}
                    </div>
                  )}
                </>
              }
              summary={plan.summary}
              intro={plan.intro}
              features={plan.list}
              footnote={plan.footnote}
              cta={plan.cta}
            />
          ))}
        </div>

        <div className="a-plans__cta">
          <TermsAcceptance checked={termsAccepted} onChange={setTermsAccepted} />
          <PaymentPolicyAcceptance checked={paymentPolicyAccepted} onChange={setPaymentPolicyAccepted} />
          <button
            type="button"
            className="a-btn a-plans__go"
            disabled={!selected || !termsAccepted || !paymentPolicyAccepted}
            onClick={handleContinue}
          >
            {selected
              ? termsAccepted && paymentPolicyAccepted
                ? `Continuă cu ${plans.find((p) => p.key === selected)?.title}`
                : 'Acceptă politicile pentru a continua'
              : 'Selectează un plan pentru a continua'}
            <LuArrowRight aria-hidden />
          </button>
          <button type="button" className="a-link a-link--muted" onClick={() => navigate(ROUTES.login)}>
            ← Înapoi la autentificare
          </button>
        </div>
      </div>
    </div>
  )
}
