import { LuLocateOff } from 'react-icons/lu'

import { AddressSearch } from '../../../../cars/map/AddressSearch'
import { PinPicker } from '../../../../cars/map/LazyMaps'
import { MAPBOX_AVAILABLE } from '../../../../../lib/mapbox'
import type { PickupLocation } from '../../../../../services/company.service'
import { Button, Field, Input, Textarea } from '../../../pfa-ui'

/**
 * Locul de unde se preiau mașinile: cauți adresa și primești pinul odată cu ea, muți pinul dacă
 * adresa a nimerit vizavi, sau scrii doar textul. Pinul nu e obligatoriu.
 *
 * Fără comutator de vizibilitate: completarea unei secțiuni numite „Unde ne găsiți" e chiar actul
 * de a publica adresa.
 */
interface PageLocationPanelProps {
  pickup: PickupLocation
  onChange: (pickup: PickupLocation) => void
}

export function PageLocationPanel({ pickup, onChange }: PageLocationPanelProps) {
  const pinned = pickup.latitude !== null && pickup.longitude !== null

  return (
    <div className="p-stack" style={{ gap: 24 }}>
      <section className="p-stack" style={{ gap: 12 }}>
        <h3 className="p-subhead">Adresa</h3>
        {MAPBOX_AVAILABLE ? (
          <AddressSearch
            label="Caută adresa"
            value={pickup.address ?? ''}
            onPick={(result) => onChange({ ...pickup, address: result.label, latitude: result.latitude, longitude: result.longitude })}
          />
        ) : (
          <Field label="Adresa">
            <Input value={pickup.address ?? ''} onChange={(event) => onChange({ ...pickup, address: event.target.value.slice(0, 512) || null })} />
          </Field>
        )}
        {MAPBOX_AVAILABLE && pickup.address && (
          // Mapbox întoarce adresa completă, cu județ și cod poștal; omul își știe adresa mai bine.
          <Field label="Adresa afișată">
            <Input value={pickup.address} onChange={(event) => onChange({ ...pickup, address: event.target.value.slice(0, 512) || null })} />
          </Field>
        )}
      </section>

      <section className="p-stack" style={{ gap: 12 }}>
        <div className="p-row p-row--between" style={{ gap: 16 }}>
          <h3 className="p-subhead">Pinul pe hartă</h3>
          {pinned && (
            <Button size="sm" variant="ghost" icon={LuLocateOff} onClick={() => onChange({ ...pickup, latitude: null, longitude: null })}>
              Scoate pinul
            </Button>
          )}
        </div>
        <PinPicker
          latitude={pickup.latitude}
          longitude={pickup.longitude}
          onChange={(latitude, longitude) => onChange({ ...pickup, latitude, longitude })}
          height={320}
        />
      </section>

      <Field label="Cum ne găsești" hint={`${(pickup.note ?? '').length}/600`}>
        <Textarea
          rows={3}
          placeholder="Intrarea din spatele clădirii, lângă benzinărie. Sună înainte să vii."
          value={pickup.note ?? ''}
          onChange={(event) => onChange({ ...pickup, note: event.target.value.slice(0, 600) || null })}
        />
      </Field>
    </div>
  )
}
