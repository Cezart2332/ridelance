import { useMemo, useRef, useState } from 'react'
import { LuCircleCheck } from 'react-icons/lu'
import { useNavigate } from 'react-router-dom'

import {
  companyFormationService,
  type LegalConsentFlow,
} from '../../../services/companyFormation.service'
import { PanelCard, PanelHeading } from '../PanelCard'
import { Button, Note, Spinner } from '../../dashboard/pfa-ui'
import { useOnboardingResource } from '../useOnboarding'
import { ConsentWizard } from './ConsentWizard'
import { SignaturePad, type SignatureResult } from './SignaturePad'
import { useCompanyFormation } from './useCompanyFormation'

/** Momentul semnării, pe fusul României — ora vine de la server. */
function formatSignedAt(iso: string): string {
  return new Date(iso).toLocaleString('ro-RO', {
    timeZone: 'Europe/Bucharest',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

/** Etapa 3: cele cinci declarații, apoi specimenul de semnătură. */
export default function CompanyFormationConsentPage() {
  const navigate = useNavigate()
  const { state, submit, submitting, error } = useCompanyFormation()
  const { data: flow } = useOnboardingResource<LegalConsentFlow>('consentFlow', () =>
    companyFormationService.getConsentFlow(),
  )

  const [consentDone, setConsentDone] = useState(false)
  const [signature, setSignature] = useState<SignatureResult | null>(null)
  const [cannotSign, setCannotSign] = useState(false)

  // Cheia se generează o dată per pagină: un dublu-click trimite aceeași cheie, deci
  // serverul întoarce rezultatul primei cereri în loc să semneze a doua oară.
  const idempotencyKey = useRef(newIdempotencyKey())

  const signedAt = state?.signature?.signedAtUtc ?? null

  const steps = useMemo(() => flow?.steps ?? [], [flow])

  if (!state) return null

  // --- Ecranul de succes ---
  if (signedAt) {
    return (
      <div className="o-stack" style={{ gap: 24 }}>
        <PanelHeading title="Cerere trimisă cu succes" />
        <PanelCard>
          <div className="o-signed">
            <LuCircleCheck aria-hidden />
            <p className="o-signed__title">Ai semnat la data de {formatSignedAt(signedAt)}</p>
            <p className="o-signed__text">O copie a documentelor semnate îți va fi trimisă pe e-mail în maximum 24 de ore.</p>
            <Button variant="primary" onClick={() => navigate('/onboarding')}>
              Înapoi la contul meu
            </Button>
          </div>
        </PanelCard>
      </div>
    )
  }

  if (!state.registeredOfficeComplete) {
    return (
      <div className="o-stack" style={{ gap: 24 }}>
        <PanelHeading title="Acord de consimțământ" />
        <Note
          actions={
            <Button size="sm" onClick={() => navigate('/onboarding/pfa/sediu')}>
              Mergi la sediu
            </Button>
          }
        >
          Completează întâi sediul social.
        </Note>
      </div>
    )
  }

  const sign = async () => {
    if (!signature) return

    await submit(() =>
      companyFormationService.sign(
        {
          signatureImage: signature.image,
          signatureVector: JSON.stringify(signature.strokes),
          canvasWidth: signature.canvasWidth,
          canvasHeight: signature.canvasHeight,
          consents: steps.map((s) => ({ stepKey: s.key })),
        },
        idempotencyKey.current,
      ),
    )
  }

  return (
    <div className="o-stack" style={{ gap: 24 }}>
      <PanelHeading title="Acord de consimțământ" />

      {error && <Note tone="neg">{error}</Note>}

      {steps.length === 0 ? (
        <div className="o-loading">
          <Spinner size="lg" />
        </div>
      ) : !consentDone ? (
        <ConsentWizard steps={steps} onComplete={() => setConsentDone(true)} disabled={submitting} />
      ) : (
        <>
          <PanelCard title="Semnătură de consimțământ">
            <div className="o-stack" style={{ gap: 16 }}>
              <p className="o-body">
                Prin această semnătură confirmi că ai citit, înțeles și acceptat toate declarațiile de mai sus și că semnătura
                aplicată are valoare juridică.
              </p>

              <SignaturePad onChange={setSignature} disabled={submitting} />
            </div>
          </PanelCard>

          {cannotSign && <Note>Scrie-ne la contact@ridelance.ro și îți trimitem o alternativă la semnarea pe ecran.</Note>}

          <div className="o-split">
            <Button variant="ghost" onClick={() => setCannotSign(true)}>
              Nu pot semna pe ecran
            </Button>

            <Button variant="primary" onClick={() => void sign()} loading={submitting} disabled={signature === null}>
              Confirmă semnătura
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
