import { useEffect, useState } from 'react'
import { LuCircleCheck } from 'react-icons/lu'
import { useParams } from 'react-router-dom'

import { SignaturePad, type SignatureResult } from '../components/onboarding/companyFormation/SignaturePad'
import { signingService, type SignatureRequest } from '../services/signing.service'
import { Button, Note, Spinner } from '../components/dashboard/pfa-ui'
import logo from '../assets/logo.svg'

/**
 * Pagina pe care o deschide chiriașul din email.
 *
 * Public prin proiectare: cine semnează n-are cont RIDElance și nu trebuie să-și facă unul
 * (spec §7). Linkul e autentificarea, iar pagina nu cere nimic altceva.
 *
 * Documentul se citește înainte de a fi semnat, în aceeași pagină. O semnătură dată peste un
 * fișier pe care nu l-ai deschis nu e o semnătură, e un click.
 */

export function SignDocumentPage() {
  const { token = '' } = useParams()

  const [request, setRequest] = useState<SignatureRequest | null>(null)
  const [fileUrl, setFileUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [signature, setSignature] = useState<SignatureResult | null>(null)
  const [signing, setSigning] = useState(false)
  const [signed, setSigned] = useState(false)

  useEffect(() => {
    let cancelled = false
    let objectUrl: string | null = null

    signingService
      .get(token)
      .then(async (data) => {
        if (cancelled) return
        setRequest(data)
        const blob = await signingService.downloadDocument(token)
        if (cancelled) return
        objectUrl = URL.createObjectURL(blob)
        setFileUrl(objectUrl)
      })
      .catch((cause) => {
        if (cancelled) return
        const detail = (cause as { response?: { data?: { detail?: string } } })?.response?.data?.detail
        setError(detail ?? 'Linkul nu mai e valabil.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [token])

  const sign = async () => {
    if (!signature) return
    setSigning(true)
    setError(null)
    try {
      await signingService.sign(token, signature.image)
      setSigned(true)
    } catch (cause) {
      const detail = (cause as { response?: { data?: { detail?: string } } })?.response?.data?.detail
      setError(detail ?? 'Nu am putut înregistra semnătura.')
    } finally {
      setSigning(false)
    }
  }

  return (
    <div className="s-sign">
      <div className="s-sign__wrap s-sign__wrap--md">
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
            <h1>Documentul a fost semnat</h1>
            <p>
              Proprietarul a primit versiunea semnată. Poți închide pagina — linkul nu mai poate
              fi folosit a doua oară.
            </p>
          </div>
        )}

        {!loading && request && !signed && (
          <>
            <div className="s-sign__head">
              <h1>{request.documentTitle}</h1>
              <p>
                {request.companyName} · {request.rentalCode}
              </p>
            </div>

            <div className="s-sign__doc">
              {fileUrl ? (
                <iframe src={fileUrl} title={request.documentTitle} />
              ) : (
                <div className="s-sign__center">
                  <Spinner size="lg" />
                </div>
              )}
            </div>

            <div className="s-sign__card">
              <strong className="s-sign__label">Semnătura, {request.tenantName}</strong>
              <p className="s-sign__hint">
                Semnează cu degetul sau cu mouse-ul. Se înregistrează momentul, adresa IP și
                dispozitivul, ca dovadă a semnării.
              </p>

              <SignaturePad onChange={setSignature} disabled={signing} />

              {error && <Note tone="neg">{error}</Note>}

              <Button variant="primary" size="lg" block onClick={() => void sign()} disabled={!signature || signing}>
                {signing ? 'Se înregistrează…' : 'Semnez documentul'}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
