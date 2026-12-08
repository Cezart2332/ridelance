import { useNavigate } from 'react-router-dom'

import {
  companyFormationService,
  type PersoanaFizica,
} from '../../../services/companyFormation.service'
import { AutoContinue } from '../AutoContinue'
import { PanelCard, PanelHeading } from '../PanelCard'
import { Note } from '../../dashboard/pfa-ui'
import { useOnboarding } from '../useOnboarding'
import { PersoanaFizicaForm } from './PersoanaFizicaForm'
import { useCompanyFormation } from './useCompanyFormation'

/** Etapa 1 din dosarul de înființare: cine ești, cu ce act și unde ai domiciliul. */
export default function CompanyFormationPersonalDataPage() {
  const navigate = useNavigate()
  const { eligibility, state: onboarding } = useOnboarding()
  const { state, patch, autosave, submit, submitting, error } = useCompanyFormation()

  if (!state) return null

  const solicitant = state.solicitant
  const prefilled = new Set(state.prefilledFields.map((f) => f.toUpperCase()))

  const update = (next: PersoanaFizica) => patch({ ...state, solicitant: next })

  const persist = () =>
    void autosave(() =>
      companyFormationService.savePersonalData({
        nume: solicitant.nume,
        prenume: solicitant.prenume,
        cnp: solicitant.cnp,
        tipAct: solicitant.tipAct,
        serieAct: solicitant.serieAct,
        numarAct: solicitant.numarAct,
        autoritateEmitenta: solicitant.autoritateEmitenta,
        dataEmiterii: solicitant.dataEmiterii,
        dataExpirarii: solicitant.dataExpirarii,
        domiciliu: solicitant.domiciliu,
      }),
    )

  const goNext = async () => {
    const saved = await submit(() =>
      companyFormationService.savePersonalData({
        nume: solicitant.nume,
        prenume: solicitant.prenume,
        cnp: solicitant.cnp,
        tipAct: solicitant.tipAct,
        serieAct: solicitant.serieAct,
        numarAct: solicitant.numarAct,
        autoritateEmitenta: solicitant.autoritateEmitenta,
        dataEmiterii: solicitant.dataEmiterii,
        dataExpirarii: solicitant.dataExpirarii,
        domiciliu: solicitant.domiciliu,
      }),
    )

    if (saved?.personalDataComplete) {
      navigate('/onboarding/pfa/sediu')
    }
  }

  return (
    <div className="o-stack" style={{ gap: 24 }}>
      <PanelHeading title="Datele tale" />

      {error && (
        <Note tone="neg">{error}</Note>
      )}

      {state.isLocked && (
        <Note>Dosarul a fost trimis. Datele nu mai pot fi modificate.</Note>
      )}

      <AutoContinue
        ready={state.personalDataComplete}
        disabled={state.isLocked}
        restartKey={JSON.stringify(solicitant)}
        onContinue={() => void goNext()}
        busy={submitting}
        reasons={['Completează toate datele de mai sus.']}
      >
        <PanelCard>
          <PersoanaFizicaForm
            value={solicitant}
            onChange={update}
            onBlur={persist}
            prefilled={prefilled}
            knownBirthDate={eligibility?.dateOfBirth ?? null}
            identityReadUnreliable={onboarding?.requiresManualIdentityReview ?? false}
            disabled={state.isLocked}
          />
        </PanelCard>
      </AutoContinue>
    </div>
  )
}
