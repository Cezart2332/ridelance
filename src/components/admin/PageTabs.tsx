import { useSearchParams } from 'react-router-dom'

import { Tabs } from '../dashboard/pfa-ui'

export interface PageTab {
  /** Apare în URL (`?tab=documente`), deci se păstrează la refresh și se poate trimite pe chat. */
  value: string
  label: string
}

/**
 * Sub-view-urile paginii, cu tabul activ în URL.
 *
 * E hook, nu componentă, fiindcă apelantul are nevoie și de tabul activ, nu doar de bara de
 * taburi. Numele contează: cu React Compiler pornit, o funcție `PascalCase` care cheamă hook-uri
 * e compilată ca o componentă (primește propriul `useMemoCache`), iar apelul ei direct din corpul
 * altei componente rupe ordinea hook-urilor — exact eroarea React #311.
 */
export function usePageTabs({ tabs, paramName = 'tab' }: { tabs: PageTab[]; paramName?: string }): [string, React.ReactElement] {
  const [searchParams, setSearchParams] = useSearchParams()

  const fromUrl = searchParams.get(paramName)
  const active = tabs.some((t) => t.value === fromUrl) ? fromUrl! : tabs[0].value

  const element = (
    <Tabs
      label="Secțiuni"
      value={active}
      items={tabs}
      onChange={(next) => {
        const params = new URLSearchParams(searchParams)
        params.set(paramName, next)
        setSearchParams(params, { replace: true })
      }}
    />
  )

  return [active, element]
}
