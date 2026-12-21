import { useEffect, useState } from 'react'
import { LuCar } from 'react-icons/lu'
import { Link } from 'react-router-dom'

import { srlCarPath } from '../../../../config/srlNavigation'
import { documentService, type CarDossier, type CarDossierSlot } from '../../../../services/document.service'
import { Badge, Bar, Button, Card, Empty, Page, PageHeader, Skeleton, type Tone } from '../../pfa-ui'
import { carName, formatDay } from '../data/fleet'
import { useFleet } from '../data/useFleet'
import { CarPhoto } from '../FleetTile'
import { SrlTabs } from '../PageTabs'
import { PageError, PageLoading } from '../parts'

const TITLE = 'Documente'

const SLOT: Record<CarDossierSlot['state'], { label: string; tone: Tone }> = {
  missing: { label: 'Lipsește', tone: 'neutral' },
  valid: { label: 'Valabil', tone: 'pos' },
  expiring_soon: { label: 'Expiră curând', tone: 'warn' },
  expired: { label: 'Expirat', tone: 'neg' },
}

/** Dosarele mașinilor, unul lângă altul: ce lipsește și ce expiră, fără să deschizi fiecare mașină. */
export function SrlCarDocumentsPage() {
  const { data, error, reload } = useFleet()
  const [dossiers, setDossiers] = useState<Record<string, CarDossier | null>>({})
  const ids = data?.cars.map((car) => car.id).join(',') ?? ''

  useEffect(() => {
    let cancelled = false
    for (const id of ids.split(',').filter(Boolean)) {
      documentService
        .getCarDossier(id)
        // Un dosar care nu se încarcă nu le ascunde pe celelalte.
        .catch(() => null)
        .then((dossier) => {
          if (!cancelled) setDossiers((current) => ({ ...current, [id]: dossier }))
        })
    }
    return () => {
      cancelled = true
    }
  }, [ids])

  if (error && !data) return <PageError title={TITLE} message={error} onRetry={reload} />
  if (!data) return <PageLoading title={TITLE} />

  return (
    <Page>
      <PageHeader title={TITLE} />
      <SrlTabs group="documents" />
      {data.cars.length === 0 ? (
        <Card><Empty icon={LuCar} title="Nicio mașină în flotă" /></Card>
      ) : (
        <div className="p-grid p-grid--2">
          {data.cars.map((car) => {
            const dossier = dossiers[car.id]
            return (
              <Card
                key={car.id}
                bare
                title={
                  <Link to={srlCarPath(car.id)} className="p-row p-rowlink" style={{ gap: 12 }}>
                    <span className="p-carthumb"><CarPhoto car={car} /></span>
                    <span style={{ minWidth: 0 }}>
                      <span className="p-ellipsis" style={{ display: 'block' }}>{carName(car)}</span>
                      <span className="p-xs p-subtle">{car.details?.plateNumber || 'fără număr'}</span>
                    </span>
                  </Link>
                }
                aside={<Button size="sm" to={`${srlCarPath(car.id)}?actiune=document`}>Deschide dosarul</Button>}
              >
                {dossier === undefined ? (
                  <div style={{ padding: 16 }}><Skeleton h={120} /></div>
                ) : dossier === null ? (
                  <p className="p-tableempty">Nu am putut încărca dosarul.</p>
                ) : (
                  <>
                    <div className="p-dossierbar">
                      <Bar parts={[{ value: dossier.completionPercent, label: `${dossier.completionPercent}% complet` }, { value: 100 - dossier.completionPercent, color: 'var(--surface-3)' }]} />
                      <span className="p-small p-muted p-num">{dossier.completionPercent}%</span>
                    </div>
                    <ul className="p-list">
                      {dossier.slots.map((slot) => (
                        <li key={slot.category}>
                          <span className="p-item__main p-item__title p-ellipsis">{slot.label}</span>
                          {slot.expiresAtUtc && <span className="p-small p-subtle p-nowrap">{formatDay(slot.expiresAtUtc)}</span>}
                          {/* Un act opțional care lipsește nu e o problemă, deci nu se anunță ca una. */}
                          <Badge tone={slot.state === 'missing' && slot.required ? 'warn' : SLOT[slot.state].tone}>{slot.state === 'missing' && !slot.required ? 'Opțional' : SLOT[slot.state].label}</Badge>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </Card>
            )
          })}
        </div>
      )}
    </Page>
  )
}
