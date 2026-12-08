import { useId, useState, type ReactNode } from 'react'
import { LuChevronDown } from 'react-icons/lu'

import { cx } from '../dashboard/pfa-ui'
import stepStart from '../../assets/Stickers/scene 1.png'
import stepVerify from '../../assets/Stickers/scene 9.png'
import stepActivate from '../../assets/Stickers/scene 2.png'
import stepBenefits from '../../assets/Stickers/scene 13.png'
import stepSupport from '../../assets/Stickers/scene 11.png'

/**
 * „Cum funcționează”: cei cinci pași, de la onboarding la suportul de după. Fiecare pas e un
 * cartonaș numerotat, cu sticker, care se deschide pe rând pentru detalii.
 */

interface Step {
  title: string
  summary: string
  expandLabel: string
  sticker: string
  details: ReactNode
}

const B = ({ children }: { children: ReactNode }) => <strong>{children}</strong>

function Bullets({ items }: { items: ReactNode[] }) {
  return (
    <ul className="s-steps__bullets">
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  )
}

const P = ({ children }: { children: ReactNode }) => <p>{children}</p>

function Note({ children }: { children: ReactNode }) {
  return <p className="s-steps__note">{children}</p>
}

const STEPS: Step[] = [
  {
    title: 'Pregătim startul',
    summary: 'Eligibilitate, PFA, SPV, facturare, bancă și autorizare — într-un singur onboarding online.',
    expandLabel: 'Ce include onboardingul',
    sticker: stepStart,
    details: (
      <>
        <Bullets
          items={[
            <>Verificăm eligibilitatea și <B>înființăm PFA-ul</B>, dacă nu ai deja unul.</>,
            <>Obținem <B>codul TVA intracomunitar</B> și accesul în <B>SPV</B>.</>,
            <>Un agent configurează contul de facturare pentru <B>trimiterea automată în SPV a facturilor aferente curselor</B>.</>,
            <>Îți conectezi <B>contul bancar</B> la RIDELANCE.</>,
            <>Parcurgi online procesul pentru <B>autorizația de transport, copia conformă și ecusoane</B>.</>,
          ]}
        />
        <Note>Ai deja PFA sau documente valabile? Parcurgi doar pașii necesari.</Note>
      </>
    ),
  },
  {
    title: 'Verificăm împreună',
    summary: 'Datele trec prin verificări automate și prin validarea unui agent RIDELANCE.',
    expandLabel: 'Cum verificăm',
    sticker: stepVerify,
    details: (
      <>
        <P>Verificăm automat datele completate, iar un agent RIDELANCE validează informațiile și documentele.</P>
        <P>
          Dacă lipsește ceva sau sunt necesare corecturi, <B>te ghidăm pentru completare</B> înainte de activare.
        </P>
      </>
    ),
  },
  {
    title: 'Activezi abonamentul',
    summary: 'Alegi abonamentul și ai acces în dashboard: activitatea ta, pe web și mobil.',
    expandLabel: 'Ce primești',
    sticker: stepActivate,
    details: (
      <>
        <P>
          Alegi abonamentul potrivit și, după activare, accesezi <B>dashboard-ul RIDELANCE</B>.
        </P>
        <P>
          Facturile, contul bancar, documentele și conexiunile tale sunt într-un singur loc, cu acces pe{' '}
          <B>web și în aplicația mobilă</B>.
        </P>
      </>
    ),
  },
  {
    title: 'Alegi beneficiile',
    summary: 'Combustibil, spălătorii, bancă, încărcare electrică, Benefit Edenred și fiscalizare cash.',
    expandLabel: 'Descoperă beneficiile',
    sticker: stepBenefits,
    details: (
      <>
        <Bullets
          items={[
            <><B>Card de reduceri</B> la combustibil și spălătorii.</>,
            <><B>Cont bancar fără comisioane</B> și reducere la abonamentul RIDELANCE, în condițiile ofertei partenere.</>,
            <><B>Tarife reduse</B> la încărcarea mașinilor electrice.</>,
            <><B>Benefit Edenred:</B> acces la reduceri, oferte și cashback de la companii din numeroase categorii.</>,
            <>
              Ai curse cash? Alegi o <B>casă de marcat cu reducere</B> și declari rapoartele Z în dashboard, fără să
              conectezi aparatul.
            </>,
          ]}
        />
        <Note>Casa de marcat fizică rămâne necesară. Beneficiile se activează în condițiile fiecărui partener.</Note>
      </>
    ),
  },
  {
    title: 'Rămânem alături',
    summary: 'Contabilitate și suport pentru PFA pe tot parcursul colaborării, nu doar la început.',
    expandLabel: 'Suport pe termen lung',
    sticker: stepSupport,
    details: (
      <>
        <P>
          <B>Contabilii colaboratori RIDELANCE</B> țin constant evidența contabilă și se ocupă de partea contabilă a
          PFA-ului pe durata colaborării.
        </P>
        <P>
          <B>Agenții RIDELANCE</B> îți oferă suport pentru nevoile PFA-ului. În paralel, îmbunătățim continuu aplicația
          web și mobilă, inclusiv pe baza feedbackului tău.
        </P>
      </>
    ),
  },
]

export function HowItWorks() {
  const [open, setOpen] = useState<number | null>(null)

  return (
    <section className="s-section" aria-labelledby="how-title">
      <div className="s-container">
        <div className="s-head">
          <span className="s-eyebrow">Pas cu pas</span>
          <h2 id="how-title" className="s-h2">
            Cum funcționează
          </h2>
          <p className="s-lede">De la primul pas la activitatea de zi cu zi. Totul conectat, cu noi alături.</p>
        </div>

        <ol className="s-steps">
          {STEPS.map((step, index) => (
            <StepCard key={step.title} step={step} index={index} isOpen={open === index} onToggle={() => setOpen(open === index ? null : index)} />
          ))}
        </ol>
      </div>
    </section>
  )
}

function StepCard({ step, index, isOpen, onToggle }: { step: Step; index: number; isOpen: boolean; onToggle: () => void }) {
  const detailsId = useId()
  return (
    <li className={cx('s-step', isOpen && 's-step--open')}>
      <div className="s-step__top">
        <span className="s-step__no">{String(index + 1).padStart(2, '0')}</span>
        <img src={step.sticker} alt="" loading="lazy" decoding="async" className="s-step__art" />
      </div>
      <h3 className="s-step__title">{step.title}</h3>
      <p className="s-step__summary">{step.summary}</p>
      <button type="button" className="s-step__toggle" onClick={onToggle} aria-expanded={isOpen} aria-controls={detailsId}>
        {step.expandLabel}
        <LuChevronDown aria-hidden />
      </button>
      <div id={detailsId} className="s-step__details" hidden={!isOpen}>
        {step.details}
      </div>
    </li>
  )
}
