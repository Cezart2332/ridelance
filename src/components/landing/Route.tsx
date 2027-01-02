import { useEffect, useRef, useState } from 'react'
import type { IconType } from 'react-icons'
import { LuArrowUp, LuCornerUpLeft, LuCornerUpRight, LuMapPin, LuNavigation, LuRefreshCw } from 'react-icons/lu'

import { cx } from '../dashboard/pfa-ui'
import { ONBOARDING_ADVANCE_LEI } from '../../data/onboardingAdvance'
import { Title } from '../site/Title'
import { prefersReducedMotion, useScrollValue } from '../site/scroll'

/**
 * „De la acte la prima cursă”: cei șase pași ai înrolării, ca opriri pe o hartă. Linia albastră se
 * trasează la scroll, cu mașina în vârful ei; la fiecare oprire scrie ce faci tu și ce facem noi.
 */

interface Step {
  name: string
  /** Indicația, ca într-o navigație. */
  turn: string
  icon: IconType
  summary: string
  you: string[]
  us: string[]
  depends: string
}

const STEPS: Step[] = [
  {
    name: 'Înscrierea',
    turn: 'Pornești de aici',
    icon: LuNavigation,
    summary: 'Îți faci cont, plătești avansul și încarci actele pe care le ai.',
    you: [
      'Completezi datele o singură dată',
      'Încarci poze cu actele',
      // Aceeași regulă ca în Termeni, 9.4: avansul se plătește la începutul înrolării.
      `Plătești avansul de ${ONBOARDING_ADVANCE_LEI} lei. Se scade din abonament și nu se returnează, cu excepția situațiilor din Termeni`,
    ],
    us: ['Verificăm dacă poți începe', 'Îți spunem exact ce lipsește'],
    depends: 'Cât de repede încarci actele.',
  },
  {
    name: 'PFA',
    turn: 'Înființezi PFA-ul',
    icon: LuCornerUpRight,
    summary: 'Firma ta, pe numele tău. Dacă ai deja PFA, sari peste pas.',
    you: ['Verifici datele din dosar', 'Semnezi electronic, de pe telefon'],
    us: ['Pregătim dosarul de înființare', 'Îl trimitem prin partenerul nostru'],
    depends: 'Registrul Comerțului aprobă dosarul.',
  },
  {
    name: 'Cont ANAF',
    turn: 'Primești acces la ANAF online',
    icon: LuArrowUp,
    summary: 'SPV (Spațiul Privat Virtual) e contul tău online la ANAF. Acolo ajung facturile și mesajele oficiale.',
    you: ['Semnezi împuternicirea, în aceeași sesiune'],
    us: ['Cerem accesul în SPV', 'Ne ocupăm de codul de TVA intracomunitar, folosit la comisioanele Uber și Bolt'],
    depends: 'ANAF confirmă cererile.',
  },
  {
    name: 'Banca',
    turn: 'Deschizi contul PFA-ului',
    icon: LuCornerUpLeft,
    summary: 'Încasările intră în contul PFA-ului tău, nu la flotă.',
    you: ['Deschizi contul la banca aleasă', 'Îl conectezi în aplicație'],
    us: ['Te ghidăm prin conectare', 'Îți aplicăm reducerea BCR, dacă deschizi contul acolo'],
    depends: 'Banca verifică și aprobă contul.',
  },
  {
    name: 'Autorizarea',
    turn: 'Obții autorizația de transport',
    icon: LuRefreshCw,
    summary: 'Autorizația, copia conformă și ecusoanele, cerute la Autoritatea Rutieră Română (ARR).',
    you: ['Aduci documentele tale și ale mașinii', 'Plătești taxele ARR'],
    us: ['Îți spunem ce documente îți trebuie', 'Te ghidăm prin cerere, pas cu pas'],
    depends: 'ARR analizează cererea.',
  },
  {
    name: 'Prima cursă',
    turn: 'Ai ajuns: Uber și Bolt',
    icon: LuMapPin,
    summary: 'Conturile de pe platforme trec pe PFA-ul tău și pornești.',
    you: ['Confirmi datele în Uber și Bolt', 'Conduci'],
    us: ['Te ajutăm cu activarea conturilor', 'Rămânem cu tine după prima cursă'],
    depends: 'Uber și Bolt decid activarea contului.',
  },
]

interface Point {
  x: number
  y: number
}

/** Drumul prin opriri: coboară mereu, deci fiecărei înălțimi îi corespunde un singur punct. */
function roadThrough(stops: Point[], height: number) {
  const points = [{ x: stops[0].x, y: 0 }, ...stops, { x: stops[stops.length - 1].x, y: height }]
  return points.slice(1).reduce((path, point, index) => {
    const previous = points[index]
    const half = (point.y - previous.y) / 2
    return `${path} C ${previous.x} ${previous.y + half} ${point.x} ${point.y - half} ${point.x} ${point.y}`
  }, `M ${points[0].x} 0`)
}

/** Lungimea de drum la care se ajunge la înălțimea `y`. */
function lengthAt(path: SVGPathElement, total: number, y: number) {
  let low = 0
  let high = total
  for (let i = 0; i < 14; i++) {
    const middle = (low + high) / 2
    if (path.getPointAtLength(middle).y < y) low = middle
    else high = middle
  }
  return (low + high) / 2
}

export function Route() {
  const list = useRef<HTMLOListElement>(null)
  const line = useRef<SVGPathElement>(null)
  const car = useRef<HTMLSpanElement>(null)
  const stops = useRef<Point[]>([])
  const [road, setRoad] = useState<{ d: string; width: number; height: number } | null>(null)
  const [reached, setReached] = useState(STEPS.length)

  // Drumul trece prin opririle reale: se retrasează când lista își schimbă înălțimea.
  useEffect(() => {
    const element = list.current
    if (!element) return
    const observer = new ResizeObserver(() => {
      const box = element.getBoundingClientRect()
      stops.current = [...element.querySelectorAll('.l-stop__dot')].map((dot) => {
        const rect = dot.getBoundingClientRect()
        return { x: rect.left - box.left + rect.width / 2, y: rect.top - box.top + rect.height / 2 }
      })
      setRoad({ d: roadThrough(stops.current, box.height), width: box.width, height: box.height })
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useScrollValue(
    list,
    (rect, viewport) => Math.min(1, Math.max(0, (viewport * 0.58 - rect.top) / rect.height)),
    (value) => {
      const path = line.current
      if (!path || !road) return
      const total = path.getTotalLength()
      const y = value * road.height
      const length = lengthAt(path, total, y)
      path.style.strokeDasharray = `${length} ${total}`
      const tip = path.getPointAtLength(length)
      const ahead = path.getPointAtLength(Math.min(total, length + 2))
      const behind = path.getPointAtLength(Math.max(0, length - 2))
      const angle = (Math.atan2(ahead.y - behind.y, ahead.x - behind.x) * 180) / Math.PI - 90
      if (car.current) car.current.style.transform = `translate(${tip.x}px, ${tip.y}px) rotate(${angle}deg)`
      setReached(stops.current.filter((stop) => stop.y <= y + 30).length)
    },
    // Pornește abia când există drum; o retrasare redesenează prin ResizeObserver-ul din hook.
    { enabled: road !== null },
  )

  const goTo = (index: number) => {
    const stop = list.current?.querySelectorAll('.l-stop')[index]
    stop?.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  }

  return (
    <section className="s-section s-section--fill l-route" data-tone="light" aria-labelledby="how-title">
      <CityMap />
      <div className="s-container">
        <Title id="how-title" thin="De la acte" bold="la prima cursă." />
        <div className="l-route__jump" role="group" aria-label="Pașii înrolării">
          {STEPS.map((step, index) => (
            <button key={step.name} type="button" onClick={() => goTo(index)}>
              {index + 1}. {step.name}
            </button>
          ))}
        </div>
        <ol ref={list} className="l-route__list">
          {road && (
            <li className="l-route__road" aria-hidden role="presentation">
              <svg width={road.width} height={road.height} viewBox={`0 0 ${road.width} ${road.height}`}>
                <path className="l-route__asphalt" d={road.d} />
                <path className="l-route__dashes" d={road.d} />
                <path ref={line} className="l-route__line" d={road.d} />
              </svg>
              <span ref={car} className="l-route__car">
                <TopCar />
              </span>
            </li>
          )}
          {STEPS.map((step, index) => (
            <Stop key={step.name} step={step} index={index} passed={index < reached} />
          ))}
        </ol>
      </div>
    </section>
  )
}

/** Cartierele de sub drum: un petic de hartă care se repetă, și râul care îl taie. */
function CityMap() {
  return (
    <svg className="l-route__map" aria-hidden width="100%" height="100%">
      <defs>
        <pattern id="l-blocks" width="760" height="560" patternUnits="userSpaceOnUse" patternTransform="rotate(-7)">
          <g className="l-route__block">
            <rect x="14" y="14" width="210" height="122" rx="10" />
            <rect x="248" y="14" width="96" height="122" rx="10" />
            <rect x="368" y="14" width="168" height="56" rx="10" />
            <rect x="368" y="86" width="168" height="50" rx="10" />
            <rect x="14" y="160" width="92" height="176" rx="10" />
            <rect x="122" y="160" width="102" height="176" rx="10" />
            <rect x="560" y="160" width="186" height="80" rx="10" />
            <rect x="560" y="256" width="186" height="80" rx="10" />
            <rect x="14" y="360" width="330" height="76" rx="10" />
            <rect x="14" y="452" width="160" height="94" rx="10" />
            <rect x="190" y="452" width="154" height="94" rx="10" />
            <rect x="560" y="360" width="82" height="186" rx="10" />
            <rect x="658" y="360" width="88" height="186" rx="10" />
          </g>
          <g className="l-route__block l-route__block--deep">
            <rect x="560" y="14" width="186" height="122" rx="10" />
            <rect x="248" y="160" width="288" height="176" rx="10" />
            <rect x="368" y="360" width="168" height="186" rx="10" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#l-blocks)" />
      <svg className="l-route__river" x="0" y="0" width="100%" height="900" viewBox="0 0 1440 900" preserveAspectRatio="none">
        <path d="M-40 560 C 260 520 520 470 760 300 C 940 170 1180 60 1500 40" />
      </svg>
      <svg className="l-route__river" x="0" y="58%" width="100%" height="900" viewBox="0 0 1440 900" preserveAspectRatio="none">
        <path d="M-40 120 C 240 160 420 420 760 470 C 1060 510 1240 640 1500 660" />
      </svg>
    </svg>
  )
}

/** Mașina văzută de sus, cu farurile aprinse. Merge în jos, în direcția drumului. */
function TopCar() {
  return (
    <svg width="76" height="130" viewBox="-38 -50 76 130">
      <defs>
        <linearGradient id="l-beam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5ccbf5" stopOpacity="0.55" />
          <stop offset="1" stopColor="#5ccbf5" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M-12 26 L12 26 L34 78 L-34 78 Z" fill="url(#l-beam)" />
      <rect x="-16" y="-34" width="32" height="64" rx="11" fill="#0e1726" />
      <path d="M-12 12 Q0 18 12 12 L10 2 Q0 5 -10 2 Z" fill="#5ccbf5" />
      <path d="M-10 -20 Q0 -25 10 -20 L9 -14 Q0 -17 -9 -14 Z" fill="#3a4659" />
      <rect x="-14" y="26" width="8" height="4" rx="2" fill="#fff" />
      <rect x="6" y="26" width="8" height="4" rx="2" fill="#fff" />
      <rect x="-14" y="-34" width="8" height="3" rx="1.5" fill="#f0483e" />
      <rect x="6" y="-34" width="8" height="3" rx="1.5" fill="#f0483e" />
    </svg>
  )
}

function Stop({ step, index, passed }: { step: Step; index: number; passed: boolean }) {
  const IconCmp = step.icon
  return (
    <li data-side={index % 2 ? 'left' : 'right'} className={cx('l-stop', passed && 'is-passed')}>
      <span className="l-stop__dot" aria-hidden>
        {index + 1}
      </span>
      <article className="l-stop__card">
        <header>
          <IconCmp aria-hidden />
          <div>
            <p>
              Pasul {index + 1} din {STEPS.length}: {step.name}
            </p>
            <h3>{step.turn}</h3>
          </div>
        </header>
        <div className="l-stop__body">
          <p>{step.summary}</p>
          <div className="l-stop__who">
            <div>
              <h4>Tu</h4>
              <ul>
                {step.you.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div>
              <h4>RIDELANCE</h4>
              <ul>
                {step.us.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
          <p>
            <b>De cine depinde:</b> {step.depends}
          </p>
        </div>
      </article>
    </li>
  )
}
