import { LuArrowLeft, LuCircleUser, LuLogOut } from 'react-icons/lu'

import { Button, IconButton, MenuItem, Popover, useMenu } from '../../dashboard/pfa-ui'

interface OnboardingTopBarProps {
  /** Pasul mare curent, 1-based. */
  stepPosition: number
  stepTotal: number
  stepLabel: string | null
  canGoBack: boolean
  onBack: () => void
  onLogout: () => void
}

/**
 * Bara de sus: unde ești și cele două ieșiri (înapoi un ecran, sau afară din cont).
 *
 * UN SINGUR contor: pașii mari. Micro-pașii se numără doar în interiorul pasului curent, în rail.
 *
 * „Ieși din cont" stă în meniul de cont: e o acțiune rară și distructivă, n-are ce căuta
 * permanent în colț, la un click distanță de butoanele pe care userul chiar le apasă.
 */
export function OnboardingTopBar({ stepPosition, stepTotal, stepLabel, canGoBack, onBack, onLogout }: OnboardingTopBarProps) {
  const menu = useMenu()

  return (
    <header className="o-topbar">
      {/* Logoul stă în capul rail-ului, nu aici — o dată pe ecran e de ajuns. */}
      <div className="o-topbar__side">
        {/* „Înapoi" apare doar când chiar ai unde te întoarce. */}
        {canGoBack && (
          <Button variant="ghost" icon={LuArrowLeft} onClick={onBack}>
            Înapoi
          </Button>
        )}
      </div>

      <div className="o-topbar__where">
        <span className="o-topbar__count">
          Pasul {stepPosition} din {stepTotal}
        </span>
        {stepLabel && <span className="o-topbar__label">{stepLabel}</span>}
      </div>

      <div className="o-topbar__side o-topbar__side--end">
        <IconButton icon={LuCircleUser} label="Meniul contului" onClick={menu.toggle} />
        <Popover anchor={menu.anchor} onClose={menu.close} width={200} label="Cont">
          <MenuItem
            icon={LuLogOut}
            onClick={() => {
              menu.close()
              onLogout()
            }}
          >
            Ieși din cont
          </MenuItem>
        </Popover>
      </div>
    </header>
  )
}
