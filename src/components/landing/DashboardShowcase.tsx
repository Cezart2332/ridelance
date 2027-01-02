import { useRef, useState } from 'react'
import { LuArrowRight, LuBellRing, LuCarFront, LuChartNoAxesColumn, LuHeadset, LuMessageCircle, LuUpload } from 'react-icons/lu'
import type { IconType } from 'react-icons'

import { Button } from '../dashboard/pfa-ui'
import { Title } from '../site/Title'
import { clamp01, useScrollValue } from '../site/scroll'
import { DASHBOARD_SCREENS, type DashboardScreenKey } from './appScreens'

const VIEWS: { key: DashboardScreenKey; icon: IconType; label: string }[] = [
  { key: 'acasa', icon: LuChartNoAxesColumn, label: 'Statistici PFA' },
  { key: 'cheltuieli', icon: LuUpload, label: 'Cheltuieli și documente' },
  { key: 'documente', icon: LuBellRing, label: 'Remindere la expirare' },
  { key: 'contabil', icon: LuMessageCircle, label: 'Chat cu contabilul' },
  { key: 'suport', icon: LuHeadset, label: 'Chat cu suportul' },
  { key: 'masini', icon: LuCarFront, label: 'Mașină, direct din dashboard' },
]

/** Dashboardul, pe ecranele lui reale: fiecare filă arată pagina despre care vorbește. */
export function DashboardShowcase() {
  const window_ = useRef<HTMLDivElement>(null)
  const [view, setView] = useState<DashboardScreenKey>('acasa')

  // Fereastra se ridică din înclinare pe măsură ce urcă în ecran.
  useScrollValue(
    window_,
    (rect, viewport) => clamp01((viewport - rect.top) / (viewport * 0.62)),
    (value) => window_.current?.style.setProperty('--p', value.toFixed(4)),
  )

  return (
    <section className="s-section s-section--fill l-dash" data-tone="light" aria-labelledby="dash-title">
      <div className="s-container s-container--wide">
        <div className="s-headrow">
          <Title id="dash-title" thin="Mai mult control," bold="mai puțin stres administrativ." />
          <Button size="xl" variant="ink" iconRight={LuArrowRight} to="/demo">
            Intră în demo
          </Button>
        </div>
        <div className="l-dash__tabs" role="group" aria-label="Ecranele dashboardului">
          {VIEWS.map(({ key, icon: IconCmp, label }) => (
            <button key={key} type="button" aria-pressed={key === view} onClick={() => setView(key)}>
              <IconCmp aria-hidden />
              {label}
            </button>
          ))}
        </div>
        <div className="l-dash__stage">
          <div ref={window_} className="l-dash__window">
            {VIEWS.map(({ key, label }) => (
              <picture key={key} data-on={key === view || undefined} aria-hidden={key !== view}>
                <source media="(max-width: 767px)" srcSet={DASHBOARD_SCREENS[key].phone} />
                <img src={DASHBOARD_SCREENS[key].desktop} alt={`Dashboardul RIDElance: ${label}`} width={1680} height={1076} loading="lazy" decoding="async" />
              </picture>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
