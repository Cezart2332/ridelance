import { useEffect, useState } from 'react'
import { LuDownload, LuExternalLink, LuX } from 'react-icons/lu'

import { documentService } from '../../services/document.service'
import { FullScreen, IconButton, Note, Spinner } from '../dashboard/pfa-ui'

/**
 * Vizualizarea unui document, în aplicație.
 *
 * Până acum fiecare „Vezi" deschidea un tab nou cu un blob: pierdeai pagina pe care erai, iar pe
 * telefon tabul nou e practic o altă aplicație. Un document se consultă des și se descarcă rar —
 * inversul a ceea ce oferea interfața.
 *
 * Nu are nevoie de niciun endpoint public. Fișierul se ia cu aceeași cerere autorizată ca la
 * descărcare, iar `URL.createObjectURL` îi dă o adresă locală pe care `<iframe>` și `<img>` o pot
 * încărca. Planul prevedea un endpoint cu token HMAC; s-a dovedit inutil, iar o rută anonimă în
 * plus către fișierele clienților e exact ce nu merită adăugat fără motiv.
 */

interface DocumentViewerProps {
  /** `null` ține dialogul închis. */
  document: { id: string; fileName: string; contentType?: string | null } | null
  onClose: () => void
}

export function DocumentViewer({ document: target, onClose }: DocumentViewerProps) {
  if (!target) return null

  // Remontare la fiecare document: starea pornește curată, fără s-o resetăm noi într-un efect.
  // Un `setState` sincron într-un efect declanșează o a doua randare pentru ceva ce React poate
  // face singur dintr-o cheie.
  return <ViewerDialog key={target.id} target={target} onClose={onClose} />
}

function ViewerDialog({
  target,
  onClose,
}: {
  target: NonNullable<DocumentViewerProps['document']>
  onClose: () => void
}) {
  const [url, setUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isPdf, setIsPdf] = useState(false)

  /** Cât timp n-avem nici fișier, nici eroare, se încarcă. Derivat, nu ținut minte. */
  const loading = url === null && error === null

  useEffect(() => {
    let cancelled = false
    let objectUrl: string | null = null

    documentService
      .download(target.id)
      .then((blob) => {
        if (cancelled) return
        objectUrl = URL.createObjectURL(blob)
        // Tipul vine de pe blob, nu din extensia numelui: un fișier redenumit „.pdf" tot imagine
        // rămâne, iar `<iframe>` ar fi afișat o pagină goală.
        setIsPdf(blob.type === 'application/pdf')
        setUrl(objectUrl)
      })
      .catch(() => {
        if (!cancelled) setError('Nu am putut deschide documentul.')
      })

    return () => {
      cancelled = true
      // Adresa locală se eliberează la închidere. Fără asta, fiecare deschidere ar lăsa fișierul
      // în memoria filei până la reîncărcarea paginii.
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [target.id])

  return (
    <FullScreen open onClose={onClose} label={target.fileName} className="p-docview">
      <div className="p-docview__backdrop" onMouseDown={onClose} aria-hidden />
      <div className="p-docview__panel">
        <div className="p-docview__head">
          <strong className="p-ellipsis">{target.fileName}</strong>

          {url && (
            <>
              <a className="p-icon-btn p-icon-btn--sm" href={url} download={target.fileName} title="Descarcă" aria-label="Descarcă">
                <LuDownload aria-hidden />
              </a>
              <a className="p-icon-btn p-icon-btn--sm" href={url} target="_blank" rel="noopener" title="Deschide în tab nou" aria-label="Deschide în tab nou">
                <LuExternalLink aria-hidden />
              </a>
            </>
          )}

          <IconButton icon={LuX} label="Închide" size="sm" onClick={onClose} />
        </div>

        <div className="p-docview__body">
          {loading && <Spinner size="lg" />}

          {error && (
            <div style={{ margin: 24 }}>
              <Note tone="neg">{error}</Note>
            </div>
          )}

          {url && !loading && !error && (isPdf ? <iframe src={url} title={target.fileName} /> : <img src={url} alt={target.fileName} />)}
        </div>
      </div>
    </FullScreen>
  )
}
