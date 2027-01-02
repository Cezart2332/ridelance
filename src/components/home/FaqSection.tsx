import { useState } from 'react'
import { LuPlus } from 'react-icons/lu'

import { cx } from '../dashboard/pfa-ui'
import type { FaqItem as FaqEntry } from '../../data/faq'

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
