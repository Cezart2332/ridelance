import { LuMap } from 'react-icons/lu'

/**
 * Ce se vede în locul hărții când nu există token Mapbox.
 *
 * Alternativa — un container gol — arată ca o pagină stricată și trimite pe cineva să caute un
 * bug care nu există. Mesajul spune exact ce lipsește.
 */
export function MapUnavailable({ hint }: { hint?: string }) {
  return (
    <div className="p-map-off">
      <LuMap aria-hidden />
      <strong>Harta nu e disponibilă</strong>
      <p>
        {hint ??
          'Lipsește VITE_MAPBOX_TOKEN din build. Vite coace variabilele `VITE_*` în bundle, deci tokenul trebuie dat ca build arg — setat doar ca variabilă de runtime nu ajunge la el.'}
      </p>
    </div>
  )
}
