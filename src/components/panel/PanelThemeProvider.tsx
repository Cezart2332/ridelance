import { useContext, useLayoutEffect, useMemo, useState, type ReactNode } from 'react'

import { panelCssVars, type PanelMode } from '../../theme/panelTheme'
import { setStaffThemeMode, storedStaffThemeMode } from '../dashboard/dashboardSkin'
import { PanelThemeContext, type PanelThemeValue } from './panelThemeContext'

/**
 * Tema Admin/Contabil: variabilele `--rl-*` ale modului ales pe `:root` (le văd și dialogurile și
 * meniurile, care se randează în afara panoului), fundalul paginii și schema de culori. Imbricat
 * într-un panou deja deschis, nu mai face nimic: modulul de contabilitate o pune și singur, pentru
 * pagina de dev.
 */
export function PanelThemeProvider({ children }: { children: ReactNode }) {
  const parent = useContext(PanelThemeContext)
  const [mode, setMode] = useState<PanelMode>(storedStaffThemeMode)
  const value = useMemo<PanelThemeValue>(
    () => ({
      mode,
      // În Admin/Contabil schimbarea reîncarcă pagina (vezi `setStaffThemeMode`); pe pagina de dev a
      // contabilității, unde tokenii statici nu depind de temă, se schimbă pe loc.
      toggle: () => {
        const next = mode === 'dark' ? 'light' : 'dark'
        setStaffThemeMode(next)
        setMode(next)
      },
    }),
    [mode],
  )

  useLayoutEffect(() => {
    if (parent) return undefined
    const root = document.documentElement
    const vars = panelCssVars(mode)
    for (const [name, color] of Object.entries(vars)) root.style.setProperty(name, color)
    // Fundalul paginii stă pe `html` (vezi `base.css`), nu doar pe `body`: panoul e `position: fixed`,
    // deci `body` n-are înălțime și s-ar vedea fundalul deschis de sub el.
    const targets = [root, document.body]
    const previousBg = targets.map((element) => element.style.backgroundColor)
    const previousScheme = root.style.colorScheme
    root.style.colorScheme = mode
    for (const element of targets) element.style.backgroundColor = 'var(--rl-bg)'
    return () => {
      for (const name of Object.keys(vars)) root.style.removeProperty(name)
      root.style.colorScheme = previousScheme
      targets.forEach((element, index) => {
        element.style.backgroundColor = previousBg[index]
      })
    }
  }, [parent, mode])

  if (parent) return <>{children}</>

  return <PanelThemeContext.Provider value={value}>{children}</PanelThemeContext.Provider>
}
