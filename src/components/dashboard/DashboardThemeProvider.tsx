import { useLayoutEffect, type ReactNode } from 'react'

import { PANEL_TOKENS } from '../../theme/panelTheme'
import { ACTIVE_SKIN, IS_DARK_SKIN, IS_PANEL_SKIN } from './dashboardSkin'

/** Fundalul și textul paginii, în pielea încărcată (vezi `dashboardSkin`). */
const PAGE_COLORS = {
  'panel-light': { bg: '#F8FAFC', fg: '#1a1a2e' },
  'panel-dark': { bg: '#09090B', fg: '#FAFAFA' },
  'staff-light': { bg: PANEL_TOKENS.light.bg, fg: PANEL_TOKENS.light.fg },
  'staff-dark': { bg: PANEL_TOKENS.dark.bg, fg: PANEL_TOKENS.dark.fg },
} as const

/**
 * Fundalul paginii și schema de culori pentru dashboardurile PFA și SRL, în pielea încărcată.
 * Componentele își iau culorile din kitul `pfa-ui` (`.p-root`); aici ajung doar `html` și `body`,
 * ca derularea peste margini să nu arate alt fundal.
 *
 * Dacă pagina s-a încărcat în altă piele (navigare din altă zonă a aplicației), nu face nimic:
 * `SkinBoundary` o reîncarcă imediat, iar între timp nu amestecăm două palete.
 */
export function DashboardThemeProvider({ children }: { children: ReactNode }) {
  useLayoutEffect(() => {
    if (!IS_PANEL_SKIN || ACTIVE_SKIN === 'default') return undefined
    const colors = PAGE_COLORS[ACTIVE_SKIN]
    const targets = [document.documentElement, document.body]
    const previous = targets.map((element) => ({ bg: element.style.backgroundColor, fg: element.style.color }))
    const previousScheme = document.documentElement.style.colorScheme
    document.documentElement.style.colorScheme = IS_DARK_SKIN ? 'dark' : 'light'
    for (const element of targets) {
      element.style.backgroundColor = colors.bg
      element.style.color = colors.fg
    }
    return () => {
      document.documentElement.style.colorScheme = previousScheme
      targets.forEach((element, index) => {
        element.style.backgroundColor = previous[index].bg
        element.style.color = previous[index].fg
      })
    }
  }, [])

  return <>{children}</>
}
