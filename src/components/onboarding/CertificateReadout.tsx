import { useEffect, useState } from 'react'
import { LuCircleCheck } from 'react-icons/lu'

import { documentService, isAiPending, type DocumentSummary } from '../../services/document.service'
import { pfaService, type PfaCompanyInfo } from '../../services/pfa.service'
import { Note } from '../dashboard/pfa-ui'

const FIELD_LABELS: Record<string, string> = {
  cui: 'CUI',
  legal_name: 'Denumire',
  registry_number: 'Nr. Registrul Comerțului',
  holder_name: 'Titular',
  professional_office: 'Sediu profesional',
  caen_codes: 'CAEN',
  authorized_activities: 'Activități autorizate',
  activity_location: 'Locul activității',
  work_points: 'Puncte de lucru',
}

/**
 * Ce am citit din certificatul de înregistrare — strict informativ, fără pas de confirmare:
 * fluxul rămâne document-first, userul doar încarcă, iar adminul verifică la aprobare.
 *
 * În plus confruntăm CUI-ul citit cu registrul ANAF, ca o citire greșită sau un PFA radiat să se
 * vadă aici, nu abia la aprobare.
 */
export function CertificateReadout({
  document,
  title = 'Am citit din certificat',
  /** Verificarea la ANAF se face o singură dată pe dosar, pe certificatul de înregistrare. */
  verifyWithAnaf = true,
}: {
  document: DocumentSummary
  title?: string
  verifyWithAnaf?: boolean
}) {
  const [fields, setFields] = useState<{ key: string; value: string }[] | null>(null)
  const [company, setCompany] = useState<PfaCompanyInfo | null>(null)

  const pending = isAiPending(document)

  useEffect(() => {
    if (pending) return

    let cancelled = false

    const run = async () => {
      try {
        const response = await documentService.getExtractedFields(document.id)
        if (cancelled) return

        const read = response.fields
          .filter((f) => f.effectiveValue !== null && FIELD_LABELS[f.fieldKey] !== undefined)
          .map((f) => ({ key: f.fieldKey, value: f.effectiveValue! }))
        setFields(read)

        // ANAF e o verificare în plus peste OCR, nu o condiție: dacă pică, nu arătăm nimic.
        if (!verifyWithAnaf) return
        const cui = read.find((f) => f.key === 'cui')?.value
        if (!cui) return
        const info = await pfaService.getCompanyInfo(cui)
        if (!cancelled) setCompany(info)
      } catch {
        // Citirea e informativă — o eroare aici nu are ce să blocheze.
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [document.id, pending, verifyWithAnaf])

  if (pending) {
    return (
      <div role="status">
        <p className="o-reading__label">Se citește certificatul…</p>
        <div className="o-progress" aria-hidden />
      </div>
    )
  }

  if (fields === null || fields.length === 0) {
    return null
  }

  return (
    <div className="o-readout">
      <div className="o-readout__head">
        <LuCircleCheck aria-hidden />
        <p className="o-readout__title">{title}</p>
      </div>

      {fields.map((field) => (
        <p key={field.key} className="o-readout__line">
          {FIELD_LABELS[field.key]}: <strong>{field.value}</strong>
        </p>
      ))}

      {company && (
        <p className="o-readout__anaf">
          Confirmat la ANAF: {company.name}
          {company.address ? ` · ${company.address}` : ''}
        </p>
      )}

      {company && !company.isActive && (
        <div style={{ marginTop: 8 }}>
          <Note tone="warn">Atenție: acest CUI figurează ca radiat sau inactiv la ANAF. Scrie-ne dacă e o greșeală.</Note>
        </div>
      )}
    </div>
  )
}
