import { LuCalculator } from 'react-icons/lu'

import { usePfaFiscalProfile } from '../../../../../shared/fiscal-profile'
import { situationLabel } from '../../../../../shared/fiscal-profile/schema'
import { TaxEstimateCard } from '../../../fiscal/TaxEstimateCard'
import { Button, Card, Empty } from '../../../pfa-ui'
import { useSectionNavigate } from '../../../useSectionNavigate'
import { AnnualQuestion } from './AnnualQuestion'

/** Estimările RIDElance: cât să pui deoparte, din activitate și profilul fiscal. */
export function EstimatesTab() {
  const fiscal = usePfaFiscalProfile()
  const navigate = useSectionNavigate()
  const completed = fiscal?.status === 'COMPLETED'

  if (fiscal && !completed) {
    return (
      <Card>
        <Empty
          icon={LuCalculator}
          title="Alege situația fiscală"
          action={
            <Button variant="primary" onClick={fiscal.openForm}>
              Alege situația
            </Button>
          }
        >
          O dată pe an. Din ea calculăm CAS, CASS și impozitul.
        </Empty>
      </Card>
    )
  }

  return (
    <div className="p-grid p-grid--main">
      <TaxEstimateCard detailed onEditProfile={fiscal?.openForm} onContactAccountant={() => navigate('accountant-chat')} />
      <div className="p-stack">
        {fiscal?.profile && (
          <Card
            title={`Situația ${fiscal.taxYear}`}
            aside={
              <Button size="sm" variant="ghost" onClick={fiscal.openForm}>
                Schimbă
              </Button>
            }
          >
            <div className="p-small">{situationLabel(fiscal.profile.answers)}</div>
          </Card>
        )}
        <AnnualQuestion />
      </div>
    </div>
  )
}
