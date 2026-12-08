import character2 from '../../../assets/Stickers/character 2.png'
import { Badge, Button, Card } from '../../dashboard/pfa-ui'
import { dashboardProfileFields, dashboardRideAccounts } from '../dashboardData'

const FISCAL_PROFILE = [
  ['Sistem de impozitare', 'Sistem real'],
  ['TVA', 'Neplătitor TVA'],
  ['Angajați', 'Fără angajați'],
  ['Regim contabil', 'Partidă simplă'],
  ['Cod special TVA', 'Da'],
  ['Data obținerii', '12.06.2026'],
  ['Document', 'Verificat'],
  ['Auto folosit', 'Mașină în comodat'],
  ['Document justificativ', 'Contract de comodat verificat'],
] as const

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="p-demo-field">
      <small>{label}</small>
      <strong>{value}</strong>
    </div>
  )
}

export function ProfileTab() {
  const driverAccounts = dashboardRideAccounts.filter((account) => account.provider.includes('driver') || account.provider.includes('Driver'))
  const fleetAccounts = dashboardRideAccounts.filter((account) => account.provider.includes('Fleet'))

  return (
    <div className="p-demo-profile">
      <Card>
        <div className="p-demo-person">
          <img src={character2} alt="Poza profil" />
          <div>
            <strong>Andrei Popescu</strong>
            <span>sofer.demo@ridelance.ro</span>
          </div>
        </div>
        <div className="p-demo-fields">
          {dashboardProfileFields.map((field) => (
            <Field key={field.label} label={field.label} value={field.value} />
          ))}
        </div>
      </Card>

      <Card title="Conturi de șofer">
        <div className="p-demo-fields">
          {driverAccounts.map((account) => (
            <div key={account.provider} className="p-demo-field">
              <div className="p-row p-row--between">
                <strong>{account.provider}</strong>
                <Badge tone="accent">{account.status}</Badge>
              </div>
              <span>Email: {account.accountEmail}</span>
              <span>Nr telefon: 0722 456 190</span>
              <span>Nume Prenume: Andrei Popescu</span>
            </div>
          ))}
        </div>
      </Card>

      <Card title="Conturi de flotă">
        <div className="p-demo-fields">
          {fleetAccounts.map((account) => (
            <div key={account.provider} className="p-demo-field">
              <div className="p-row p-row--between">
                <strong>{account.provider}</strong>
                <Badge tone="neutral">{account.status}</Badge>
              </div>
              <span>Email: {account.accountEmail}</span>
              <span>Nr telefon: 0722 000 190</span>
              <span>Parolă: ********</span>
            </div>
          ))}
          <Button block disabled>
            Permisiune conturi fleet acceptată
          </Button>
          <Button block disabled>
            Bolt Fleet API acceptat
          </Button>
        </div>
      </Card>

      <Card title="Profil fiscal / Setări contabile PFA">
        <div className="p-demo-fields">
          {FISCAL_PROFILE.map(([label, value]) => (
            <Field key={label} label={label} value={value} />
          ))}
        </div>
      </Card>
    </div>
  )
}
