import { LuCircleCheck, LuExternalLink } from 'react-icons/lu'

import { Badge, cx } from '../dashboard/pfa-ui'
import type { BenefitBlock } from '../../data/benefits'

/**
 * Conținutul de la Beneficii, afișat și în pagina publică a partenerului.
 *
 * Se citește din `benefits.ts`, nu se copiază aici: două exemplare ale aceleiași oferte ajung
 * diferite la prima modificare, iar cea publică e tocmai cea pe care o vede un om înainte să fie client.
 */
export function PartnerBenefitBlocks({ blocks }: { blocks: BenefitBlock[] }) {
  if (blocks.length === 0) return null

  return (
    <div className={cx('p-offer__grid', blocks.length > 1 && 'p-offer__grid--2')}>
      {blocks.map((block) => (
        <div key={block.title} className="p-offer__card">
          {block.badge && <Badge tone="accent">{block.badge}</Badge>}
          <h4>{block.title}</h4>
          {block.text && <p className="p-offer__text">{block.text}</p>}

          {block.checks && block.checks.length > 0 && (
            <ul className="p-offer__checks">
              {block.checks.map((check) => (
                <li key={check}>
                  <LuCircleCheck aria-hidden />
                  {check}
                </li>
              ))}
            </ul>
          )}

          {block.rows && block.rows.length > 0 && (
            <dl className="p-offer__rows">
              {block.rows.map((row) => (
                <div key={row.label}>
                  <dt>{row.label}</dt>
                  <dd>{row.value}</dd>
                </div>
              ))}
            </dl>
          )}

          {block.contact && (
            <div className="p-offer__contact">
              <strong>{block.contact.name}</strong>
              <a href={`mailto:${block.contact.email}`}>{block.contact.email}</a>
              <a href={`tel:${block.contact.phone.replace(/\s/g, '')}`}>{block.contact.phone}</a>
            </div>
          )}

          {/* Doar linkurile externe. Cele de forma `section:asigurari` duc într-o secțiune de
              dashboard, care nu există pentru un vizitator nelogat. */}
          {block.link && block.link.href.startsWith('http') && (
            <a href={block.link.href} target="_blank" rel="noopener noreferrer" className="p-offer__link">
              {block.link.label}
              <LuExternalLink aria-hidden />
            </a>
          )}
        </div>
      ))}
    </div>
  )
}
