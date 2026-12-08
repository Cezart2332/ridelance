import { useEffect, useRef, useState } from 'react'
import { LuBadgeCheck, LuUpload } from 'react-icons/lu'

import { OwnerAvatar } from '../../../common/OwnerAvatar'
import { prepareLogoImage } from '../../../../lib/imageProcessing'
import { companyService } from '../../../../services/company.service'
import { Button } from '../../pfa-ui'
import { Panel } from '../../ui'

/**
 * Uploaderul de logo, cu previzualizare în cele trei contexte cerute de spec §3.1: sidebar,
 * card de mașină și mini-site.
 *
 * Previzualizările nu sunt decor. Un logo dreptunghiular cu text mic arată acceptabil pe
 * mini-site și ilizibil în cercul de 28px de pe cardul de mașină — iar ăla e locul unde îl vede
 * publicul. Cele trei împreună sunt argumentul pentru care uploaderul cere explicit un logo, nu
 * o fotografie.
 *
 * Un logo prea mic nu se refuză, se mărește — la fel ca fotografia de antet. „Găsește altă
 * imagine" e un răspuns pe care nimeni nu-l urmează: ori renunță la logo, ori pune orice altceva
 * are la îndemână, iar cercul de 28 px de pe cardul de mașină rămâne tot gol.
 */

const ACCEPT_ATTR = 'image/*'

/** Plafon pe fișierul *ales*. Ce se trimite e mereu mic, fiindcă îl reîncodăm noi. */
const MAX_SOURCE_BYTES = 25 * 1024 * 1024

interface CompanyLogoPanelProps {
  companyName: string
  logoUrl: string | null
  verified: boolean
  /** Logo-ul se atașează unui profil existent, deci prima salvare trebuie să fi avut loc. */
  hasProfile: boolean
  onLogoChange: (url: string | null) => void
}

export function CompanyLogoPanel({
  companyName,
  logoUrl,
  verified,
  hasProfile,
  onLogoChange,
}: CompanyLogoPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const objectUrlRef = useRef<string | null>(null)

  // `blob:` URL-urile trăiesc până sunt revocate explicit; fără asta, fiecare încercare de logo
  // ar lăsa în urmă un fișier ținut în memorie până la refresh.
  useEffect(
    () => () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current)
    },
    [],
  )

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
    setUploading(true)
    try {
      const prepared = await prepareLogoImage(file)
      const url = await companyService.uploadLogo(prepared.file)
      // Previzualizarea locală nu mai e necesară odată ce serverul a răspuns cu calea reală.
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current)
        objectUrlRef.current = null
      }
      onLogoChange(url)
      setNote(prepared.note)
    } catch (uploadError) {
      setError(
        uploadError instanceof Error && uploadError.message === 'decode'
          ? 'Nu am putut citi imaginea. Formatul HEIC de pe iPhone nu e acceptat — exportă-o ca PNG.'
          : 'Nu am putut încărca logo-ul. Încearcă din nou.',
      )
    } finally {
      setUploading(false)
    }
  }

  return (
    <Panel title="Logo firmă">
      <div className="p-stack" style={{ gap: 20 }}>
        <div className="p-row p-row--wrap" style={{ gap: 16 }}>
          <OwnerAvatar name={companyName} logoUrl={logoUrl} size={72} />
          <Button variant="primary" icon={LuUpload} loading={uploading} disabled={uploading || !hasProfile} onClick={() => inputRef.current?.click()}>
            {logoUrl ? 'Schimbă logo-ul' : 'Încarcă logo'}
          </Button>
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

        {!hasProfile && <p className="p-small p-muted" style={{ margin: 0 }}>Salvează întâi datele firmei.</p>}

        {note && (
          <p className="p-small p-muted" style={{ margin: 0, fontWeight: 600 }}>
            {note}
          </p>
        )}

        {error && (
          <p role="alert" className="p-small p-neg" style={{ margin: 0, fontWeight: 600 }}>
            {error}
          </p>
        )}

        <div>
          <div className="p-small" style={{ fontWeight: 700, marginBottom: 10 }}>
            Cum se vede
          </div>
          <div className="p-logo-previews">
            <PreviewTile label="În meniu">
              <div className="p-row" style={{ gap: 10, minWidth: 0 }}>
                <OwnerAvatar name={companyName} logoUrl={logoUrl} size={34} />
                <div style={{ minWidth: 0 }}>
                  <div className="p-ellipsis p-small" style={{ fontWeight: 800 }}>
                    {companyName}
                  </div>
                  {verified && (
                    <div className="p-xs p-muted" style={{ fontWeight: 600 }}>
                      Flotă verificată
                    </div>
                  )}
                </div>
              </div>
            </PreviewTile>

            <PreviewTile label="Pe cardul de mașină">
              <div className="p-row" style={{ gap: 7, minWidth: 0 }}>
                <OwnerAvatar name={companyName} logoUrl={logoUrl} size={28} />
                <span className="p-ellipsis p-xs" style={{ fontWeight: 700, minWidth: 0 }}>
                  {companyName}
                </span>
                {verified && <LuBadgeCheck aria-hidden className="p-accent" style={{ width: 15, height: 15, flexShrink: 0 }} />}
              </div>
            </PreviewTile>

            <PreviewTile label="Pe mini-site">
              <div className="p-stack" style={{ gap: 8, alignItems: 'flex-start', minWidth: 0 }}>
                <OwnerAvatar name={companyName} logoUrl={logoUrl} size={48} />
                <span className="p-ellipsis" style={{ fontWeight: 800, maxWidth: '100%' }}>
                  {companyName}
                </span>
              </div>
            </PreviewTile>
          </div>
        </div>
      </div>
    </Panel>
  )
}

function PreviewTile({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="p-logo-tile">
      <div className="p-section-label" style={{ marginBottom: 10 }}>
        {label}
      </div>
      {children}
    </div>
  )
}
