import { useEffect, useState } from 'react'
import { LuCheck, LuCopy, LuLink, LuSend, LuUserPlus } from 'react-icons/lu'

import { REFERRAL_STAGE_LABELS, formatReferralDate, referralsService, type ReferralStage, type Referrals } from '../../../../services/referrals.service'
import { getErrorMessage } from '../../../../utils/errorHandler'
import { Button, Card, Empty, Input, Loading, Note, Page, PageHeader, Stat, Stats, Status, type Tone } from '../../pfa-ui'

const TONES: Record<ReferralStage, Tone> = {
  Invited: 'neutral',
  Onboarding: 'warn',
  Active: 'pos',
  Inactive: 'neutral',
  Closed: 'neg',
}

/** Recomandări: codul, invitația pe email și cine a venit prin tine. */
export function ReferralsPage() {
  const [data, setData] = useState<Referrals | null>(null)
  const [loadError, setLoadError] = useState('')
  const [email, setEmail] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState('')
  const [copied, setCopied] = useState<'code' | 'link' | null>(null)

  useEffect(() => {
    let cancelled = false
    referralsService
      .mine()
      .then((value) => !cancelled && setData(value))
      .catch((err) => !cancelled && setLoadError(getErrorMessage(err, 'Nu am putut încărca recomandările.')))
    return () => {
      cancelled = true
    }
  }, [])

  const copy = async (what: 'code' | 'link') => {
    if (!data) return
    try {
      await navigator.clipboard.writeText(what === 'code' ? data.code : data.link)
      setCopied(what)
      window.setTimeout(() => setCopied(null), 1800)
    } catch {
      // Clipboard blocat: codul rămâne vizibil, se poate copia de mână.
    }
  }

  const invite = async () => {
    const value = email.trim()
    if (!value) return
    setSending(true)
    setError('')
    setSent('')
    try {
      setData(await referralsService.invite(value))
      setSent(value)
      setEmail('')
    } catch (err) {
      setError(getErrorMessage(err, 'Invitația nu a putut fi trimisă.'))
    } finally {
      setSending(false)
    }
  }

  const referrals = data?.referrals ?? []

  return (
    <Page>
      <PageHeader title="Recomandări" />
      {loadError && <Note tone="neg">{loadError}</Note>}
      {!data && !loadError ? (
        <Loading />
      ) : (
        data && (
          <>
            <div className="p-referral">
              <div className="p-referral__code">
                <span className="p-label">Codul tău</span>
                <span className="p-referral__value p-mono">{data.code}</span>
                <div className="p-row" style={{ gap: 8 }}>
                  <Button size="sm" icon={copied === 'code' ? LuCheck : LuCopy} onClick={() => void copy('code')}>
                    {copied === 'code' ? 'Copiat' : 'Copiază codul'}
                  </Button>
                  <Button size="sm" variant="ghost" icon={copied === 'link' ? LuCheck : LuLink} onClick={() => void copy('link')}>
                    {copied === 'link' ? 'Link copiat' : 'Copiază linkul'}
                  </Button>
                </div>
              </div>
              <form
                className="p-referral__invite"
                onSubmit={(event) => {
                  event.preventDefault()
                  void invite()
                }}
              >
                <label className="p-label" htmlFor="referral-email">
                  Invită pe email
                </label>
                <div className="p-row" style={{ gap: 8 }}>
                  <Input id="referral-email" type="email" placeholder="prieten@email.ro" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" />
                  <Button type="submit" variant="primary" icon={LuSend} loading={sending} disabled={!email.trim()}>
                    Trimite
                  </Button>
                </div>
                {error && <Note tone="neg">{error}</Note>}
                {sent && <Note tone="pos">Invitație trimisă către {sent}</Note>}
              </form>
            </div>

            <Stats cols={3}>
              <Stat label="Invitații" value={referrals.length} />
              <Stat label="Acceptate" value={referrals.filter((r) => r.accepted).length} />
              <Stat label="Abonați" value={referrals.filter((r) => r.stage === 'Active').length} />
            </Stats>

            <Card title="Invitații" flush bare>
              {referrals.length === 0 ? (
                <Empty icon={LuUserPlus} title="Nicio invitație încă" />
              ) : (
                <ul className="p-list">
                  {referrals.map((r) => (
                    <li key={r.email}>
                      <div className="p-item__main">
                        <div className="p-item__title p-ellipsis">{r.name ?? r.email}</div>
                        {r.name && <div className="p-item__sub p-ellipsis">{r.email}</div>}
                      </div>
                      <div className="p-item__end">
                        <span className="p-small p-subtle p-num">{formatReferralDate(r.joinedAtUtc ?? r.invitedAtUtc)}</span>
                        <Status tone={TONES[r.stage] ?? 'neutral'}>{REFERRAL_STAGE_LABELS[r.stage] ?? r.stage}</Status>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </>
        )
      )}
    </Page>
  )
}
