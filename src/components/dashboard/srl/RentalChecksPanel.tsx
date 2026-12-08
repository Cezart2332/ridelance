import { useCallback, useEffect, useRef, useState } from 'react'

import {
  CHECK_SLOTS,
  checksService,
  SLOT_LABELS,
  type CheckKind,
  type CheckRecord,
  type Checks,
  type CheckSlot,
} from '../../../services/checks.service'
import { openDocument } from '../../common/documentViewerBus'
import { type Rental } from '../../../services/rentals.service'
import { Button, Dialog, Field, Input, Note, Skeleton, Textarea, cx } from '../pfa-ui'
import { Amount, Panel } from '../ui'
import { DateField } from '../../common/DateField'

/**
 * Predarea și primirea unei închirieri, una lângă alta.
 *
 * Comparația e **pur vizuală** (spec §8): două coloane, slot lângă slot, iar cine se uită decide.
 * Nicio detecție automată de daune în V1 — un algoritm care spune „zgârietură" fără să poată fi
 * contestat ar muta o dispută între oameni într-o dispută cu software-ul.
 */

const KIND_LABELS: Record<CheckKind, string> = {
  CheckIn: 'Predare',
  CheckOut: 'Primire',
}

const formatDate = (iso: string): string => new Date(iso).toLocaleDateString('ro-RO')

const isoDate = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

export function RentalChecksPanel({ rental }: { rental: Rental }) {
  const [checks, setChecks] = useState<Checks | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<CheckKind | null>(null)

  const load = useCallback(() => {
    checksService
      .get(rental.id)
      .then(setChecks)
      .catch(() => setError('Nu am putut încărca predarea și primirea.'))
  }, [rental.id])

  useEffect(load, [load])

  if (error) {
    return (
      <Panel title="Predare și primire">
        <Note tone="neg">{error}</Note>
      </Panel>
    )
  }

  if (!checks) {
    return (
      <Panel title="Predare și primire">
        <Skeleton h={160} r={10} />
      </Panel>
    )
  }

  const driven =
    checks.checkIn && checks.checkOut ? checks.checkOut.mileage - checks.checkIn.mileage : null

  return (
    <Panel
      title="Predare și primire"
      subtitle={driven === null ? undefined : `${driven.toLocaleString('ro-RO')} km parcurși`}
    >
      {/* Două coloane, aceleași rânduri: comparația se face din ochi, nu din memorie. */}
      <div className="p-checks">
        <CheckColumn
          kind="CheckIn"
          rentalId={rental.id}
          record={checks.checkIn}
          onEdit={() => setEditing('CheckIn')}
          onPhotoAdded={load}
          disabled={false}
        />
        <CheckColumn
          kind="CheckOut"
          rentalId={rental.id}
          record={checks.checkOut}
          onEdit={() => setEditing('CheckOut')}
          onPhotoAdded={load}
          // Primirea vine după predare. Butonul stins spune de ce, în loc să lase serverul s-o refuze.
          disabled={checks.checkIn === null}
        />
      </div>

      {checks.checkOut && (checks.checkOut.depositWithheldBani ?? 0) > 0 && (
        <div style={{ marginTop: 20 }}>
          <Note tone="warn">
            S-au reținut {((checks.checkOut.depositWithheldBani ?? 0) / 100).toLocaleString('ro-RO')} lei
            din garanție: {checks.checkOut.withholdingReason}
          </Note>
        </div>
      )}

      <CheckDialog
        kind={editing}
        rental={rental}
        existing={editing === 'CheckIn' ? checks.checkIn : checks.checkOut}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null)
          load()
        }}
      />
    </Panel>
  )
}

function CheckColumn({
  kind,
  rentalId,
  record,
  onEdit,
  onPhotoAdded,
  disabled,
}: {
  kind: CheckKind
  rentalId: string
  record: CheckRecord | null
  onEdit: () => void
  onPhotoAdded: () => void
  disabled: boolean
}) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [uploadingSlot, setUploadingSlot] = useState<CheckSlot | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)

  const pick = (slot: CheckSlot) => {
    setUploadingSlot(slot)
    inputRef.current?.click()
  }

  const onFile = async (file: File | undefined) => {
    if (!file || !uploadingSlot) return
    setUploadError(null)
    try {
      await checksService.addPhoto(rentalId, kind, uploadingSlot, file)
      onPhotoAdded()
    } catch (cause) {
      const detail = (cause as { response?: { data?: { detail?: string } } })?.response?.data?.detail
      setUploadError(detail ?? 'Nu am putut urca fotografia.')
    } finally {
      setUploadingSlot(null)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <div className="p-checkcol">
      <div className="p-checkcol__head">
        <span className="p-checkcol__title">{KIND_LABELS[kind]}</span>
        <Button size="sm" variant="ghost" onClick={onEdit} disabled={disabled}>
          {record ? 'Modifică' : 'Consemnează'}
        </Button>
      </div>

      {!record && (
        <p className="p-muted p-small" style={{ margin: 0 }}>
          {disabled ? 'După consemnarea predării.' : 'Neconsemnată.'}
        </p>
      )}

      {record && (
        <div className="p-stack" style={{ gap: 5 }}>
          <Line label="Data" value={formatDate(record.occurredAtUtc)} />
          <Line label="Kilometraj" value={`${record.mileage.toLocaleString('ro-RO')} km`} />
          <Line label="Combustibil" value={record.fuelLevel ?? '—'} />
          <Line
            label="Accesorii"
            value={record.accessories.length > 0 ? record.accessories.join(', ') : '—'}
          />
          {record.notes && <Line label="Observații" value={record.notes} />}

          {kind === 'CheckOut' && (
            <>
              <Line
                label="Garanție returnată"
                value={record.depositReturnedBani == null ? '—' : `${(record.depositReturnedBani / 100).toLocaleString('ro-RO')} lei`}
              />
              <Line
                label="Garanție reținută"
                value={record.depositWithheldBani == null ? '—' : `${(record.depositWithheldBani / 100).toLocaleString('ro-RO')} lei`}
              />
            </>
          )}

          {/* Sloturile se afișează toate, în aceeași ordine pe ambele coloane: o poză lipsă pe o
              parte trebuie să se vadă ca gol, nu prin absența rândului. */}
          {uploadError && (
            <div style={{ marginTop: 8 }}>
              <Note tone="neg">{uploadError}</Note>
            </div>
          )}

          <input
            type="file"
            accept="image/*"
            ref={inputRef}
            onChange={(event) => void onFile(event.target.files?.[0])}
            hidden
          />

          <div className="p-checkslots">
            {CHECK_SLOTS.map((slot) => {
              const photo = record.photos.find((p) => p.slot === slot)
              return (
                <button
                  key={slot}
                  type="button"
                  className={cx('p-checkslot', photo && 'is-filled')}
                  // Plin, se deschide. Gol, cere o poză. Aceeași casetă, două înțelesuri, fără
                  // buton separat care ar dubla numărul de ținte pe ecran.
                  onClick={() =>
                    photo ? openDocument(photo.documentId, `${SLOT_LABELS[slot]}.jpg`) : pick(slot)
                  }
                  disabled={uploadingSlot !== null}
                  title={photo ? `Vezi ${SLOT_LABELS[slot]}` : `Adaugă ${SLOT_LABELS[slot]}`}
                >
                  {uploadingSlot === slot ? '…' : SLOT_LABELS[slot]}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="p-checkline">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}

function CheckDialog({
  kind,
  rental,
  existing,
  onClose,
  onSaved,
}: {
  kind: CheckKind | null
  rental: Rental
  existing: CheckRecord | null
  onClose: () => void
  onSaved: () => void
}) {
  if (!kind) return null

  return (
    <CheckDialogBody
      key={`${kind}-${existing?.id ?? 'new'}`}
      kind={kind}
      rental={rental}
      existing={existing}
      onClose={onClose}
      onSaved={onSaved}
    />
  )
}

function CheckDialogBody({
  kind,
  rental,
  existing,
  onClose,
  onSaved,
}: {
  kind: CheckKind
  rental: Rental
  existing: CheckRecord | null
  onClose: () => void
  onSaved: () => void
}) {
  const [date, setDate] = useState(() =>
    isoDate(existing ? new Date(existing.occurredAtUtc) : new Date()),
  )
  const [mileage, setMileage] = useState(
    existing?.mileage != null ? String(existing.mileage) : String(rental.startMileage ?? ''),
  )
  const [fuel, setFuel] = useState(existing?.fuelLevel ?? rental.fuelLevelAtPickup ?? '')
  const [notes, setNotes] = useState(existing?.notes ?? '')
  const [returned, setReturned] = useState(
    existing?.depositReturnedBani != null ? String(existing.depositReturnedBani / 100) : '',
  )
  const [withheld, setWithheld] = useState(
    existing?.depositWithheldBani != null ? String(existing.depositWithheldBani / 100) : '',
  )
  const [reason, setReason] = useState(existing?.withholdingReason ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isReturn = kind === 'CheckOut'
  const withheldNumber = withheld === '' ? 0 : Number(withheld)

  const save = async () => {
    setSaving(true)
    setError(null)
    try {
      await checksService.save(rental.id, kind, {
        occurredAtUtc: new Date(`${date}T12:00:00Z`).toISOString(),
        mileage: Number(mileage) || 0,
        fuelLevel: fuel.trim() || null,
        // Accesoriile pornesc de la ce s-a convenit în contract; se corectează la fața locului.
        accessories: existing?.accessories ?? rental.accessories,
        notes: notes.trim() || null,
        depositReturnedBani: isReturn && returned !== '' ? Math.round(Number(returned) * 100) : null,
        depositWithheldBani: isReturn && withheld !== '' ? Math.round(Number(withheld) * 100) : null,
        withholdingReason: isReturn ? reason.trim() || null : null,
        extraMileageChargeBani: null,
        otherChargesBani: null,
      })
      onSaved()
    } catch (cause) {
      const detail = (cause as { response?: { data?: { detail?: string } } })?.response?.data?.detail
      setError(detail ?? 'Nu am putut salva.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={KIND_LABELS[kind]}
      width={440}
      onSubmit={() => void save()}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Anulează
          </Button>
          <Button
            variant="primary"
            type="submit"
            loading={saving}
            disabled={saving || (withheldNumber > 0 && reason.trim() === '')}
          >
            {saving ? 'Se salvează…' : 'Salvează'}
          </Button>
        </>
      }
    >
      <div className="p-stack" style={{ gap: 14 }}>
        {error && <Note tone="neg">{error}</Note>}

        <DateField label="Data" value={date} onChange={setDate} />
        <Field label="Kilometraj">
          <Input type="number" value={mileage} onChange={(event) => setMileage(event.target.value)} />
        </Field>
        <Field label="Nivel combustibil">
          <Input value={fuel} onChange={(event) => setFuel(event.target.value)} placeholder="plin, 3/4, 80%" />
        </Field>

        {isReturn && (
          <>
            <div className="p-fields">
              <Field label="Garanție returnată (lei)">
                <Input type="number" value={returned} onChange={(event) => setReturned(event.target.value)} />
              </Field>
              <Field label="Garanție reținută (lei)">
                <Input type="number" value={withheld} onChange={(event) => setWithheld(event.target.value)} />
              </Field>
            </div>

            {withheldNumber > 0 && (
              <Field label="Motivul reținerii *">
                <Textarea value={reason} onChange={(event) => setReason(event.target.value)} rows={2} required />
              </Field>
            )}

            <div className="p-row" style={{ gap: 8, alignItems: 'baseline' }}>
              <span className="p-muted p-small">Garanția din contract:</span>
              <Amount value={rental.depositBani / 100} size="row" />
            </div>
          </>
        )}

        <Field label="Observații">
          <Textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={2} />
        </Field>
      </div>
    </Dialog>
  )
}
