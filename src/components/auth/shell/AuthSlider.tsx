import { useEffect, useState } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import { LuArrowRight } from 'react-icons/lu'
import login1 from '../../../assets/auth/login-1.webp'
import login2 from '../../../assets/auth/login-2.webp'
import login3 from '../../../assets/auth/login-3.webp'

interface AuthSlide {
  image: string
  label: string
  /** Cele două rânduri ale titlului. */
  title: [string, string]
  text: string
}

/**
 * Cele trei slide-uri din stânga cardului: platforma, PFA, SRL.
 *
 * Imaginile sunt doar ilustrația, fără text: umplu tot chenarul (`cover`), prinse de marginea de
 * sus, unde stă ilustrația. Textul e scris peste ele, jos, pe un văl deschis care topește podiumul
 * în fundal și îi dă contrast.
 */
const SLIDES: AuthSlide[] = [
  {
    image: login1,
    label: 'Platforma ta',
    title: ['Tot businessul tău.', 'Într-un singur loc.'],
    text: 'Mașini, administrare și beneficii pentru PFA-uri și flote.',
  },
  {
    image: login2,
    label: 'Pentru PFA',
    title: ['PFA-ul tău.', 'Mai simplu, zi de zi.'],
    text: 'Gestionează veniturile, cheltuielile și documentele dintr-un singur loc.',
  },
  {
    image: login3,
    label: 'Pentru SRL și flote',
    title: ['Flota ta.', 'Totul sub control.'],
    text: 'Gestionează mașinile, închirierile și documentele într-un singur loc.',
  },
]

const INTERVAL_MS = 6000

export function AuthSlider() {
  const [active, setActive] = useState(0)

  // Pornește din nou numărătoarea la fiecare schimbare, inclusiv la click pe indicator: altfel
  // slide-ul ales de mână ar putea pleca după o secundă.
  useEffect(() => {
    const timer = setTimeout(() => setActive((current) => (current + 1) % SLIDES.length), INTERVAL_MS)
    return () => clearTimeout(timer)
  }, [active])

  return (
    <aside aria-roledescription="carusel" className="a-slider">
      {SLIDES.map((slide, index) => (
        <div key={index} aria-hidden={index !== active} className={index === active ? 'a-slide is-active' : 'a-slide'}>
          <div className="a-slide__img" style={{ backgroundImage: `url(${slide.image})` }} />
          <div className="a-slide__text">
            <div className="a-slide__label">{slide.label}</div>
            <p className="a-slide__title">
              {slide.title[0]}
              <br />
              {slide.title[1]}
            </p>
            <p className="a-slide__body">{slide.text}</p>
          </div>
        </div>
      ))}

      <RouterLink to="/" className="a-slider__home">
        Înapoi la site
        <LuArrowRight aria-hidden />
      </RouterLink>

      <div className="a-slider__dots">
        {SLIDES.map((_, index) => (
          <button
            key={index}
            type="button"
            aria-label={`Slide ${index + 1} din ${SLIDES.length}`}
            aria-current={index === active}
            onClick={() => setActive(index)}
            className={index === active ? 'a-slider__dot is-active' : 'a-slider__dot'}
          >
            <span />
          </button>
        ))}
      </div>
    </aside>
  )
}
