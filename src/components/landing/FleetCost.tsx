import { useEffect, useId, useRef, useState, type CSSProperties } from 'react'
import { LuArrowRight } from 'react-icons/lu'

import { Button } from '../dashboard/pfa-ui'
import { Switcher } from '../pricing/Switcher'
import { economyComparison } from '../../data/constants'
import { PFA_PLANS } from '../../data/plans'
import { Title } from '../site/Title'
import { prefersReducedMotion } from '../site/scroll'

const WEEKS = 48
const MIN = 1000
const MAX = 6000
const FULL = PFA_PLANS.find((plan) => plan.key === 'pfa-full')!
const FULL_YEAR = FULL.pricing.monthlyLei * 12

const lei = (value: number) => Math.round(value).toLocaleString('ro-RO')

type Commission = '10' | '15' | '20'
const COMMISSIONS: { value: Commission; label: string }[] = [
  { value: '10', label: '10%' },
  { value: '15', label: '15%' },
  { value: '20', label: '20%' },
]

/** Cifra alunecă spre noua valoare în loc să sară. */
function RollingNumber({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const shown = useRef(value)

  useEffect(() => {
    let frame = 0
    const from = shown.current
    const started = performance.now()
    const duration = prefersReducedMotion() ? 1 : 420
    const step = (now: number) => {
      const t = Math.min(1, (now - started) / duration)
      shown.current = from + (value - from) * (1 - (1 - t) ** 3)
      if (ref.current) ref.current.textContent = lei(shown.current)
      if (t < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [value])

  return <span ref={ref}>{lei(value)}</span>
}

/** Cât oprește o flotă dintr-un an de condus, față de abonament. */
export function FleetCost() {
  const [weekly, setWeekly] = useState(2500)
  const [commission, setCommission] = useState<Commission>('10')
  const sliderId = useId()

  const fleetYear = weekly * (Number(commission) / 100) * WEEKS
  const difference = fleetYear - FULL_YEAR

  return (
    <section className="s-section s-section--fill l-cost" data-tone="light" aria-labelledby="cost-title">
      <div className="s-container">
        <div className="l-cost__top">
          <Title id="cost-title" thin="Cât îți oprește flota" bold="într-un an?" />
          <div className="l-cost__controls">
            <div className="l-range">
              <label htmlFor={sliderId}>Încasezi pe săptămână</label>
              <output htmlFor={sliderId}>{lei(weekly)} lei</output>
              <input
                id={sliderId}
                type="range"
                min={MIN}
                max={MAX}
                step={100}
                value={weekly}
                onChange={(event) => setWeekly(Number(event.target.value))}
                style={{ '--fill': `${((weekly - MIN) / (MAX - MIN)) * 100}%` } as CSSProperties}
              />
            </div>
            <div className="l-cost__commission">
              <span>Comisionul flotei</span>
              <Switcher label="Comisionul flotei" value={commission} onChange={setCommission} options={COMMISSIONS} />
            </div>
          </div>
        </div>

        <p className="l-cost__figure">
          <RollingNumber value={fleetYear} /> <small>lei pe an</small>
        </p>

        <div className="l-cost__bars">
          <div>
            <span>Comision flotă</span>
            <i className="is-fleet" style={{ transform: 'scaleX(1)' }} />
            <b>{lei(fleetYear)} lei</b>
          </div>
          <div>
            <span>{FULL.title}</span>
            <i className="is-own" style={{ transform: `scaleX(${FULL_YEAR / fleetYear})` }} />
            <b>{lei(FULL_YEAR)} lei</b>
          </div>
        </div>

        <div className="l-cost__foot">
          <p>
            <b>{lei(difference)} lei</b> diferență pe an. Calcul la {WEEKS} de săptămâni; taxele PFA-ului se plătesc separat.
          </p>
          <Button size="xl" variant="ink" iconRight={LuArrowRight} to="/abonamente-preturi">
            Vezi abonamentele
          </Button>
        </div>

        <div className="l-save">
          <Title thin="Cât economisești" bold="cu RIDElance?" />
          <div role="table" aria-label="Comparație costuri">
            <div className="l-save__head" role="row">
              <span role="columnheader">Serviciu</span>
              <span role="columnheader">Fără RIDElance</span>
              <span role="columnheader">Cu RIDElance</span>
            </div>
            {economyComparison.map((row) => (
              <div key={row.service} className="l-save__row" role="row" data-reveal>
                <span role="rowheader">{row.service}</span>
                <span role="cell" className="l-save__before">
                  <s>{row.withoutRidelance}</s>
                </span>
                <span role="cell" className="l-save__after">
                  {row.withRidelance}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
