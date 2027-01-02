import { FaqAccordion } from '../components/home/FaqSection'
import { SitePage } from '../components/site/SitePage'
import { Title } from '../components/site/Title'
import { HOME_FAQ } from '../data/faq'
import { staticPageSeo, usePageSeo } from '../seo/pageSeo'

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
    <SitePage thin="Independent." bold="Dar nu singur." photo="city">
      <section className="s-section">
        <div className="s-container">
          <div className="s-story">
            {ABOUT_SECTIONS.map((section) => (
              <article key={section.title} data-reveal>
                <h2>{section.title}</h2>
                <p>{section.text}</p>
              </article>
            ))}
          </div>
          <p className="s-manifest" data-reveal>
            Să oferi șoferului mai mult control și mai multă libertate, <b>fără haosul administrativ</b> care apare de obicei atunci
            când lucrează pe cont propriu.
          </p>
        </div>
      </section>

      <section className="s-section" aria-labelledby="about-faq-title">
        <div className="s-container s-faq">
          <div className="s-faq__intro">
            <Title id="about-faq-title" thin="Întrebări" bold="frecvente." />
          </div>
          <FaqAccordion items={HOME_FAQ} idPrefix="about-faq" />
        </div>
      </section>
    </SitePage>
  )
}
