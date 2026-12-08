import { useEffect, useState } from 'react'
import { LuCircleCheck } from 'react-icons/lu'
import { useParams } from 'react-router-dom'

import { SignaturePad, type SignatureResult } from '../components/onboarding/companyFormation/SignaturePad'
import { api } from '../lib/axios'
import { Button, Note, Spinner } from '../components/dashboard/pfa-ui'
import logo from '../assets/logo.svg'

interface OwnerConsentRequest {
  ownerName: string
  applicantName: string
  officeAddress: string
  consentText: string
  expiresAtUtc: string
}

const errorDetail = (cause: unknown, fallback: string) =>
  (cause as { response?: { data?: { detail?: string } } })?.response?.data?.detail ?? fallback

/**
 * Acordul proprietarului sediului, deschis din email. Public: proprietarul n-are cont, iar linkul
 * e autentificarea. Declarația se citește în pagină, apoi se semnează.
 */
export function OwnerConsentPage() {
  const { token = '' } = useParams()

  const [request, setRequest] = useState<OwnerConsentRequest | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [signature, setSignature] = useState<SignatureResult | null>(null)
  const [signing, setSigning] = useState(false)
  const [signed, setSigned] = useState(false)

  useEffect(() => {
    let cancelled = false
    api
      .get<OwnerConsentRequest>(`/owner-consent/${token}`)
      .then((res) => {
        if (!cancelled) setRequest(res.data)
      })
      .catch((cause) => {
        if (!cancelled) setError(errorDetail(cause, 'Linkul nu mai e valabil.'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [token])

  const sign = async () => {
    if (!signature) return
    setSigning(true)
    setError(null)
    try {
      await api.post(`/owner-consent/${token}`, { signatureImage: signature.image })
      setSigned(true)
    } catch (cause) {
      setError(errorDetail(cause, 'Nu am putut înregistra semnătura.'))
    } finally {
      setSigning(false)
    }
  }

  return (
    <div className="s-sign">
      <div className="s-sign__wrap">
        <img className="s-sign__logo" src={logo} alt="RIDElance" />

        {loading && (
          <div className="s-sign__center">
            <Spinner size="lg" />
          </div>
        )}

        {!loading && error && !request && <Note tone="neg">{error}</Note>}

        {signed && (
          <div className="s-sign__done">
            <LuCircleCheck aria-hidden />
            <h1>Acordul a fost semnat</h1>
          </div>
        )}

        {!loading && request && !signed && (
          <>
            <div className="s-sign__head">
              <h1>Acordul proprietarului pentru sediul profesional</h1>
            </div>

            <div className="s-sign__card">
              <p className="s-sign__text">{request.consentText}</p>
            </div>

            <div className="s-sign__card">
              <strong className="s-sign__label">Semnătura, {request.ownerName}</strong>

              <SignaturePad onChange={setSignature} disabled={signing} />

              {error && <Note tone="neg">{error}</Note>}

              <Button variant="primary" size="lg" block onClick={() => void sign()} disabled={!signature || signing}>
                {signing ? 'Se înregistrează…' : 'Semnez acordul'}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
