
import { StatCard, StatGrid, StatusChip, type StatusTone } from '../dashboard/ui'
import { REFERRAL_STAGE_LABELS, formatReferralDate, type Referral, type ReferralStage } from '../../services/referrals.service'

const TONES: Record<ReferralStage, StatusTone> = {
  Invited: 'neutral',
  Onboarding: 'warning',
  Active: 'active',
  Inactive: 'neutral',
  Closed: 'error',
}

/** Cifrele recomandărilor: invitate, acceptate, cu abonament activ. Aceleași la client și la admin. */
export function ReferralStats({ referrals }: { referrals: Referral[] }) {
  return (
    <StatGrid columns={3} mobileColumns={3}>
      <StatCard size="sm" label="Invitații" value={String(referrals.length)} />
      <StatCard size="sm" label="Acceptate" value={String(referrals.filter((r) => r.accepted).length)} />
      <StatCard size="sm" label="Abonați" value={String(referrals.filter((r) => r.stage === 'Active').length)} />
    </StatGrid>
  )
}

/** Lista invitațiilor, cu stadiul fiecăreia. */
export function ReferralList({ referrals }: { referrals: Referral[] }) {
  if (referrals.length === 0) {
    return <p className="p-refrows__empty">Nicio invitație</p>
  }

  return (
    <div className="p-refrows">
      {referrals.map((referral) => (
        <div key={referral.email} className="p-refrow">
          <div className="p-refrow__who">
            <strong>{referral.name ?? referral.email}</strong>
            {referral.name && <small>{referral.email}</small>}
          </div>
          <span className="p-refrow__date">{formatReferralDate(referral.joinedAtUtc ?? referral.invitedAtUtc)}</span>
          <span className="p-refrow__stage">
            <StatusChip size="sm" tone={TONES[referral.stage] ?? 'neutral'} label={REFERRAL_STAGE_LABELS[referral.stage] ?? referral.stage} />
          </span>
        </div>
      ))}
    </div>
  )
}
