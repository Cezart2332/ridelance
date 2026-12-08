import { FaqAccordion } from '../components/home/FaqSection'
import { SectionHeader } from '../components/common/SectionHeader'
import { HOME_FAQ } from '../data/faq'
import { staticPageSeo, usePageSeo } from '../seo/pageSeo'
import logoWithMotto from '../assets/logowithmotto.svg'
import motto from '../assets/motto.svg'

const ABOUT_SECTIONS = [
  {
    title: 'Ce este Ridelance',
    text: 'Ridelance este o platformă dedicată șoferilor de ridesharing care aleg să lucreze independent. Scopul ei este să simplifice partea administrativă, fiscală și operațională, astfel încât activitatea de zi cu zi să fie mai ușor de gestionat.',
  },
  {
    title: 'De ce am creat platforma',
    text: 'Am construit Ridelance pornind de la o nevoie reală din piață. Mulți șoferi își doresc mai multă independență, dar se lovesc de proceduri neclare, documente, obligații fiscale și lipsa unui sistem simplu care să le organizeze activitatea.',
  },
  {
    title: 'Ce oferim concret',
    text: 'Ridelance aduce într-un singur loc lucrurile care contează pentru un șofer independent: mai multă organizare, acces la informații utile, gestionarea documentelor importante, contabilitate, notificări relevante și suport pentru pașii administrativi esențiali.',
  },
  {
    title: 'Cum lucrăm',
    text: 'Construim Ridelance în jurul unor principii simple: claritate, eficiență, transparență și utilitate reală. Nu vrem să complicăm lucrurile, ci să le facem mai ușor de înțeles și de gestionat pentru fiecare utilizator.',
  },
]

export function AboutPage() {
  usePageSeo(staticPageSeo('Despre Ridelance', '/despre-ridelance'))

  return (
    <>
      <section className="s-section s-page-top">
        <div className="s-container s-container--narrow">
          {/* Titlul paginii e logoul: `h1`-ul îl înconjoară, iar textul lui e cel alternativ al imaginii. */}
          <h1 className="s-about__logo">
            <img src={logoWithMotto} alt="RIDElance — Independent. Dar nu singur." />
          </h1>

          <ol className="s-timeline">
            {ABOUT_SECTIONS.map((sec, i) => (
              <li key={sec.title}>
                <span className="s-timeline__no">{String(i + 1).padStart(2, '0')}</span>
                <div className="s-card">
                  <h2 className="s-h3">{sec.title}</h2>
                  <p className="s-card__text">{sec.text}</p>
                </div>
              </li>
            ))}
          </ol>

          <div className="s-about__motto">
            <img src={motto} alt="Independent. Dar nu singur." />
            <p>
              Acesta este principiul din spatele Ridelance: să oferi șoferului mai mult control și mai multă libertate, fără haosul
              administrativ care apare de obicei atunci când lucrează pe cont propriu.
            </p>
          </div>
        </div>
      </section>

      <section className="s-section">
        <div className="s-container s-container--narrow">
          <SectionHeader title="Întrebări frecvente" />
          <FaqAccordion items={HOME_FAQ} idPrefix="about-faq" />
        </div>
      </section>
    </>
  )
}
