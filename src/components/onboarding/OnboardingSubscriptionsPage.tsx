import { PanelCard, PanelHeading } from './PanelCard'

/**
 * Abonamente — o secțiune a shell-ului de onboarding, nu un pas al lui. Conținutul se definește
 * separat; până atunci pagina spune atât — o secțiune goală e mai onestă decât una inventată.
 */
export default function OnboardingSubscriptionsPage() {
  return (
    <div className="p-stack" style={{ gap: 24 }}>
      <PanelHeading title="Abonamente" />
      <PanelCard>
        <p className="p-muted" style={{ fontSize: '0.95rem' }}>
          Secțiunea se pregătește. Îți spunem când e gata.
        </p>
      </PanelCard>
    </div>
  )
}
