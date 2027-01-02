import { useEffect, useRef, useState } from 'react'

import { cx, useMediaQuery } from '../dashboard/pfa-ui'
import { Phone } from './Phone'
import type { PhoneScreenKey } from './appScreens'
import { clamp01, prefersReducedMotion, useScrollValue } from '../site/scroll'

interface Moment {
  /** Ce scrie pe bară. */
  label: string
  /** Minutele zilei; lipsesc la momentul care nu ține de oră. */
  minutes?: number
  screen: PhoneScreenKey
  title: string
  plan?: string
}

const at = (hours: number, minutes: number) => hours * 60 + minutes

const MOMENTS: Moment[] = [
  { label: '07:40', minutes: at(7, 40), screen: 'acasa', title: 'Pornești știind cum stă luna.' },
  { label: '12:00', minutes: at(12, 0), screen: 'banca', title: 'Banii din Uber și Bolt apar singuri.', plan: 'Cu Open Banking' },
  { label: '14:08', minutes: at(14, 8), screen: 'cheltuieli', title: 'Ai alimentat? Pozezi bonul și pleci.' },
  { label: '18:30', minutes: at(18, 30), screen: 'masina', title: 'Afli din timp că expiră RCA-ul.' },
  { label: '21:15', minutes: at(21, 15), screen: 'taxe', title: 'Vezi cât pui deoparte pentru taxe.' },
  { label: 'Final de lună', screen: 'declaratii', title: 'Declarațiile sunt deja depuse.', plan: 'Inclus în PFA Full' },
]
const LAST = MOMENTS.length - 1

/** Fundal deschis doar la prânz; în rest textul e alb. */
const BRIGHT = new Set([1, 2])

const format = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(Math.floor(minutes % 60)).padStart(2, '0')}`

/** Poziția pe zi, cu popas: în jurul fiecărui moment timpul stă, între ele curge. */
function dwell(position: number) {
  const index = Math.min(LAST, Math.floor(position))
  const t = clamp01((position - index - 0.22) / 0.56)
  return index + t * t * (3 - 2 * t)
}

function clockAt(position: number) {
  const index = Math.min(LAST - 1, Math.floor(position))
  const from = MOMENTS[index].minutes
  const to = MOMENTS[index + 1].minutes
  const t = position - index
  if (from === undefined || to === undefined) return t < 0.5 && from !== undefined ? format(from) : 'Ziua 25'
  return format(Math.round(from + (to - from) * t))
}

/**
 * O zi în aplicație. Pe desktop scena stă pe loc cât treci prin zi la scroll; orele de jos sunt
 * butoane. Pe telefon nu se fixează nimic: alegi ora.
 */
export function DayInApp() {
  const track = useRef<HTMLElement>(null)
  const clock = useRef<HTMLSpanElement>(null)
  const position = useRef(0)
  const tween = useRef(0)
  const [active, setActive] = useState(0)
  const pinned = useMediaQuery('(min-width: 960px) and (min-height: 620px)')

  const paint = (value: number) => {
    position.current = value
    const settled = dwell(value)
    const element = track.current
    if (!element) return
    element.style.setProperty('--day', (settled / LAST).toFixed(4))
    element.querySelectorAll<HTMLElement>('.l-day__sky').forEach((sky, index) => {
      sky.style.opacity = index === 0 ? '1' : clamp01(settled - index + 1).toFixed(3)
    })
    if (clock.current) clock.current.textContent = clockAt(settled)
    const nearest = Math.round(settled)
    if (nearest !== active) setActive(nearest)
    // Cât stă ceasul, ecranul din telefon alunecă. Pe telefon scena nu e legată de scroll: stă pe loc.
    element.querySelectorAll<HTMLElement>('[data-screen]').forEach((screen) => {
      const index = MOMENTS.findIndex((item) => item.screen === screen.dataset.screen)
      const pan = clamp01(index === 0 ? value / 0.34 : (value - index + 0.18) / 0.46)
      screen.style.setProperty('--pan', pinned ? pan.toFixed(4) : '0')
    })
  }

  useScrollValue(track, (rect, viewport) => clamp01(-rect.top / Math.max(1, rect.height - viewport)) * LAST, paint, { enabled: pinned })

  useEffect(() => () => cancelAnimationFrame(tween.current), [])

  const goTo = (index: number) => {
    const element = track.current
    if (!element) return
    if (pinned) {
      const top = element.getBoundingClientRect().top + window.scrollY
      const travel = element.offsetHeight - window.innerHeight
      window.scrollTo({ top: top + (travel * index) / LAST, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
      return
    }
    cancelAnimationFrame(tween.current)
    const from = position.current
    let started = 0
    const duration = prefersReducedMotion() ? 1 : 700
    const step = (now: number) => {
      started ||= now
      const t = clamp01((now - started) / duration)
      paint(from + (index - from) * (1 - (1 - t) ** 3))
      if (t < 1) tween.current = requestAnimationFrame(step)
    }
    tween.current = requestAnimationFrame(step)
  }

  const moment = MOMENTS[active]

  return (
    <section ref={track} className={cx('l-day', pinned && 'l-day--pinned')} data-tone={BRIGHT.has(active) ? 'light' : 'dark'} aria-labelledby="day-title">
      <div className="l-day__stage">
        {MOMENTS.map((item, index) => (
          <div key={item.label} className={`l-day__sky l-day__sky--${index}`} aria-hidden />
        ))}
        <div className="l-day__orbit" aria-hidden>
          <span className="l-day__sun" />
        </div>

        <div className="s-container s-container--wide l-day__grid">
          <div className="l-day__copy">
            <h2 id="day-title" className="l-day__kicker">
              O zi cu aplicația RIDElance
            </h2>
            <span ref={clock} className="l-day__clock" aria-hidden>
              {MOMENTS[0].label}
            </span>
            <div key={active} className="l-day__moment" aria-live="polite">
              <p>{moment.title}</p>
              {moment.plan && <span className="l-day__plan">{moment.plan}</span>}
            </div>
          </div>
          <div className="l-day__phone">
            <Phone screen={moment.screen} clock={moment.minutes === undefined ? '10:02' : moment.label} label={`Aplicația RIDElance pe telefon: ${moment.title}`} />
          </div>
          <div className="l-day__rail" role="group" aria-label="Momentele zilei">
            {MOMENTS.map((item, index) => (
              <button key={item.label} type="button" aria-pressed={index === active} data-past={index <= active || undefined} onClick={() => goTo(index)}>
                {item.label}
              </button>
            ))}
          </div>
          <p className="l-day__note">Date demonstrative</p>
        </div>
      </div>
    </section>
  )
}
