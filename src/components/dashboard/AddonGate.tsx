import type { ReactNode } from 'react'
import { LuLock } from 'react-icons/lu'

import { PFA_PATHS } from '../../config/pfaNavigation'
import { PFA_PLANS } from '../../data/plans'
import { usePlanAccess } from './planAccess'
import type { AddonKey } from '../../services/stripe.service'
import { Button, Card, Empty, Page, PageHeader } from './pfa-ui'

/** O pagină inclusă doar cu o opțiune PFAlone: fără ea, un singur card care o oferă. */
/** `inline`: doar cardul, pentru un tab dintr-o pagină care are deja titlul ei. */
export function AddonGate({ addon, title, children, inline }: { addon: AddonKey; title: string; children: ReactNode; inline?: boolean }) {
  const access = usePlanAccess()
  const included = addon === 'open-banking' ? access.includesOpenBanking : access.includesCashRegister
  if (included) return <>{children}</>

  const price = PFA_PLANS.find((plan) => plan.key === 'pfalone')?.addons?.find((option) => option.key === addon)?.monthlyLei

  const card = (
      <Card>
        <Empty
          icon={LuLock}
          title={`Opțiune PFAlone${price ? ` · +${price} lei / lună` : ''}`}
          action={<Button variant="primary" to={PFA_PATHS.svcSubscriptions}>Adaugă opțiunea</Button>}
        />
      </Card>
  )
  if (inline) return card

  return (
    <Page>
      <PageHeader title={title} />
      {card}
    </Page>
  )
}
