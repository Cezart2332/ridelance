import { useEffect, useId, useRef, useState, type ReactElement } from 'react'

/**
 * Informarea de la prețurile „La Rămânere”: o condiție contractuală, sub un asterisc care se
 * deschide la hover sau la click. Click-ul e oprit din propagare fiindcă declanșatorul stă peste
 * un card care navighează.
 */

const TITLE = 'Prețurile „La Rămânere”'

const PARAGRAPHS = [
  'Prețurile reduse afișate pentru vehiculele „La Rămânere” sunt disponibile exclusiv clienților cu abonament RIDElance PRO activ.',
  'Reducerea se menține doar pe perioada în care abonamentul RIDElance PRO este activ și achitat. Dacă abonamentul expiră, este suspendat sau nu mai este plătit, prețul săptămânal al vehiculului revine automat la tariful standard, începând cu următoarea perioadă de facturare.',
  'Condiția este prevăzută în Contractul de Rămânere, iar continuarea beneficiului ține de menținerea unui abonament RIDElance PRO activ pe toată durata contractului.',
]

/** Asteriscul de pus lângă etichetă. Ridicat ca exponent, în aceeași culoare cu textul. */
export function StayAsterisk() {
  return (
    <span aria-hidden className="s-stay-star">
      *
    </span>
  )
}

interface StayPriceNoteProps {
  /** Declanșatorul — pastila, chipul sau textul de care se agață informarea. */
  children: ReactElement
}

export function StayPriceNote({ children }: StayPriceNoteProps) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLSpanElement | null>(null)
  const id = useId()

  useEffect(() => {
    if (!open) return undefined
    const away = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open])

  return (
    <span
      ref={ref}
      className="s-stay"
      role="button"
      tabIndex={0}
      aria-label={`${TITLE} — condiții`}
      aria-expanded={open}
      aria-describedby={open ? id : undefined}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      onClick={(event) => {
        event.preventDefault()
        event.stopPropagation()
        setOpen((value) => !value)
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return
        event.preventDefault()
        event.stopPropagation()
        setOpen((value) => !value)
      }}
    >
      {children}
      {open && (
        <span role="tooltip" id={id} className="s-stay__pop">
          <strong>{TITLE}</strong>
          {PARAGRAPHS.map((paragraph) => (
            <span key={paragraph}>{paragraph}</span>
          ))}
        </span>
      )}
    </span>
  )
}
