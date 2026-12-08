import { LuCalendarCheck, LuCreditCard, LuHeadset, LuMail, LuMessageCircle } from 'react-icons/lu'
import { NavLink } from 'react-router-dom'

import { Button, MenuItem, Popover, useMenu } from '../../dashboard/pfa-ui'
import { useOnboardingSupport } from '../supportContext'

/**
 * Ajutorul, într-un singur loc din rail. Trei căi, atât: chat, email sau vii la birou. Mai multe
 * opțiuni pe un ecran de onboarding înseamnă doar o decizie în plus într-un moment în care userul
 * e deja blocat.
 */
export function SidebarSupportBlock() {
  const { openChat, openEmail, openBooking } = useOnboardingSupport()
  const menu = useMenu()

  const pick = (action: () => void) => () => {
    menu.close()
    action()
  }

  return (
    <div className="o-help">
      <p className="o-help__title">Ai nevoie de ajutor?</p>

      <Button variant="ink" icon={LuHeadset} onClick={menu.toggle} className="o-help__btn" aria-haspopup="menu">
        Contactează suportul
      </Button>
      <Popover anchor={menu.anchor} onClose={menu.close} width={270} align="start" label="Suport">
        <MenuItem icon={LuMessageCircle} hint="Luni–vineri, 10:00–18:00" onClick={pick(openChat)}>
          Scrie-ne pe chat
        </MenuItem>
        <MenuItem icon={LuMail} hint="Răspundem în maximum 24h" onClick={pick(openEmail)}>
          Trimite un email
        </MenuItem>
        <MenuItem icon={LuCalendarCheck} hint="Te ajutăm față în față" onClick={pick(openBooking)}>
          Programează o vizită la birou
        </MenuItem>
      </Popover>

      {/*
        Abonamentele stau aici, sub ajutor — nu în lista de pași. Nu sunt o etapă a înrolării:
        nu se completează, nu se validează și nu deblochează nimic.
      */}
      <NavLink to="/onboarding/abonamente" className="o-help__link">
        <LuCreditCard aria-hidden />
        Abonamente
      </NavLink>
    </div>
  )
}
