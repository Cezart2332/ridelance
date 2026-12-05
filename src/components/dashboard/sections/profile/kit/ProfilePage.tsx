import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { LuArrowRight, LuDownload, LuExternalLink } from 'react-icons/lu'

import { PFA_PATHS } from '../../../../../config/pfaNavigation'
import { IS_NATIVE_APP } from '../../../../../native/platform'
import { clientMailboxService } from '../../../../../services/clientMailbox.service'
import { documentService } from '../../../../../services/document.service'
import { userService, type DashboardSummary, type UserProfile } from '../../../../../services/user.service'
import { displayName } from '../../../../../utils/displayName'
import { formatRole } from '../../../../../utils/roleLabels'
import { DeleteAccountDialog } from '../../../../common/DeleteAccountDialog'
import { Button, Card, Loading, Page, Status, Tabs, type TabItem } from '../../../pfa-ui'
import { NotificationsTab } from './NotificationsTab'
import { PaymentsTab } from './PaymentsTab'
import { PasswordCard, PhoneCard } from './SecurityCards'

type ProfileTabKey = 'account' | 'security' | 'notifications' | 'payments' | 'privacy'
const HASH: Record<ProfileTabKey, string> = { account: '', security: '#securitate', notifications: '#notificari', payments: '#plati', privacy: '#confidentialitate' }

/** Profilul: cont, securitate, notificări, plăți și confidențialitate, pe taburi legate de adresă. */
export function ProfilePage() {
  const { hash } = useLocation()
  const navigate = useNavigate()
  const tab = ((Object.keys(HASH) as ProfileTabKey[]).find((k) => HASH[k] && HASH[k] === hash) ?? 'account') as ProfileTabKey
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([userService.getProfile(), userService.getDashboardSummary()])
      .then(([p, s]) => {
        setProfile(p)
        setSummary(s)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const items: TabItem<ProfileTabKey>[] = [
    { value: 'account', label: 'Cont' },
    { value: 'security', label: 'Securitate' },
    { value: 'notifications', label: 'Notificări' },
    ...(IS_NATIVE_APP ? [] : [{ value: 'payments' as const, label: 'Plăți' }]),
    { value: 'privacy', label: 'Confidențialitate' },
  ]

  return (
    <Page>
      <header className="p-profile">
        <span className="p-profile__avatar" aria-hidden>
          {initials(profile)}
        </span>
        <div style={{ minWidth: 0 }}>
          <h1 className="p-profile__name">{loading ? ' ' : displayName(profile)}</h1>
          <div className="p-small p-muted p-ellipsis">{profile?.email}</div>
        </div>
      </header>
      <Tabs label="Profil" value={tab} items={items} onChange={(next) => navigate({ hash: HASH[next] }, { replace: true })} />
      <div key={tab} className="p-stack p-enter">
        {loading ? (
          <Loading />
        ) : (
          <>
            {tab === 'account' && <AccountTab profile={profile} summary={summary} />}
            {tab === 'security' && <PasswordCard />}
            {tab === 'notifications' && <NotificationsTab />}
            {tab === 'payments' && <PaymentsTab />}
            {tab === 'privacy' && <PrivacyTab />}
          </>
        )}
      </div>
    </Page>
  )
}

const initials = (p: UserProfile | null) => `${p?.firstName?.[0] ?? ''}${p?.lastName?.[0] ?? ''}`.toUpperCase() || '·'

function AccountTab({ profile, summary }: { profile: UserProfile | null; summary: DashboardSummary | null }) {
  const [operationalEmail, setOperationalEmail] = useState<string | null>(null)
  const [downloading, setDownloading] = useState(false)

  useEffect(() => {
    clientMailboxService.own().then(setOperationalEmail).catch(() => setOperationalEmail(null))
  }, [])

  const approved = summary?.pfaStatus?.toLowerCase() === 'approved'
  const download = async () => {
    if (!summary?.pfaCertificatId) return
    setDownloading(true)
    try {
      await documentService.downloadAndSave(summary.pfaCertificatId, 'Certificat_Inregistrare.pdf')
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div className="p-grid p-grid--main">
      <div className="p-stack">
        <Card title="Date personale">
          <dl className="p-kv">
            <dt>Prenume</dt>
            <dd>{profile?.firstName || '—'}</dd>
            <dt>Nume</dt>
            <dd>{profile?.lastName || '—'}</dd>
            <dt>Email</dt>
            <dd>{profile?.email}</dd>
            {operationalEmail && (
              <>
                <dt title="Adresa folosită de RIDElance pentru ARR și conturile Uber/Bolt">Email operațional</dt>
                <dd className="p-mono">{operationalEmail}</dd>
              </>
            )}
            {profile && (
              <>
                <dt>Rol</dt>
                <dd>{formatRole(profile.role)}</dd>
              </>
            )}
          </dl>
        </Card>
        <PhoneCard />
      </div>
      <div className="p-stack">
        {approved && (
          <Card title="PFA" aside={<Status tone="pos">Aprobat</Status>}>
            <div className="p-stack p-stack--sm">
              <span className="p-label">CUI</span>
              <span className="p-mono" style={{ fontSize: 20, fontWeight: 600 }}>
                {summary?.pfaCui}
              </span>
              <Button icon={LuDownload} loading={downloading} disabled={!summary?.pfaCertificatId} onClick={() => void download()}>
                Certificatul de înregistrare
              </Button>
            </div>
          </Card>
        )}
        {!IS_NATIVE_APP && (
          <Link to={PFA_PATHS.svcSubscriptions} className="p-linkcard">
            <span className="p-strong">Abonament</span>
            <LuArrowRight aria-hidden />
          </Link>
        )}
      </div>
    </div>
  )
}

const LEGAL = [
  { label: 'Termeni și condiții', to: '/termeni-si-conditii' },
  { label: 'Politica de confidențialitate', to: '/privacy-policy' },
  { label: 'Politica de cookies', to: '/politica-cookies' },
  { label: 'Politica de plăți și abonamente', to: '/politica-plati-abonamente' },
]

function PrivacyTab() {
  const [deleting, setDeleting] = useState(false)
  return (
    <div className="p-grid p-grid--2">
      <Card title="Documente legale" flush bare>
        <ul className="p-list">
          {LEGAL.map((l) => (
            <li key={l.to}>
              <a className="p-list__link" href={l.to} target="_blank" rel="noreferrer">
                <span className="p-item__main">{l.label}</span>
                <LuExternalLink className="p-subtle" aria-hidden />
              </a>
            </li>
          ))}
        </ul>
      </Card>
      <Card title="Datele tale">
        <div className="p-stack">
          <p className="p-small p-muted" style={{ margin: 0 }}>
            Exportul datelor se cere din <Link to={PFA_PATHS.support}>Suport</Link>.
          </p>
          <div>
            <Button variant="danger" onClick={() => setDeleting(true)}>
              Șterge contul
            </Button>
          </div>
        </div>
      </Card>
      <DeleteAccountDialog open={deleting} onClose={() => setDeleting(false)} />
    </div>
  )
}
