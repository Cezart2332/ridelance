import { LuHistory } from 'react-icons/lu'

import { usePfaFiscalProfile } from '../../../../../shared/fiscal-profile'
import { ROLE_LABEL, STATUS_LABEL, situationLabel } from '../../../../../shared/fiscal-profile/schema'
import { Button, Card, Loading, Status } from '../../../pfa-ui'

/** Profilul fiscal al anului: situația aleasă, cine a schimbat-o ultima dată, istoricul. */
export function FiscalProfileTab() {
  const fiscal = usePfaFiscalProfile()
  const profile = fiscal?.profile ?? null

  if (!fiscal) return null
  if (!profile) return <Loading />

  const completed = profile.status === 'COMPLETED'

  return (
    <Card
      title={`Profil fiscal ${fiscal.taxYear}`}
      aside={<Status tone={completed ? 'pos' : 'warn'}>{STATUS_LABEL[profile.status]}</Status>}
      footer={
        <>
          <Button variant="primary" onClick={fiscal.openForm}>
            {completed ? 'Schimbă situația' : 'Alege situația'}
          </Button>
          <Button variant="ghost" icon={LuHistory} onClick={fiscal.openHistory}>
            Istoric
          </Button>
        </>
      }
    >
      <div data-testid="fiscal-profile-panel">
        {completed && (
          <div className="p-figure p-figure--sm" data-testid="fiscal-situation" style={{ lineHeight: 1.35 }}>
            {situationLabel(profile.answers)}
          </div>
        )}
        {profile.status !== 'NOT_STARTED' && (
          <div className="p-xs p-subtle" style={{ marginTop: 8 }}>
            Modificat {new Date(profile.updatedAtUtc).toLocaleString('ro-RO', { dateStyle: 'medium', timeStyle: 'short' })}
            {profile.lastChangedBy ? ` · ${profile.lastChangedBy.name} (${ROLE_LABEL[profile.lastChangedBy.role]})` : ''}
          </div>
        )}
      </div>
    </Card>
  )
}
