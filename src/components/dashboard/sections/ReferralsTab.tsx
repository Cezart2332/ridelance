import { useEffect, useState } from 'react'
import { LuCopy } from 'react-icons/lu'

import { PageHeader } from '../ui'
import { Button, Card, IconButton, Input, Loading, Note } from '../pfa-ui'
import { ReferralList, ReferralStats } from '../../referrals/ReferralHistory'
import { referralsService, type Referrals } from '../../../services/referrals.service'
import { getErrorMessage } from '../../../utils/errorHandler'

/** Recomandări: codul clientului, invitația pe email și istoricul invitațiilor, cu stadiul fiecăreia. */
export function ReferralsTab() {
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
      .then((value) => {
        if (!cancelled) setData(value)
      })
      .catch((err) => {
        if (!cancelled) setLoadError(getErrorMessage(err, 'Nu am putut încărca recomandările.'))
      })
    return () => {
      cancelled = true
    }
  }, [])

  const loading = !data && !loadError

  const copy = async (what: 'code' | 'link') => {
    if (!data) return
    try {
      await navigator.clipboard.writeText(what === 'code' ? data.code : data.link)
      setCopied(what)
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

  return (
    <div className="p-stack" style={{ gap: 20, width: '100%', maxWidth: 1280, margin: '0 auto' }}>
      <PageHeader title="Recomandări" />
      {loadError && <Note tone="neg">{loadError}</Note>}
      {loading ? (
        <Loading />
      ) : (
        data && (
          <>
            <Card>
              <div className="p-stack" style={{ gap: 18 }}>
                <div className="p-row p-row--wrap" style={{ gap: 8 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="p-muted p-small">Codul tău</div>
                    <div className="p-refcode">{data.code}</div>
                  </div>
                  <IconButton icon={LuCopy} label={copied === 'code' ? 'Copiat' : 'Copiază codul'} outline onClick={() => void copy('code')} />
                  <Button onClick={() => void copy('link')}>{copied === 'link' ? 'Link copiat' : 'Copiază linkul'}</Button>
                </div>
                <form
                  className="p-refinvite"
                  onSubmit={(event) => {
                    event.preventDefault()
                    void invite()
                  }}
                >
                  <Input type="email" aria-label="Email prieten" placeholder="Email prieten" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="off" />
                  <Button type="submit" variant="primary" loading={sending} disabled={sending || !email.trim()}>
                    Trimite invitația
                  </Button>
                </form>
                {error && <Note tone="neg">{error}</Note>}
                {sent && <Note tone="pos">Invitație trimisă către {sent}</Note>}
              </div>
            </Card>
            <ReferralStats referrals={data.referrals} />
            <Card title="Invitații">
              <ReferralList referrals={data.referrals} />
            </Card>
          </>
        )
      )}
    </div>
  )
}
