import { useEffect, useRef, useState } from 'react'
import { LuPenLine } from 'react-icons/lu'

import { SignaturePad, type SignatureResult } from '../../../onboarding/companyFormation/SignaturePad'
import { companyService } from '../../../../services/company.service'
import { documentService } from '../../../../services/document.service'
import { Button } from '../../pfa-ui'
import { Panel } from '../../ui'

/**
 * Specimenul de semnătură al firmei.
 *
 * Se desenează o dată aici și se tipărește apoi pe fiecare contract și proces-verbal generat, pe
 * linia proprietarului. Altfel proprietarul ar fi trebuit să printeze, să semneze și să scaneze
 * fiecare document — pentru o semnătură care e de fiecare dată aceeași.
 *
 * Nu se încarcă dintr-un fișier, se desenează: o poză cu o semnătură de pe alt act e exact felul
 * de imagine pe care n-o vrem urcată aici.
 */

interface CompanySignaturePanelProps {
  /** Specimenul salvat, sau `null` dacă nu există încă. */
  signatureDocumentId: string | null
  /** Semnătura se atașează unui profil existent, deci prima salvare trebuie să fi avut loc. */
  hasProfile: boolean
  onSignatureChange: (documentId: string | null) => void
}

export function CompanySignaturePanel({
  signatureDocumentId,
  hasProfile,
  onSignatureChange,
}: CompanySignaturePanelProps) {
  const [drawing, setDrawing] = useState(false)
  const [signature, setSignature] = useState<SignatureResult | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Previzualizarea se ține împreună cu id-ul din care a ieșit, ca la o schimbare de semnătură să
  // nu se afișeze o clipă imaginea veche sub id-ul nou.
  const [preview, setPreview] = useState<{ id: string; url: string } | null>(null)

  const objectUrlRef = useRef<string | null>(null)

  // Specimenul e un document criptat: se cere cu sesiunea, nu se poate pune direct într-un `src`.
  useEffect(() => {
    if (!signatureDocumentId) return

    let cancelled = false

    void documentService
      .download(signatureDocumentId)
      .then((blob) => {
        if (cancelled) return
        const url = URL.createObjectURL(blob)
        objectUrlRef.current = url
        setPreview({ id: signatureDocumentId, url })
      })
      .catch(() => undefined)

    // `blob:` URL-urile trăiesc până sunt revocate explicit; fără asta, fiecare schimbare de
    // semnătură ar lăsa în urmă un fișier ținut în memorie până la refresh.
    return () => {
      cancelled = true
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current)
        objectUrlRef.current = null
      }
    }
  }, [signatureDocumentId])

  const save = async () => {
    if (!signature) return

    setSaving(true)
    setError(null)
    try {
      const id = await companyService.saveSignature(signature.image)
      onSignatureChange(id)
      setDrawing(false)
      setSignature(null)
    } catch {
      setError('Nu am putut salva semnătura. Încearcă din nou.')
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    setSaving(true)
    setError(null)
    try {
      await companyService.deleteSignature()
      onSignatureChange(null)
    } catch {
      setError('Nu am putut șterge semnătura. Încearcă din nou.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Panel title="Semnătura firmei">
      <div className="p-stack" style={{ gap: 20 }}>
        {!hasProfile && <p className="p-small p-muted" style={{ margin: 0 }}>Salvează întâi datele firmei.</p>}

        {!drawing && (
          <div className="p-row p-row--wrap" style={{ gap: 16 }}>
            <div className="p-sigbox">
              {preview && preview.id === signatureDocumentId ? (
                <img src={preview.url} alt="Semnătura firmei" />
              ) : (
                <span className="p-xs p-muted">Nicio semnătură</span>
              )}
            </div>

            <div className="p-row p-row--wrap" style={{ gap: 8 }}>
              <Button variant="primary" icon={LuPenLine} disabled={saving || !hasProfile} onClick={() => setDrawing(true)}>
                {signatureDocumentId ? 'Schimbă semnătura' : 'Adaugă semnătura'}
              </Button>
              {signatureDocumentId && (
                <Button variant="ghost" disabled={saving} onClick={() => void remove()}>
                  Șterge
                </Button>
              )}
            </div>
          </div>
        )}

        {drawing && (
          <div className="p-stack" style={{ gap: 12 }}>
            <SignaturePad onChange={setSignature} disabled={saving} />
            <div className="p-row" style={{ gap: 8 }}>
              <Button variant="primary" loading={saving} disabled={saving || signature === null} onClick={() => void save()}>
                Salvează semnătura
              </Button>
              <Button
                variant="ghost"
                disabled={saving}
                onClick={() => {
                  setDrawing(false)
                  setSignature(null)
                }}
              >
                Renunță
              </Button>
            </div>
          </div>
        )}

        {error && (
          <p role="alert" className="p-small p-neg" style={{ margin: 0, fontWeight: 600 }}>
            {error}
          </p>
        )}

        <p className="p-xs p-muted" style={{ margin: 0 }}>
          Documentele deja generate nu se schimbă.
        </p>
      </div>
    </Panel>
  )
}
