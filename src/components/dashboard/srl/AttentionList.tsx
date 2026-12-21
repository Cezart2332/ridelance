import { Link } from 'react-router-dom'
import type { IconType } from 'react-icons'
import { LuChevronRight, LuCircleAlert, LuCircleCheck, LuInfo, LuTriangleAlert } from 'react-icons/lu'

import { SRL_ROOT } from '../../../config/srlNavigation'
import type { AttentionItem, AttentionSeverity } from '../../../services/srlHome.service'
import { Empty } from '../pfa-ui'

const SEVERITY: Record<AttentionSeverity, { tone: 'neg' | 'warn' | 'accent'; icon: IconType }> = {
  danger: { tone: 'neg', icon: LuCircleAlert },
  warning: { tone: 'warn', icon: LuTriangleAlert },
  info: { tone: 'accent', icon: LuInfo },
}

/** Ce cere o acțiune. Fiecare rând duce acolo unde se rezolvă; severitatea o decide serverul. */
export function AttentionList({ items, empty = 'Nimic urgent' }: { items: AttentionItem[]; empty?: string }) {
  if (items.length === 0) return <Empty icon={LuCircleCheck} title={empty} />
  return (
    <ul className="p-list">
      {items.map((item) => {
        const { tone, icon: Icon } = SEVERITY[item.severity]
        return (
          <li key={item.id} style={{ padding: 0 }}>
            <Link to={`${SRL_ROOT}/${item.target}`} className="p-linkrow">
              <span className={`p-item__icon p-item__icon--${tone}`}>
                <Icon aria-hidden />
              </span>
              <span className="p-item__main">
                <span className="p-item__title p-ellipsis">{item.title}</span>
                <span className="p-item__sub p-ellipsis">{item.detail}</span>
              </span>
              <LuChevronRight aria-hidden className="p-linkrow__chev" />
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
