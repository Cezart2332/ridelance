import { useState } from 'react'
import { LuPlus } from 'react-icons/lu'

import { cx } from '../dashboard/pfa-ui'
import { HOME_FAQ, type FaqItem as FaqEntry } from '../../data/faq'
import questionSticker from '../../assets/Stickers/character 3.png'

/**
 * Întrebările frecvente: în stânga titlul și stickerul cu semnul întrebării, în dreapta lista, cu
 * o singură întrebare deschisă odată.
 */
interface FaqSectionProps {
  /** Titlul secțiunii; pe pagina „Despre" diferă de cel de pe prima pagină. */
  title?: string
}

export function FaqSection({ title = 'Întrebări frecvente' }: FaqSectionProps) {
  return (
    <section aria-labelledby="faq-title" className="s-section">
      <div className="s-container s-faq">
        <div className="s-faq__intro">
          <span className="s-eyebrow">FAQ</span>
          <h2 id="faq-title" className="s-h2">
            {title}
          </h2>
          <p className="s-text">
            Răspunsuri scurte la ce ne întreabă cel mai des șoferii. Pentru orice altceva, echipa RIDELANCE îți răspunde din platformă.
          </p>
          <img src={questionSticker} alt="" loading="lazy" className="s-faq__sticker" />
        </div>
        <FaqAccordion items={HOME_FAQ} />
      </div>
    </section>
  )
}

/**
 * Lista de întrebări: una deschisă odată, răspunsul coboară lin. `dense` e varianta din dashboard,
 * cu spații strânse.
 */
export function FaqAccordion({ items, dense = false, idPrefix = 'faq' }: { items: FaqEntry[]; dense?: boolean; idPrefix?: string }) {
  const [open, setOpen] = useState<number | null>(null)

  return (
    <ul className={cx('p-faq', dense && 'p-faq--dense')}>
      {items.map((item, index) => {
        const id = `${idPrefix}-answer-${index}`
        const isOpen = open === index
        return (
          <li key={item.q} className={cx('p-faq__item', isOpen && 'is-open')}>
            <h3>
              <button type="button" aria-expanded={isOpen} aria-controls={id} onClick={() => setOpen((current) => (current === index ? null : index))}>
                {item.q}
                <span className="p-faq__icon" aria-hidden>
                  <LuPlus />
                </span>
              </button>
            </h3>
            <div className="p-faq__answer">
              <div>
                <p id={id}>{item.a}</p>
              </div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
