import { useRef, useState } from 'react'
import { LuScanLine } from 'react-icons/lu'

import { carsService, type VehicleRegistrationScan } from '../../../services/cars.service'
import { Spinner } from '../pfa-ui'

/**
 * Citește talonul și completează numărul de înmatriculare și VIN-ul. Fișierul ales aici nu se
 * salvează — e o citire, nu o depunere în dosarul mașinii. Ce s-a completat și ce merită
 * verificat se spune sub buton.
 */

type State = { kind: 'idle' } | { kind: 'scanning' } | { kind: 'done'; message: string; warning: boolean }

export interface TalonScanProps {
  /** Ce s-a citit. Părintele decide în ce câmpuri pune valorile. */
  onRead: (scan: VehicleRegistrationScan) => void
}

/** Ce s-a completat și ce merită verificat, într-o singură propoziție. */
function summarise(scan: VehicleRegistrationScan): { message: string; warning: boolean } {
  if (scan.note) return { message: scan.note, warning: true }

  const filled = [scan.plateNumber && 'numărul', scan.vin && 'VIN-ul'].filter(Boolean)
  const suspect = [scan.plateNumber && !scan.plateNumber.matchesFormat && 'numărul', scan.vin && !scan.vin.matchesFormat && 'VIN-ul'].filter(Boolean)

  if (filled.length === 0) return { message: 'N-am găsit nimic de completat în document.', warning: true }
  const completed = `Am completat ${filled.join(' și ')}.`
  return suspect.length > 0
    ? { message: `${completed} Verifică ${suspect.join(' și ')} — nu arată a format obișnuit.`, warning: true }
    : { message: completed, warning: false }
}

export function TalonScan({ onRead }: TalonScanProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [state, setState] = useState<State>({ kind: 'idle' })

  const scan = async (file: File | undefined) => {
    if (!file) return
    setState({ kind: 'scanning' })
    try {
      const result = await carsService.scanRegistration(file)
      onRead(result)
      setState({ kind: 'done', ...summarise(result) })
    } catch (cause) {
      const detail = (cause as { response?: { data?: { detail?: string } } })?.response?.data?.detail
      setState({ kind: 'done', message: detail ?? 'Nu am putut citi documentul. Completează câmpurile de mai jos.', warning: true })
    } finally {
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const scanning = state.kind === 'scanning'

  return (
    <div>
      <button type="button" className="p-scan" disabled={scanning} onClick={() => inputRef.current?.click()}>
        <span className="p-scan__icon">{scanning ? <Spinner size="sm" /> : <LuScanLine aria-hidden />}</span>
        <strong>{scanning ? 'Se citește talonul…' : 'Scanează talonul'}</strong>
      </button>
      <input
        type="file"
        ref={inputRef}
        accept="image/jpeg,image/png,application/pdf"
        onChange={(event) => void scan(event.target.files?.[0])}
        hidden
      />
      {state.kind === 'done' && <p className={state.warning ? 'p-scan__msg p-warn' : 'p-scan__msg p-accent'}>{state.message}</p>}
    </div>
  )
}

export default TalonScan
