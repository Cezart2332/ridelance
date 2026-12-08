import { useEffect, useState } from 'react'
import { Note } from '../dashboard/pfa-ui'

import { EmptyState, FieldGrid, Section, SectionSkeleton, StatusBadge, type StatusTone } from '../admin'
import {
  REFERRAL_STAGE_LABELS,
  formatReferralDate,
  referralsService,
  type ReferralStage,
  type Referrals,
} from '../../services/referrals.service'
import { getErrorMessage } from '../../utils/errorHandler'

const TONES: Record<ReferralStage, StatusTone> = {
  Invited: 'neutral',
  Onboarding: 'warning',
  Active: 'success',
  Inactive: 'neutral',
  Closed: 'error',
}

/** Admin → fișa clientului → Recomandări: codul lui, invitațiile trimise și stadiul fiecăreia. */
export function ClientReferralsPanel({ userId }: { userId: string }) {
  const [loaded, setLoaded] = useState<{ userId: string; data: Referrals | null; error: string } | null>(null)

  useEffect(() => {
    let cancelled = false
    referralsService
      .ofClient(userId)
      .then((data) => {
        if (!cancelled) setLoaded({ userId, data, error: '' })
      })
      .catch((err) => {
        if (!cancelled) setLoaded({ userId, data: null, error: getErrorMessage(err, 'Nu am putut încărca recomandările.') })
      })
    return () => {
      cancelled = true
    }
  }, [userId])

  const current = loaded?.userId === userId ? loaded : null
  const data = current?.data ?? null
  const referrals = data?.referrals ?? []

  return (
    <>
      <Section title="Cod de recomandare">
        {!current ? (
          <SectionSkeleton rows={1} />
        ) : current.error ? (
          <Note tone="neg">{current.error}</Note>
        ) : (
          <FieldGrid
            columns={3}
            fields={[
              { label: 'Cod', value: data?.code, numeric: true },
              { label: 'Invitații', value: String(referrals.length), numeric: true },
              { label: 'Acceptate', value: String(referrals.filter((r) => r.accepted).length), numeric: true },
              { label: 'Abonament activ', value: String(referrals.filter((r) => r.stage === 'Active').length), numeric: true },
            ]}
          />
        )}
      </Section>

      <Section title="Invitații">
        {!current ? (
          <SectionSkeleton rows={3} />
        ) : referrals.length === 0 ? (
          <EmptyState title="Nicio invitație" />
        ) : (
          <ReferralRows>
            {referrals.map((referral) => (
              <div key={referral.email} className="p-refrow">
                <div className="p-refrow__who">
                  <strong>{referral.name ?? referral.email}</strong>
                  {referral.name && <small>{referral.email}</small>}
                </div>
                <span className="p-refrow__date">{formatReferralDate(referral.joinedAtUtc ?? referral.invitedAtUtc)}</span>
                <span className="p-refrow__stage">
                  <StatusBadge tone={TONES[referral.stage] ?? 'neutral'} label={REFERRAL_STAGE_LABELS[referral.stage] ?? referral.stage} />
                </span>
              </div>
            ))}
          </ReferralRows>
        )}
      </Section>
    </>
  )
}

function ReferralRows({ children }: { children: React.ReactNode }) {
  return <div className="p-refrows">{children}</div>
}
