import { useRef, useState } from 'react'
import { LuTrash2, LuUpload } from 'react-icons/lu'

import { uploadUrl } from '../../../../../lib/api'
import { prepareCoverImage } from '../../../../../lib/imageProcessing'
import { companyService } from '../../../../../services/company.service'
import { Button } from '../../../pfa-ui'

/**
 * Fotografia principală a mini-site-ului, în antet. Nu se refuză nicio imagine pentru că e prea
 * mică: se aduce la dimensiune aici, în browser, înainte de upload (`lib/imageProcessing.ts`).
 * Fără SVG — e o fotografie panoramică, nu o marcă vectorială.
 */

// Orice format pe care îl decodează browserul: oricum reîncodăm noi rezultatul.
const ACCEPT_ATTR = 'image/*'

/** Plafon pe fișierul *ales*, nu pe cel trimis: cel trimis e mereu mic, după procesare. */
const MAX_SOURCE_BYTES = 25 * 1024 * 1024

interface CompanyCoverPanelProps {
  coverUrl: string | null
  /** Fotografia se atașează unui profil existent, deci prima salvare trebuie să fi avut loc. */
  hasProfile: boolean
  onCoverChange: (url: string | null) => void
}

export function CompanyCoverPanel({ coverUrl, hasProfile, onCoverChange }: CompanyCoverPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const handleFile = async (file: File | undefined) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError('Alege o imagine.')
      return
    }
    if (file.size > MAX_SOURCE_BYTES) {
      setError('Fișierul depășește 25 MB.')
      return
    }
    setError(null)
    setNote(null)
    setBusy(true)
    try {
      const prepared = await prepareCoverImage(file)
      onCoverChange(await companyService.uploadCover(prepared.file))
      setNote(prepared.note)
    } catch (uploadError) {
      // La procesare poate schimba fișierul; la upload doar să mai încerce.
      setError(
        uploadError instanceof Error && uploadError.message === 'decode'
          ? 'Nu am putut citi imaginea. Formatul HEIC de pe iPhone nu e acceptat — exportă-o ca JPG.'
          : 'Nu am putut încărca fotografia. Încearcă din nou.',
      )
    } finally {
      setBusy(false)
    }
  }

  const removeCover = async () => {
    setBusy(true)
    setError(null)
    setNote(null)
    try {
      await companyService.deleteCover()
      onCoverChange(null)
    } catch {
      setError('Nu am putut șterge fotografia. Încearcă din nou.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="p-stack" style={{ gap: 12 }}>
      <div className="p-cover" style={{ backgroundImage: coverUrl ? `url(${uploadUrl(coverUrl)})` : undefined }}>
        {!coverUrl && <span>Fără fotografie, în antet apare prima mașină publicată.</span>}
      </div>
      <div className="p-row p-row--wrap" style={{ gap: 8 }}>
        <Button variant="primary" icon={LuUpload} disabled={busy || !hasProfile} loading={busy} onClick={() => inputRef.current?.click()}>
          {busy ? 'Se pregătește…' : coverUrl ? 'Schimbă fotografia' : 'Încarcă fotografia'}
        </Button>
        {coverUrl && (
          <Button icon={LuTrash2} disabled={busy} onClick={() => void removeCover()}>
            Scoate
          </Button>
        )}
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT_ATTR}
          hidden
          onChange={(event) => {
            void handleFile(event.target.files?.[0])
            // Fără reset, reîncărcarea aceluiași fișier după o eroare nu declanșează `change`.
            event.target.value = ''
          }}
        />
      </div>
      {note && <p className="p-muted p-small">{note}</p>}
      {!hasProfile && <p className="p-muted p-small">Salvează întâi datele firmei — fotografia se atașează profilului.</p>}
      {error && (
        <p role="alert" className="p-neg p-small" style={{ fontWeight: 600 }}>
          {error}
        </p>
      )}
    </div>
  )
}
