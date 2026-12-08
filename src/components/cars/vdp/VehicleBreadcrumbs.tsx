import { LuArrowRight } from 'react-icons/lu'
import { Link } from 'react-router-dom'

/** Banda de breadcrumbs: full-bleed, cu conținutul aliniat la grila paginii. Ultimul item nu e link. */
export function VehicleBreadcrumbs({ current }: { current: string }) {
  const trail = [
    { label: 'Acasă', to: '/' },
    { label: 'Mașini', to: '/masini' },
  ]

  return (
    <nav aria-label="Firimituri" className="s-vdp-crumbs">
      <div className="s-vdp__shell s-vdp-crumbs__row">
        {trail.map((item) => (
          <span key={item.to} className="s-vdp-crumbs__item">
            <Link to={item.to}>{item.label}</Link>
            <LuArrowRight aria-hidden />
          </span>
        ))}
        <strong>{current}</strong>
      </div>
    </nav>
  )
}
