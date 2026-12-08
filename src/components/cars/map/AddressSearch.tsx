import { useEffect, useId, useRef, useState } from 'react'

import { Combobox, Field } from '../../dashboard/pfa-ui'
import { MAPBOX_AVAILABLE } from '../../../lib/mapbox'
import { searchAddress, type GeocodeResult } from '../../../lib/geocoding'

/**
 * Căutarea unei adrese, cu sugestii de la Mapbox.
 *
 * Alegerea unei sugestii dă coordonatele: utilizatorul scrie o adresă, nu latitudine și
 * longitudine. Cifrele alea sunt o unealtă de programator, nu un câmp de formular.
 */
interface AddressSearchProps {
  label?: string
  /** Textul afișat când există deja o locație aleasă. */
  value: string
  onPick: (result: GeocodeResult) => void
  helperText?: string
}

export function AddressSearch({ label = 'Caută adresa', value, onPick, helperText }: AddressSearchProps) {
  const id = useId()
  const [input, setInput] = useState('')
  const [options, setOptions] = useState<GeocodeResult[]>([])
  const [loading, setLoading] = useState(false)
  const abortRef = useRef<AbortController | null>(null)

  // Sub trei litere nu se caută, iar lista se ascunde prin derivare, nu prin golirea stării.
  const query = input.trim()
  const tooShort = query.length < 3
  const visible = tooShort ? [] : options

  useEffect(() => {
    if (query.length < 3) return

    // Debounce: fiecare tastă ar fi o cerere, iar Mapbox le numără.
    const timer = setTimeout(() => {
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller
      setLoading(true)

      searchAddress(query, controller.signal)
        .then(setOptions)
        .catch(() => {
          // Anularea e normală la fiecare tastă nouă; o eroare reală lasă lista goală.
        })
        .finally(() => setLoading(false))
    }, 300)

    return () => clearTimeout(timer)
  }, [query])

  return (
    <Field label={label} htmlFor={id} hint={value ? `Selectat: ${value}` : helperText}>
      <Combobox
        id={id}
        value={input}
        onInputChange={setInput}
        options={visible}
        getLabel={(option) => option.label}
        onPick={onPick}
        loading={loading}
        emptyText={tooShort ? 'Scrie cel puțin 3 litere' : 'Nicio adresă găsită'}
        placeholder={MAPBOX_AVAILABLE ? 'Strada, numărul, orașul' : 'Căutarea are nevoie de harta configurată'}
        disabled={!MAPBOX_AVAILABLE}
      />
    </Field>
  )
}
