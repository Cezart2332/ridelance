import { useEffect, useRef, useState } from 'react'

import { Note, Spinner } from '../../../../components/dashboard/pfa-ui'

import { normalizeForSearch } from './search'

const RENDER_SCALE = 1.4

/**
 * PDF-ul original, randat cu pdf.js: canvas + text layer (spec F2). `highlight` e fragmentul sursă
 * al câmpului activ; se caută în text layer și se evidențiază rândul care îl conține.
 * `onText` primește textul complet, ca ecranul să poată marca „sursă negăsită”.
 */
export function PdfViewer({
  file,
  highlight,
  onText,
}: {
  file: Blob
  highlight: string | null
  onText?: (text: string) => void
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<{ file: Blob; status: 'ready' | 'error'; message?: string } | null>(null)
  const onTextRef = useRef(onText)

  useEffect(() => {
    onTextRef.current = onText
  }, [onText])

  useEffect(() => {
    let cancelled = false
    const container = containerRef.current
    if (!container) return

    const render = async () => {
      const pdfjs = await import('pdfjs-dist')
      const { default: workerUrl } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
      const document = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise
      if (cancelled) return
      container.replaceChildren()
      const texts: string[] = []

      for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber++) {
        const page = await document.getPage(pageNumber)
        if (cancelled) return
        const viewport = page.getViewport({ scale: RENDER_SCALE })

        const pageBox = window.document.createElement('div')
        pageBox.className = 'pdf-page'
        pageBox.style.width = `${viewport.width}px`
        pageBox.style.height = `${viewport.height}px`
        pageBox.style.setProperty('--scale-factor', String(viewport.scale))
        pageBox.style.setProperty('--total-scale-factor', String(viewport.scale))
        pageBox.style.setProperty('--user-unit', '1')
        pageBox.style.setProperty('--scale-round-x', '1px')
        pageBox.style.setProperty('--scale-round-y', '1px')

        const canvas = window.document.createElement('canvas')
        canvas.width = Math.floor(viewport.width)
        canvas.height = Math.floor(viewport.height)
        pageBox.appendChild(canvas)

        const textBox = window.document.createElement('div')
        textBox.className = 'textLayer'
        pageBox.appendChild(textBox)
        container.appendChild(pageBox)

        await page.render({ canvas, viewport }).promise
        const content = await page.getTextContent()
        texts.push(content.items.map((item) => ('str' in item ? item.str : '')).join('\n'))
        await new pdfjs.TextLayer({ textContentSource: content, container: textBox, viewport }).render()
      }
      if (cancelled) return
      setState({ file, status: 'ready' })
      onTextRef.current?.(texts.join('\n'))
    }

    render().catch((error: unknown) => {
      if (!cancelled) setState({ file, status: 'error', message: error instanceof Error ? error.message : undefined })
    })
    return () => {
      cancelled = true
    }
  }, [file])

  // Evidențierea: rândurile din text layer care conțin fragmentul.
  useEffect(() => {
    const container = containerRef.current
    if (!container || state?.status !== 'ready') return
    const spans = [...container.querySelectorAll<HTMLSpanElement>('.textLayer span')]
    spans.forEach((span) => span.classList.remove('source-highlight'))
    if (!highlight) return
    const needle = normalizeForSearch(highlight)
    const matches = spans.filter((span) => normalizeForSearch(span.textContent ?? '').includes(needle))
    matches.forEach((span) => span.classList.add('source-highlight'))
    matches[0]?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [highlight, state])

  const ready = state?.file === file && state.status === 'ready'
  const failed = state?.file === file && state.status === 'error'

  return (
    <div className="ac-pdf">
      {failed && <Note tone="neg">PDF-ul nu a putut fi afișat{state?.message ? `: ${state.message}` : '.'}</Note>}
      {!ready && !failed && (
        <div className="ac-pdf__spin">
          <Spinner size="lg" />
        </div>
      )}
      <div ref={containerRef} className="ac-pdf__pages" />
    </div>
  )
}
