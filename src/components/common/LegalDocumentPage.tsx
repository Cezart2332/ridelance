import { useEffect, useMemo, useState, type ReactNode } from 'react'

import { usePageSeo } from '../../seo/pageSeo'
import { Note, Skeleton } from '../dashboard/pfa-ui'
import { SitePage } from '../site/SitePage'

interface LegalDocumentPageProps {
  title: string
  updatedAt: string
  documentPath: string
  errorMessage: string
  /** Sub titlu, de ex. butonul de setări al politicii de cookies. */
  action?: ReactNode
}

function isSectionTitle(line: string) {
  return /^\d+(?:\.\d+)?\.\s/.test(line)
}

function isLetteredItem(line: string) {
  return /^[a-z]\)\s/i.test(line)
}

export function LegalDocumentPage({ title, updatedAt, documentPath, errorMessage, action }: LegalDocumentPageProps) {
  // Titlurile documentelor se termină deja cu numele site-ului; în `<title>` ar apărea de două ori.
  usePageSeo({ title: title.replace(/\s+RIDElance$/, '') })
  const [documentText, setDocumentText] = useState('')
  const [hasError, setHasError] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetch(documentPath)
      .then((response) => {
        if (!response.ok) throw new Error('Legal document unavailable')
        return response.text()
      })
      .then((text) => {
        if (!cancelled) setDocumentText(text)
      })
      .catch(() => {
        if (!cancelled) setHasError(true)
      })
    return () => {
      cancelled = true
    }
  }, [documentPath])

  const lines = useMemo(
    () =>
      documentText
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line && !/^_+$/.test(line)),
    [documentText],
  )

  // „Politica de / Cookies RIDElance”: primele două cuvinte pe rândul subțire.
  const words = title.split(' ')
  const thin = words.slice(0, 2).join(' ')
  const bold = words.slice(2).join(' ')

  return (
    <SitePage thin={thin} bold={bold} aside={action}>
      <section className="s-section">
        <div className="s-container s-container--narrow">
          <p className="s-legal__date">Ultima actualizare: {updatedAt}</p>

          {hasError && <Note tone="neg">{errorMessage}</Note>}

          {!documentText && !hasError && (
            <div className="p-stack p-stack--sm">
              {Array.from({ length: 10 }).map((_, index) => (
                <Skeleton key={index} h={index % 4 === 0 ? 28 : 16} w={index % 4 === 0 ? '55%' : '100%'} />
              ))}
            </div>
          )}

          {lines.length > 0 && (
            <article className="s-legal">
              {lines.map((line, index) => {
                if (index === 0 || /^Ultima actualizare:/i.test(line)) return null
                if (isSectionTitle(line)) return <h2 key={index}>{line}</h2>
                return (
                  <p key={index} className={isLetteredItem(line) ? 's-legal__item' : undefined}>
                    {line}
                  </p>
                )
              })}
            </article>
          )}
        </div>
      </section>
    </SitePage>
  )
}
