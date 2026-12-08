import { useEffect, useRef, useState } from 'react'
import { LuCarTaxiFront, LuUpload } from 'react-icons/lu'

import { Badge, Button, Card, Loading, Note } from '../../pfa-ui'
import { uberService, type UberDashboardDto } from '../../../../services/uber.service'

interface UberImportAdminPanelProps {
  pfaRegistrationId: string
  clientName: string
}

const MAX_FILES = 6

function formatLei(value: number) {
  return `${value.toLocaleString('ro-RO', { maximumFractionDigits: 0 })} lei`
}

/**
 * Importul raportului Uber în contul unui client. Rapoartele CSV vin pe e-mailul biroului,
 * nu la șofer, așa că încărcarea stă aici, în fișa PFA-ului, nu în profilul clientului.
 * Clientul vede doar rezultatul, pe dashboardul lui.
 */
export function UberImportAdminPanel({ pfaRegistrationId, clientName }: UberImportAdminPanelProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [dashboard, setDashboard] = useState<UberDashboardDto | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [uploadedCount, setUploadedCount] = useState(0)

  useEffect(() => {
    let active = true

    // Perioada „total" arată tot istoricul, nu doar luna curentă: operatorul are nevoie
    // să vadă ce s-a încărcat deja, ca să nu dubleze un raport.
    uberService
      .getImportsForPfa(pfaRegistrationId, 'total')
      .then((data) => {
        if (active) setDashboard(data)
      })
      .catch((cause) => {
        console.error(cause)
        if (active) setLoadError('Nu s-a putut încărca istoricul importurilor Uber.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [pfaRegistrationId])

  const handleUpload = () => {
    if (selectedFiles.length === 0) return
    setUploading(true)
    setUploadError(null)

    uberService
      .importCsvForPfa(pfaRegistrationId, selectedFiles)
      .then(() => {
        setUploadedCount(selectedFiles.length)
        setSelectedFiles([])
        if (inputRef.current) inputRef.current.value = ''
        // Răspunsul acoperă doar luna importată; reîncărcăm tot istoricul.
        return uberService.getImportsForPfa(pfaRegistrationId, 'total').then(setDashboard)
      })
      .catch((cause: { response?: { data?: { detail?: string } } }) => {
        setUploadError(cause?.response?.data?.detail || 'CSV-ul Uber nu a putut fi importat.')
      })
      .finally(() => setUploading(false))
  }

  const imports = dashboard?.imports ?? []
  const stats = dashboard?.stats

  return (
    <Card
      icon={LuCarTaxiFront}
      title="Import raport Uber"
      meta={`${clientName} · maximum ${MAX_FILES} fișiere odată`}
      aside={
        <div className="p-row p-row--wrap" style={{ gap: 8 }}>
          <input
            ref={inputRef}
            hidden
            multiple
            accept=".csv,text/csv"
            type="file"
            onChange={(event) => setSelectedFiles(Array.from(event.target.files ?? []).slice(0, MAX_FILES))}
          />
          <Button variant="secondary" icon={LuUpload} onClick={() => inputRef.current?.click()}>
            Alege CSV
          </Button>
          <Button variant="primary" disabled={selectedFiles.length === 0 || uploading} loading={uploading} onClick={handleUpload}>
            {`Importă${selectedFiles.length ? ` (${selectedFiles.length})` : ''}`}
          </Button>
        </div>
      }
    >
      {selectedFiles.length > 0 && (
        <div className="p-row p-row--wrap" style={{ gap: 8, marginBottom: 16 }}>
          {selectedFiles.map((file) => (
            <Badge key={file.name}>{file.name}</Badge>
          ))}
        </div>
      )}

      {uploadError && (
        <div style={{ marginBottom: 16 }}>
          <Note tone="neg">{uploadError}</Note>
        </div>
      )}
      {uploadedCount > 0 && !uploadError && (
        <div style={{ marginBottom: 16 }}>
          <Note
            tone="pos"
            actions={
              <Button size="sm" variant="ghost" onClick={() => setUploadedCount(0)}>
                Închide
              </Button>
            }
          >
            {uploadedCount === 1 ? 'Raportul a fost importat' : `${uploadedCount} rapoarte au fost importate`} și venitul lunar al clientului a fost
            recalculat.
          </Note>
        </div>
      )}
      {loadError && (
        <div style={{ marginBottom: 16 }}>
          <Note tone="neg">{loadError}</Note>
        </div>
      )}

      {loading ? (
        <Loading />
      ) : (
        <>
          {stats && imports.length > 0 && (
            <div className="p-uber-stats">
              {[
                { label: 'Net total', value: formatLei(stats.netEarnings) },
                { label: 'Comision', value: formatLei(stats.commission) },
                { label: 'Curse', value: stats.trips.toLocaleString('ro-RO') },
                { label: 'Ore online', value: `${stats.onlineHours.toLocaleString('ro-RO')} h` },
              ].map((item) => (
                <div key={item.label} className="p-uber-stat">
                  <div className="p-section-label">{item.label}</div>
                  <div className="p-uber-stat__value">{item.value}</div>
                </div>
              ))}
            </div>
          )}

          {imports.length > 0 ? (
            <div className="p-stack" style={{ gap: 8 }}>
              {imports.map((item) => (
                <div key={item.id} className="p-uber-import">
                  <span className="p-ellipsis" style={{ fontWeight: 650 }}>
                    {item.fileName}
                  </span>
                  <span style={{ justifySelf: 'start' }}>
                    <Badge>{item.fileType}</Badge>
                  </span>
                  <span className="p-uber-import__wide p-muted" style={{ fontWeight: 700 }}>
                    {item.month}/{item.year}
                  </span>
                  <span className="p-uber-import__wide p-muted" style={{ fontWeight: 700, textAlign: 'right' }}>
                    {new Date(item.importedAtUtc).toLocaleDateString('ro-RO')}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="p-small p-muted" style={{ margin: 0 }}>
              Niciun raport Uber importat pentru acest client.
            </p>
          )}
        </>
      )}
    </Card>
  )
}
