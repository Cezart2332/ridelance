import { useEffect, useState } from 'react'
import { LuCheck, LuPencil } from 'react-icons/lu'

import { documentService, type ExtractedField } from '../../../../services/document.service'
import { Badge, Button, Field, IconButton, Input } from '../../pfa-ui'

const FIELD_LABELS: Record<string, string> = {
  // Buletin
  full_name: 'Nume complet',
  nume: 'Nume',
  prenume: 'Prenume',
  cnp: 'CNP',
  date_of_birth: 'Data nașterii',
  serie_act: 'Seria CI',
  numar_act: 'Numărul CI',
  autoritate_emitenta: 'Emis de',
  data_emiterii: 'Data emiterii',
  data_expirarii: 'Data expirării',
  domiciliu_judet: 'Județ',
  domiciliu_localitate: 'Localitate',
  domiciliu_strada: 'Strada',
  domiciliu_numar: 'Număr',
  domiciliu_bloc: 'Bloc',
  domiciliu_scara: 'Scara',
  domiciliu_etaj: 'Etaj',
  domiciliu_apartament: 'Apartament',
  // Permis, atestat și alte acte personale
  category_b_obtained_on: 'Categoria B din',
  permis_emis_la_4a: 'Permis emis la (4a)',
  driving_categories: 'Categorii',
  licence_expires_on: 'Permis valabil până la',
  titular: 'Titular',
  titular_nume: 'Nume titular',
  titular_prenume: 'Prenume titular',
  titular_data_nasterii: 'Data nașterii titularului',
  cnp_titular: 'CNP titular',
  atestat_expires_on: 'Atestat valabil până la',
  unitate_emitenta: 'Unitatea emitentă',
  cod_parafa_medic: 'Parafa medicului',
  concluzie: 'Concluzie',
  judet: 'Județ',
  // PFA
  cui: 'CUI',
  legal_name: 'Denumire PFA',
  registry_number: 'Nr. registrul comerțului',
  holder_name: 'Titular PFA',
  professional_office: 'Sediu profesional',
  caen_codes: 'Coduri CAEN',
  authorized_activities: 'Activități autorizate',
  activity_location: 'Locul activității',
  work_points: 'Puncte de lucru',
  iban: 'IBAN',
  // Vehicul
  plate_number: 'Nr. înmatriculare',
  vin: 'Serie șasiu (VIN)',
  make: 'Marcă',
  model: 'Model',
  data_prima_inmatriculare: 'Prima înmatriculare (B)',
  data_inmatriculare: 'Înmatriculare (I)',
  itp_valabil_pana_la_toate: 'Vize ITP',
  authorization_number: 'Nr. autorizație',
  authorization_expires_on: 'Autorizație valabilă până la',
  copy_conforma_number: 'Nr. copie conformă',
  copy_conforma_expires_on: 'Copie conformă valabilă până la',
}

const fieldLabel = (key: string) => FIELD_LABELS[key] ?? key

function FieldRow({ field, onSaved }: { field: ExtractedField; onSaved: () => void }) {
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(field.effectiveValue ?? '')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  const pct = Math.round(field.effectiveConfidence * 100)
  const lowConfidence = field.reviewState === 'NeedsManualReview'
  const confirmed = field.confirmedSource !== 'None'

  const tone = confirmed ? 'pos' : lowConfidence ? 'warn' : 'neutral'
  const chipLabel = confirmed
    ? `Confirmat (${field.confirmedSource === 'Admin' ? 'admin' : 'client'})`
    : lowConfidence
      ? `De verificat · ${pct}%`
      : `Din document · ${pct}%`

  const save = async () => {
    if (!reason.trim()) return
    setBusy(true)
    try {
      await documentService.correctExtractedField(field.id, value || null, reason.trim())
      setEditing(false)
      setReason('')
      onSaved()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="p-xfield">
      <div className="p-xfield__row">
        <span className="p-xfield__key">{fieldLabel(field.fieldKey)}</span>
        <span className="p-xfield__val">{field.effectiveValue || '—'}</span>
        <Badge tone={tone}>{chipLabel}</Badge>
        {!field.isSensitive && !editing && (
          <IconButton
            size="sm"
            icon={LuPencil}
            label="Corectează"
            onClick={() => {
              setValue(field.effectiveValue ?? '')
              setEditing(true)
            }}
          />
        )}
      </div>

      {editing && (
        <div className="p-xfield__edit">
          <Field label="Valoare corectă">
            <Input value={value} onChange={(e) => setValue(e.target.value)} />
          </Field>
          <Field label="Motiv (obligatoriu)">
            <Input value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
          <div className="p-row" style={{ gap: 6, alignSelf: 'end' }}>
            <Button variant="primary" size="sm" icon={LuCheck} disabled={busy || !reason.trim()} loading={busy} onClick={save}>
              Salvează
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
              Renunță
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * Datele extrase automat (OCR) ale unui document, cu corectare de către admin. Se montează abia când
 * adminul le deschide din rândul documentului, deci cererea pleacă doar atunci.
 */
export default function AdminExtractedFields({ documentId }: { documentId: string }) {
  const [fields, setFields] = useState<ExtractedField[] | null>(null)

  const load = () => {
    documentService
      .getExtractedFieldsAdmin(documentId)
      .then((r) => setFields(r.fields))
      .catch(() => setFields([]))
  }

  useEffect(load, [documentId])

  return (
    <div className="p-xfields">
      {fields === null ? (
        <span className="p-xs p-muted">Se încarcă…</span>
      ) : fields.length === 0 ? (
        <span className="p-xs p-muted">Nu s-a citit nimic din document.</span>
      ) : (
        fields.map((f) => <FieldRow key={f.id} field={f} onSaved={load} />)
      )}
    </div>
  )
}
