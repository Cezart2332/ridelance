import { SRL_PATHS } from '../../../../config/srlNavigation'
import { Button, Note, Skeleton } from '../../pfa-ui'
import { PageHeader, Panel } from '../../ui'
import { useCompanyProfile } from '../useCompanyProfile'
import { SiteBuilder } from './companyPage/builder/SiteBuilder'

/**
 * Pagina firmei — constructorul site-ului public.
 *
 * Identitatea juridică rămâne în Profil, iar comutatoarele de vizibilitate a contactelor tot
 * acolo: sunt despre ce date are voie lumea să vadă, nu despre cum arată pagina.
 */
export function SrlCompanyPagePage() {
  const { data: profile, loading, error, setProfile } = useCompanyProfile()

  if (loading) {
    return (
      <div className="p-stack p-srlpage" style={{ gap: 20 }}>
        <Skeleton h={72} r={12} />
        <Skeleton h={420} r={12} />
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-srlpage">
        <Note tone="neg">{error}</Note>
      </div>
    )
  }

  // Fără profil salvat nu există slug, deci nici pagină publică de personalizat.
  if (!profile) {
    return (
      <div className="p-stack p-srlpage" style={{ gap: 20 }}>
        <PageHeader title="Pagina firmei" />
        <Panel>
          <p className="p-muted" style={{ margin: '0 0 16px' }}>
            Pagina publică apare după ce completezi datele firmei.
          </p>
          <Button variant="primary" to={SRL_PATHS.profile}>
            Completează profilul
          </Button>
        </Panel>
      </div>
    )
  }

  // Cheia forțează remontarea când se schimbă profilul din altă parte, ca editorul să pornească de
  // la starea salvată, fără efect de sincronizare.
  return <SiteBuilder key={profile.id} profile={profile} onProfileChange={setProfile} />
}
