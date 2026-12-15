import { useEffect, useRef, useState } from 'react'
import { LuDownload, LuExternalLink, LuX, LuZoomIn, LuZoomOut } from 'react-icons/lu'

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
 *
 * Imaginea pornește încadrată în ecran (o poză de bon e mult mai înaltă decât lată) și se mărește
 * cu butoanele sau cu dublu clic / dublă atingere; mărită, se derulează cu degetul. Pe telefon,
 * PDF-ul dintr-un `<iframe>` nu se derulează (iOS arată doar prima pagină, Android nu-l afișează
 * deloc), așa că acolo paginile se desenează cu pdf.js, pe lățimea ecranului.
 */

interface DocumentViewerProps {
  /** `null` ține dialogul închis. */
  document: { id: string; fileName: string; contentType?: string | null } | null
  onClose: () => void
}

/**
 * Lățimea documentului față de ecran, pe trepte. Treapta 0 e încadrarea (tot documentul vizibil); un
 * bon e mult mai înalt decât lat, așa că prima mărire îl întinde pe toată lățimea, unde se citește.
 */
const ZOOM_STEPS = [1, 1, 1.5, 2, 3] as const

export function DocumentViewer({ document: target, onClose }: DocumentViewerProps) {
  if (!target) return null

  // Remontare la fiecare document: starea pornește curată, fără s-o resetăm noi într-un efect.
  // Un `setState` sincron într-un efect declanșează o a doua randare pentru ceva ce React poate
  // face singur dintr-o cheie.
  return <ViewerDialog key={target.id} target={target} onClose={onClose} />
}

/** Ecran tactil fără mouse: telefon sau tabletă. Acolo `<iframe>`-ul cu PDF nu e utilizabil. */
function isTouchOnly(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(hover: none) and (pointer: coarse)').matches
}

function ViewerDialog({
  target,
  onClose,
}: {
  target: NonNullable<DocumentViewerProps['document']>
  onClose: () => void
}) {
  const [file, setFile] = useState<{ blob: Blob; url: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [zoom, setZoom] = useState(0)
  const [touch] = useState(isTouchOnly)

  /** Cât timp n-avem nici fișier, nici eroare, se încarcă. Derivat, nu ținut minte. */
  const loading = file === null && error === null
  const isPdf = file?.blob.type === 'application/pdf'
  // Pe desktop PDF-ul are deja vizualizatorul browserului, cu zoom și căutare proprii.
  const zoomable = file !== null && !error && (!isPdf || touch)
  // Paginile PDF-ului pornesc deja pe toată lățimea: treapta de încadrare a imaginii nu le privește.
  const steps: readonly number[] = isPdf ? ZOOM_STEPS.slice(1) : ZOOM_STEPS
  const scale = steps[Math.min(zoom, steps.length - 1)]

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
        setFile({ blob, url: objectUrl })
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

  const toggleZoom = () => setZoom((current) => (current === 0 ? 1 : 0))

  return (
    <FullScreen open onClose={onClose} label={target.fileName} className="p-docview">
      <div className="p-docview__backdrop" onMouseDown={onClose} aria-hidden />
      <div className="p-docview__panel">
        <div className="p-docview__head">
          <strong className="p-ellipsis">{target.fileName}</strong>

          {zoomable && (
            <>
              <IconButton icon={LuZoomOut} label="Micșorează" size="sm" disabled={zoom === 0} onClick={() => setZoom((current) => Math.max(0, current - 1))} />
              <IconButton
                icon={LuZoomIn}
                label="Mărește"
                size="sm"
                disabled={zoom >= steps.length - 1}
                onClick={() => setZoom((current) => Math.min(steps.length - 1, current + 1))}
              />
            </>
          )}

          {file && (
            <>
              <a className="p-icon-btn p-icon-btn--sm" href={file.url} download={target.fileName} title="Descarcă" aria-label="Descarcă">
                <LuDownload aria-hidden />
              </a>
              <a className="p-icon-btn p-icon-btn--sm" href={file.url} target="_blank" rel="noopener" title="Deschide în tab nou" aria-label="Deschide în tab nou">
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

          {file && !error && isPdf && !touch && <iframe src={file.url} title={target.fileName} />}

          {file && !error && isPdf && touch && (
            <div className="p-docview__scroll p-docview__scroll--pages" data-testid="docview-scroll">
              <PdfPages file={file.blob} scale={scale} onFail={() => setError('Nu am putut afișa PDF-ul. Descarcă-l sau deschide-l în tab nou.')} />
            </div>
          )}

          {file && !error && !isPdf && (
            <div className="p-docview__scroll" data-testid="docview-scroll">
              <img
                src={file.url}
                alt={target.fileName}
                className={zoom === 0 ? 'is-fit' : undefined}
                style={zoom === 0 ? undefined : { width: `${scale * 100}%` }}
                onDoubleClick={toggleZoom}
                draggable={false}
              />
            </div>
          )}
        </div>
      </div>
    </FullScreen>
  )
}

/**
 * Paginile PDF-ului desenate pe lățimea ecranului. Se desenează o singură dată, cu rezoluție de
 * două ori mai mare: mărirea până la 2× rămâne clară fără o nouă randare, doar din CSS.
 */
function PdfPages({ file, scale, onFail }: { file: Blob; scale: number; onFail: () => void }) {
  const host = useRef<HTMLDivElement>(null)
  const fail = useRef(onFail)

  useEffect(() => {
    fail.current = onFail
  }, [onFail])

  useEffect(() => {
    let cancelled = false
    const container = host.current
    if (!container) return undefined

    const render = async () => {
      const pdfjs = await import('pdfjs-dist')
      const { default: workerUrl } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
      const pdf = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise
      if (cancelled) return
      const width = container.clientWidth || window.innerWidth
      const density = Math.min(window.devicePixelRatio || 1, 2) * 2
      container.replaceChildren()

      for (let number = 1; number <= pdf.numPages; number++) {
        const page = await pdf.getPage(number)
        if (cancelled) return
        const natural = page.getViewport({ scale: 1 })
        const viewport = page.getViewport({ scale: (width / natural.width) * density })
        const canvas = window.document.createElement('canvas')
        canvas.className = 'p-docview__page'
        canvas.width = Math.floor(viewport.width)
        canvas.height = Math.floor(viewport.height)
        canvas.style.aspectRatio = `${natural.width} / ${natural.height}`
        container.appendChild(canvas)
        await page.render({ canvas, viewport }).promise
      }
    }

    render().catch(() => {
      if (!cancelled) fail.current()
    })
    return () => {
      cancelled = true
    }
  }, [file])

  return <div ref={host} className="p-docview__pages" style={{ width: `${scale * 100}%` }} />
}
