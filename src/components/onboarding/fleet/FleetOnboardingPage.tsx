import { STRIPE_PUBLIC_KEY } from '../../../lib/runtimeConfig'
import { useCallback, useEffect, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { loadStripe } from '@stripe/stripe-js'
import {
  EmbeddedCheckout,
  EmbeddedCheckoutProvider,
} from '@stripe/react-stripe-js'
import { useAppSelector } from '../../../store/hooks'
import { SRL_ROOT } from '../../../config/srlNavigation'
import { ANNUAL_DISCOUNT } from '../../../data/plans'
import { BILLING_SRL_PLANS as SRL_PLANS } from '../../../data/billingPlans'
import { DiscountCodeField } from '../../dashboard/srl/DiscountCodeField'
import { PlanCard } from '../../pricing/PlanCard'
import { PlanPrice } from '../../pricing/PlanPrice'
import { Switcher } from '../../pricing/Switcher'
import {
  fleetOnboardingService,
  type FleetInput,
  type FleetState,
} from '../../../services/fleetOnboarding.service'
import { getErrorMessage } from '../../../utils/errorHandler'
import { authService } from '../../../services/auth.service'
import { ROUTES } from '../../../constants/routes'
import { AutoContinue } from '../AutoContinue'
import { OnboardingCard } from '../micro/OnboardingCard'
import type { MicroStepIcon } from '../microStepTypes'
import { Button, Check, Field, Input, Note, Select, Spinner, useMediaQuery } from '../../dashboard/pfa-ui'
import { OnboardingChrome } from '../shell/OnboardingChrome'
import { StepIntroCard } from '../shell/StepIntroCard'
import type { StepView } from '../stepModel'
import { FLEET_STEPS, FLEET_STEP_INTRO, fleetStepViews, nextFleetStep, previousFleetStep } from './fleetSteps'
import { FleetContactVerification } from './FleetContactVerification'
import { FleetBankStep } from './FleetConnections'

const stripePromise = loadStripe(STRIPE_PUBLIC_KEY)

/** Iconița din capul cardului, pe pas. Aceleași chei ca la PFA, ca ecranele să se citească la fel. */
const FLEET_STEP_ICONS: Record<string, MicroStepIcon> = {
  firma: 'folder',
  administrator: 'user',
  flota: 'car',
  banca: 'idCard',
  abonament: 'checkCircle',
  plata: 'checkCircle',
}

const positions = [
  'Administrator',
  'Asociat',
  'Manager flotă',
  'Manager operațional',
  'Angajat',
  'Altă funcție',
]
const money = (bani: number) =>
  (bani / 100).toLocaleString('ro-RO', {
    minimumFractionDigits: bani % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })

export default function FleetOnboardingPage() {
  const role = useAppSelector((s) => s.auth.role)
  const navigate = useNavigate()
  // Aceeași ruptură ca la PFA: sub 900px rail-ul devine bara mobilă de pași.
  const isMobile = useMediaQuery('(max-width: 899.95px)')
  const [params] = useSearchParams()
  const [state, setState] = useState<FleetState | null>(null)
  const [step, setStep] = useState(0)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const refresh = useCallback(async () => {
    setState(await fleetOnboardingService.get())
  }, [])
  useEffect(() => {
    let cancelled = false
    fleetOnboardingService
      .get()
      .then((value) => {
        if (cancelled) return
        setState(value)
        setStep(nextFleetStep(value.progress.completedStep))
      })
      .catch((e) => {
        if (!cancelled)
          setError(getErrorMessage(e, 'Nu am putut încărca configurarea.'))
      })
    return () => {
      cancelled = true
    }
  }, [])
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [step])
  useEffect(() => {
    if (!params.has('payment') || state?.dashboardAllowed) return
    const timer = window.setInterval(() => {
      void refresh().catch(() =>
        setError('Confirmarea plății întârzie. Poți reîncerca verificarea.'),
      )
    }, 4000)
    return () => window.clearInterval(timer)
  }, [params, state?.dashboardAllowed, refresh])
  /*
   * Plata confirmată de server ⇒ direct în dashboard.
   *
   * Configurarea nu mai are ce cere: contul e complet și abonamentul activ. Ecranul de dinainte
   * era o recapitulare cu un buton „Intră în dashboard" — un click în plus după singurul lucru
   * pe care omul tocmai îl făcuse. Merge și la o revenire pe /onboarding-srl: dacă totul e gata,
   * pagina n-are niciun rol.
   *
   * Fără buclă cu `FleetAccessGate`: ambele citesc același `dashboardAllowed`, din același
   * răspuns, deci nu se pot contrazice.
   */
  useEffect(() => {
    if (state?.dashboardAllowed) navigate(SRL_ROOT, { replace: true })
  }, [state?.dashboardAllowed, navigate])
  const save = async (input: FleetInput) => {
    setBusy(true)
    setError('')
    try {
      const next = await fleetOnboardingService.save(input)
      setState(next)
      if (input.step !== 1 || input.confirmCompany)
        setStep(nextFleetStep(input.step))
      return true
    } catch (e) {
      setError(getErrorMessage(e, 'Nu am putut salva. Încearcă din nou.'))
      return false
    } finally {
      setBusy(false)
    }
  }
  if (role !== 'CarPoster') return <Navigate to="/app" replace />
  if (state?.legacyAccount) return <Navigate to={SRL_ROOT} replace />

  // Navigarea prin rail se închide când nu mai are ce muta: la checkout deschis sau după acces.
  const navigationLocked =
    busy || !state || state.dashboardAllowed || !!state.progress.checkoutAttemptId
  const stepViews = fleetStepViews(
    step || 1,
    state?.progress.completedStep ?? 0,
    navigationLocked,
  )
  const defIndex = Math.max(0, FLEET_STEPS.findIndex((s) => s.server === (step || 1)))
  const def = FLEET_STEPS[defIndex]
  const goToStep = (target: StepView) => {
    const found = FLEET_STEPS.find((s) => s.key === target.key)
    if (!found) return
    setStep(found.server)
    setError('')
  }
  const canGoBack =
    step > 1 && !state?.progress.checkoutAttemptId && !params.has('payment')
  const goBack = () => {
    if (!canGoBack) return
    setStep(previousFleetStep(step))
    setError('')
  }
  const handleLogout = () => {
    authService.logout()
    navigate(ROUTES.login)
  }

  return (
    <OnboardingChrome
      steps={stepViews}
      activeKey={def?.key ?? null}
      onSelectStep={goToStep}
      stepPosition={defIndex + 1}
      stepTotal={FLEET_STEPS.length}
      stepLabel={def?.label ?? null}
      canGoBack={canGoBack}
      onBack={goBack}
      onLogout={handleLogout}
      brandCaption="Onboarding SRL"
      isMobile={isMobile}
    >
      {error && (
        <div className="o-fleeterr">
          <Note
            tone="neg"
            actions={
              !state ? (
                <Button size="sm" onClick={() => window.location.reload()}>
                  Reîncearcă
                </Button>
              ) : undefined
            }
          >
            {error}
          </Note>
        </div>
      )}

      {!state ? (
        !error && (
          <div className="o-waiting">
            <Spinner size="lg" />
            <p>Se încarcă...</p>
          </div>
        )
      ) : state.dashboardAllowed ? (
        // Efectul de mai sus tocmai a cerut navigarea; ecranul ăsta se vede o clipă, între
        // confirmarea plății și dashboard. Nu e o recapitulare — e continuarea așteptării.
        <div className="o-waiting">
          <Spinner size="lg" />
          <p>Plata e confirmată. Te ducem în dashboard...</p>
        </div>
      ) : (
        <>
          <StepIntroCard
            stepKey={def?.key ?? null}
            position={defIndex + 1}
            total={FLEET_STEPS.length}
            label={def?.label ?? null}
            estimate={null}
            intros={FLEET_STEP_INTRO}
          />

          {params.has('payment') && !state.progress.completedAtUtc ? (
            <OnboardingCard eyebrow="PLATĂ" icon="checkCircle" title="Așteptăm confirmarea plății.">
              <div className="o-stack" style={{ gap: 16 }}>
                <p className="o-small">Accesul se activează automat după confirmare.</p>
                <div className="o-yesno">
                  <Button
                    onClick={() => void refresh().catch((e) => setError(getErrorMessage(e, 'Nu am putut verifica plata.')))}
                  >
                    Verifică plata
                  </Button>
                  <Button variant="ghost" onClick={() => window.location.assign('/onboarding-srl')}>
                    Revino la configurare
                  </Button>
                </div>
              </div>
            </OnboardingCard>
          ) : (
            <OnboardingCard eyebrow={def?.eyebrow ?? 'SRL'} icon={FLEET_STEP_ICONS[def?.key ?? ''] ?? 'folder'} title={def?.title ?? ''}>
              <FleetStep key={step} step={step} state={state} busy={busy} save={save} refresh={refresh} />
            </OnboardingCard>
          )}
        </>
      )}
    </OnboardingChrome>
  )
}

interface StepProps {
  step: number
  state: FleetState
  busy: boolean
  save: (input: FleetInput) => Promise<boolean>
  refresh: () => Promise<void>
}
function FleetStep({ step, state, busy, save, refresh }: StepProps) {
  const p = state.progress
  const [cui, setCui] = useState(p.company?.cui ?? '')
  const [searching, setSearching] = useState(false)
  const [firstName, setFirstName] = useState(state.firstName)
  const [lastName, setLastName] = useState(state.lastName)
  const [position, setPosition] = useState(
    p.position && positions.includes(p.position)
      ? p.position
      : p.position
        ? 'Altă funcție'
        : '',
  )
  const [other, setOther] = useState(p.position ?? '')
  const [platforms, setPlatforms] = useState(p.platforms)
  const [count, setCount] = useState(String(p.vehicleCount))
  const [cycle, setCycle] = useState<'Monthly' | 'Annual'>(p.cycle === 'Annual' ? 'Annual' : 'Monthly')
  const company = searching ? null : (p.pendingCompany ?? p.company)
  if (step === 1)
    return (
      <div className="o-stack o-full" style={{ gap: 20 }}>
        {!company ? (
          <>
            <p className="o-q">Introdu CUI-ul firmei, iar noi vom completa automat datele disponibile.</p>
            <Field label="CUI / CIF" htmlFor="fleet-cui">
              <Input id="fleet-cui" value={cui} onChange={(e) => setCui(e.target.value)} />
            </Field>
            <Button
              variant="primary"
              disabled={busy || !cui.trim()}
              onClick={async () => {
                if (await save({ step: 1, cui })) setSearching(false)
              }}
            >
              Verifică firma
            </Button>
          </>
        ) : (
          <>
            <h3 className="o-company">{company.name}</h3>
            <dl className="o-facts">
              {Object.entries({
                CUI: company.cui,
                'Nr. Registrul Comerțului': company.registrationNumber,
                'Sediu social': company.address,
                Județ: company.county,
                Localitate: company.city,
                'Cod poștal': company.postalCode,
                'Cod CAEN principal': company.caen,
                'Data înregistrării': company.registrationDate,
                'Status firmă': company.status,
                'Plătitor TVA': company.vatPayer ? 'Da' : 'Nu',
                'TVA la încasare': company.vatOnCollection == null ? null : company.vatOnCollection ? 'Da' : 'Nu',
              }).map(([label, value]) => (
                <div key={label} style={{ display: 'contents' }}>
                  <dt>{label}</dt>
                  <dd>{value || 'Indisponibil în ANAF'}</dd>
                </div>
              ))}
            </dl>
            <p className="o-q">Aceasta este firma ta?</p>
            <Button variant="primary" disabled={busy} onClick={() => void save({ step: 1, confirmCompany: true })}>
              Da, e firma mea
            </Button>
            {!p.company && (
              <Button variant="ghost" disabled={busy} onClick={() => setSearching(true)}>
                Caută altă firmă
              </Button>
            )}
          </>
        )}
      </div>
    )
  if (step === 2) {
    const contactReady =
      Boolean(firstName.trim() && lastName.trim() && position) &&
      (position !== 'Altă funcție' || Boolean(other.trim())) &&
      !(state.contactVerificationRequired && !state.phoneVerified)
    return (
      <AutoContinue
        ready={contactReady}
        busy={busy}
        restartKey={JSON.stringify([firstName, lastName, position, other, state.phoneVerified])}
        onContinue={() => void save({ step: 2, firstName, lastName, position, otherPosition: other })}
        reasons={[
          state.contactVerificationRequired && !state.phoneVerified
            ? 'Completează numele, funcția și verifică telefonul.'
            : 'Completează numele și funcția.',
        ]}
      >
        <FleetContactVerification state={state} refresh={refresh} />
        <div className="o-stack o-full" style={{ gap: 16 }}>
          <Field label="Prenume" htmlFor="fleet-first">
            <Input id="fleet-first" value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="given-name" />
          </Field>
          <Field label="Nume" htmlFor="fleet-last">
            <Input id="fleet-last" value={lastName} onChange={(e) => setLastName(e.target.value)} autoComplete="family-name" />
          </Field>
          <Field label="Funcția în companie" htmlFor="fleet-position">
            <Select id="fleet-position" value={position} onValueChange={setPosition} placeholder="Alege funcția" options={positions.map((item) => ({ value: item, label: item }))} />
          </Field>
          {position === 'Altă funcție' && (
            <Field label="Funcția ta" htmlFor="fleet-other">
              <Input id="fleet-other" value={other} onChange={(e) => setOther(e.target.value)} />
            </Field>
          )}
        </div>
      </AutoContinue>
    )
  }
  if (step === 3) {
    const countValid = count !== '' && Number.isInteger(Number(count)) && Number(count) >= 0
    return (
      <AutoContinue
        ready={platforms.length > 0 && countValid}
        busy={busy}
        restartKey={JSON.stringify([platforms, count])}
        onContinue={() => void save({ step: 3, platforms, vehicleCount: Number(count) })}
        reasons={['Alege platformele și scrie câte mașini administrezi.']}
      >
        <p className="o-q">Cu ce platforme de ridesharing lucrează flota ta?</p>
        <div className="o-platforms">
          {['Uber', 'Bolt', 'Blue', 'BlackCab', 'Altele', 'Niciuna'].map((item) => (
            <Button
              key={item}
              aria-pressed={platforms.includes(item)}
              variant={platforms.includes(item) ? 'primary' : 'secondary'}
              size="lg"
              onClick={() =>
                setPlatforms((previous) =>
                  item === 'Niciuna'
                    ? ['Niciuna']
                    : previous.includes(item)
                      ? previous.filter((x) => x !== item)
                      : [...previous.filter((x) => x !== 'Niciuna'), item],
                )
              }
            >
              {item === 'Niciuna' ? 'Momentan cu niciuna' : item}
            </Button>
          ))}
        </div>
        <div className="o-full">
          <Field label="Câte mașini administrezi în prezent?" htmlFor="fleet-count" hint="Poți introduce 0 dacă firma încă își construiește flota.">
            <Input id="fleet-count" value={count} type="number" min={0} max={1000000} step={1} onChange={(e) => setCount(e.target.value)} />
          </Field>
        </div>
      </AutoContinue>
    )
  }
  if (step === 4)
    return (
      <FleetBankStep state={state} busy={busy} save={save} refresh={refresh} />
    )
  if (step === 6)
    return <FleetPlanStep state={state} busy={busy} cycle={cycle} onCycle={setCycle} save={save} />

  return <FleetPayment state={state} refresh={refresh} />
}

/**
 * Pasul de abonament, cu exact cardul de la alegerea planului PFA.
 *
 * Flota își desena propriul card — alt titlu, alt preț, altă listă — deci același pas arăta
 * diferit în funcție de tipul de cont. Diferența reală e doar prețul: PFA are trei planuri cu
 * reduceri care se compun, flota unul singur cu două cicluri, iar sumele vin de pe server.
 */
function FleetPlanStep({
  state,
  busy,
  cycle,
  onCycle,
  save,
}: {
  state: FleetState
  busy: boolean
  cycle: 'Monthly' | 'Annual'
  onCycle: (value: 'Monthly' | 'Annual') => void
  save: (input: FleetInput) => Promise<boolean>
}) {
  const p = state.progress
  const plan = SRL_PLANS[0]
  const annual = cycle === 'Annual'
  const listPriceLei = annual ? plan.pricing.annualTotalLei! : plan.pricing.monthlyLei
  const billedLei = (annual ? state.annualAmountBani : state.monthlyAmountBani) / 100
  const bcrActive = p.bcrEligibleAtUtc != null

  return (
    <div className="o-stack" style={{ gap: 24 }}>
      {/* Același comutator ca pe pagina publică de Abonamente și la alegerea planului PFA. */}
      <div className="o-centerrow">
        <Switcher
          value={annual ? 'Annual' : 'Monthly'}
          onChange={onCycle}
          options={[
            { value: 'Monthly', label: 'Lunar' },
            { value: 'Annual', label: 'Anual', badge: `-${Math.round(ANNUAL_DISCOUNT * 100)}%` },
          ]}
        />
      </div>

      <PlanCard
        title={plan.title}
        selected={p.cycle === cycle && p.completedStep >= 6}
        onSelect={() => void save({ step: 6, cycle })}
        disabled={busy}
        price={
          <PlanPrice
            monthlyLei={listPriceLei}
            unit={annual ? '/ an' : '/ lună'}
            // Reducerea vine de pe server, nu din bifa BCR a fluxului PFA: la flotă e o
            // eligibilitate confirmată de admin, cu altă formă pe lunar față de anual.
            discounted={false}
            amountLei={billedLei}
            note={
              bcrActive
                ? annual
                  ? `beneficiu BCR: 300 lei din prima factură, apoi ${plan.pricing.annualTotalLei!.toLocaleString('ro-RO')} lei/an`
                  : `beneficiu BCR: primele 6 luni, apoi ${plan.pricing.monthlyLei} lei/lună`
                : undefined
            }
            size="md"
          />
        }
        priceNote={annual ? plan.noteAnnual : plan.noteMonthly}
        belowPrice={
          p.bcrRequested && !bcrActive ? (
            <div style={{ marginTop: 12 }}>
              <Note>Beneficiul BCR se aplică după confirmarea eligibilității.</Note>
            </div>
          ) : undefined
        }
        summary={plan.summary}
        intro={plan.intro}
        features={plan.features.map((f) =>
          [f.prefix, f.strong, f.text].filter(Boolean).join(' '),
        )}
        footnote={plan.footnote}
        cta={plan.cta}
      />
    </div>
  )
}

function FleetPayment({
  state,
  refresh,
}: {
  state: FleetState
  refresh: () => Promise<void>
}) {
  const navigate = useNavigate()
  const [terms, setTerms] = useState(false)
  const [privacy, setPrivacy] = useState(false)
  const [secret, setSecret] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  /** Codul de reducere aflat pe plata deschisă. */
  const [code, setCode] = useState<string | null>(null)
  /** Reface plata cu codul; un cod greșit lasă plata de dinainte pe loc. */
  const applyCode = async (next: string) => {
    setBusy(true)
    setError('')
    try {
      setSecret((await fleetOnboardingService.checkout(next)).clientSecret)
      setCode(next)
    } catch (e) {
      setError(getErrorMessage(e, 'Nu am putut aplica codul de reducere.'))
    } finally {
      setBusy(false)
    }
  }
  const pay = async () => {
    setBusy(true)
    setError('')
    try {
      if (!state.progress.checkoutAttemptId)
        await fleetOnboardingService.save({
          step: 7,
          termsAccepted: terms,
          privacyAccepted: privacy,
        })
      await refresh()
      setSecret((await fleetOnboardingService.checkout()).clientSecret)
    } catch (e) {
      setError(getErrorMessage(e, 'Nu am putut deschide plata.'))
    } finally {
      await refresh().catch(() => undefined)
      setBusy(false)
    }
  }
  const annual = state.progress.cycle === 'Annual'
  const discounted = state.amountDueBani < state.regularAmountBani

  return (
    <div className="o-stack" style={{ gap: 20 }}>
      {/*
        Prețul prin `PlanPrice`, ca peste tot în produs. Aici era scris de mână, cu fontul de
        titlu și o scară proprie — singurul loc din onboarding unde apărea alt font în interiorul
        unui card.
      */}
      <div>
        <p className="o-small">
          Fleet · {annual ? 'abonament anual' : 'abonament lunar'} · {state.progress.company?.name}
        </p>
        <PlanPrice
          monthlyLei={state.regularAmountBani / 100}
          unit={annual ? '/ an' : '/ lună'}
          discounted={false}
          amountLei={state.amountDueBani / 100}
          note={
            annual
              ? `reînnoire anuală la ${money(state.regularAmountBani)} lei`
              : discounted
                ? '249 lei/lună în primele 6 luni, apoi 299 lei/lună'
                : 'reînnoire lunară la 299 lei'
          }
          size="md"
        />
      </div>

      {discounted && <Note tone="pos">Beneficiu BCR · −{money(state.regularAmountBani - state.amountDueBani)} lei</Note>}
      {!secret ? (
        <>
          <Check checked={terms} onChange={setTerms}>
            Am citit și accept{' '}
            <a href="/termeni-si-conditii" target="_blank" rel="noopener noreferrer" className="o-inlink">
              Termenii și Condițiile
            </a>
          </Check>
          <Check checked={privacy} onChange={setPrivacy}>
            Am citit{' '}
            <a href="/privacy-policy" target="_blank" rel="noopener noreferrer" className="o-inlink">
              Politica de Confidențialitate
            </a>
          </Check>
          <Button variant="primary" size="lg" disabled={busy || !terms || !privacy} onClick={() => void pay()}>
            Plătește și intră în RIDElance
          </Button>
        </>
      ) : (
        <div>
          <DiscountCodeField busy={busy} applied={code} onApply={(next) => void applyCode(next)} />
          <EmbeddedCheckoutProvider
            key={secret}
            stripe={stripePromise}
            options={{ clientSecret: secret, onComplete: () => navigate('/onboarding-srl?payment=returned', { replace: true }) }}
          >
            <EmbeddedCheckout />
          </EmbeddedCheckoutProvider>
        </div>
      )}
      {error && <Note tone="neg">{error}</Note>}
      {state.progress.checkoutAttemptId && (
        <Button
          variant="ghost"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            setError('')
            try {
              await fleetOnboardingService.cancelCheckout()
              setSecret('')
              await refresh()
            } catch (e) {
              setError(getErrorMessage(e, 'Nu am putut închide sesiunea de plată.'))
            } finally {
              setBusy(false)
            }
          }}
        >
          Anulează sesiunea și modifică abonamentul
        </Button>
      )}
    </div>
  )
}
