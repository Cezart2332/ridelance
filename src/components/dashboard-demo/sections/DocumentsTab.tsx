import { LuCircleAlert, LuCircleCheck, LuDownload, LuPlus, LuTriangleAlert } from 'react-icons/lu'

import { Badge, Button, Card, IconButton } from '../../dashboard/pfa-ui'

interface MockDocument {
  id: string;
  originalFileName: string;
  category: string;
  status: string;
  fileSize: number;
  uploadedAtUtc: string;
  expiresAtUtc?: string | null;
}

interface MainDocConfig {
  id: string;
  title: string;
  categories: string[];
  primaryCategory: string;
  tooltip?: string;
  complianceNote?: string;
  purchaseLink?: string;
}

const PERSONAL_PFA_DOCS: MainDocConfig[] = [
  {
    id: 'registration_certificate',
    title: 'Certificat de înregistrare (CAEN 4933)',
    categories: ['CertificatInregistrare'],
    primaryCategory: 'CertificatInregistrare',
    tooltip: 'Certificat de înregistrare din care să reiasă cod CAEN 4933.',
  },
  {
    id: 'constatator',
    title: 'Certificat constatator (CAEN 4933)',
    categories: ['CertificatConstatator'],
    primaryCategory: 'CertificatConstatator',
    tooltip: 'Certificat constatator cu domeniul de activitate CAEN 4933.',
  },
  {
    id: 'alt_transport',
    title: 'Certificat de atestare profesională (Atestat)',
    categories: ['AtestatTransport', 'AtestatSofer'],
    primaryCategory: 'AtestatTransport',
    tooltip: 'Certificatul de atestare profesională al conducătorilor auto.',
  },
  {
    id: 'criminal_record',
    title: 'Cazier judiciar al conducătorilor auto',
    categories: ['CazierJudiciar'],
    primaryCategory: 'CazierJudiciar',
    tooltip: 'Original, valabilitate 6 luni.',
  },
  {
    id: 'medical_cert',
    title: 'Aviz medical și psihologic al titularului',
    categories: ['AdeverintaMedicala'],
    primaryCategory: 'AdeverintaMedicala',
    tooltip: 'Aviz medical și psihologic al persoanei fizice titulare.',
  },
  {
    id: 'arr_payment',
    title: 'Dovada plății tarifului de eliberare ARR',
    categories: ['DovadaPlataArr'],
    primaryCategory: 'DovadaPlataArr',
    tooltip: 'Dovada plății tarifului de eliberare — 300 lei.',
  },
]

const CONFORMITY_DOCS: MainDocConfig[] = [
  {
    id: 'transport_authorization',
    title: 'Autorizația pentru transport alternativ',
    categories: ['AutorizatieTransportAlternativ'],
    primaryCategory: 'AutorizatieTransportAlternativ',
  },
  {
    id: 'registration_document',
    title: 'Certificatul de înmatriculare (Talon)',
    categories: ['Talon', 'ITP'],
    primaryCategory: 'Talon',
  },
  {
    id: 'car_identity_book',
    title: 'Cartea de identitate a autoturismului (toate paginile)',
    categories: ['CarteIdentitateAuto'],
    primaryCategory: 'CarteIdentitateAuto',
  },
  {
    id: 'vehicle_contract_conformity',
    title: 'Contract de închiriere / comodat autentificat / leasing',
    categories: ['ContractVehicul'],
    primaryCategory: 'ContractVehicul',
  },
  {
    id: 'leasing_agreement',
    title: 'Acord de leasing',
    categories: ['AcordLeasing'],
    primaryCategory: 'AcordLeasing',
    complianceNote: 'După caz.',
  },
  {
    id: 'conformity_payment',
    title: 'Dovada plății tarif copie conformă și ecusoane',
    categories: ['DovadaPlataCopieConformaEcusoane'],
    primaryCategory: 'DovadaPlataCopieConformaEcusoane',
    complianceNote: '1 an: 116 lei; 2 ani: 216 lei; 3 ani: 316 lei.',
  },
]

const VEHICLE_DOCS: MainDocConfig[] = [
  {
    id: 'talon',
    title: 'Talon (ITP 6 luni)',
    categories: ['Talon', 'ITP'],
    primaryCategory: 'Talon',
    tooltip: 'Certificat de înmatriculare / Talon cu ITP valabil 6 luni.',
  },
  {
    id: 'rca',
    title: 'RCA',
    categories: ['RCA'],
    primaryCategory: 'RCA',
    tooltip: 'Poliță de asigurare de răspundere civilă auto.',
  },
  {
    id: 'copie_conforma',
    title: 'Copie conformă',
    categories: ['CopieConforma'],
    primaryCategory: 'CopieConforma',
    tooltip: 'Copie conformă valabilă pentru vehicul.',
  },
  {
    id: 'ecuson_uber',
    title: 'Ecuson Uber',
    categories: ['EcusonUber'],
    primaryCategory: 'EcusonUber',
    tooltip: 'Ecuson eliberat de operatorul Uber.',
  },
  {
    id: 'ecuson_bolt',
    title: 'Ecuson Bolt',
    categories: ['EcusonBolt'],
    primaryCategory: 'EcusonBolt',
    tooltip: 'Ecuson eliberat de operatorul Bolt.',
  },
  {
    id: 'passenger_insurance',
    title: 'Asigurare calatori si bagaje',
    categories: ['AsigurareCalatori'],
    primaryCategory: 'AsigurareCalatori',
    tooltip: 'Asigurare de persoane și bagaje.',
    complianceNote: 'Optional pentru Uber, obligatoriu pentru Bolt.',
    purchaseLink: '#',
  },
  {
    id: 'vehicle_contract',
    title: 'Contract de comodat / de închiriere vehicul',
    categories: ['ContractVehicul'],
    primaryCategory: 'ContractVehicul',
    tooltip: 'Contract justificativ pentru utilizarea vehiculului.',
  },
]

type Tone = 'accent' | 'neutral' | 'neg'

function statusTone(status: string): Tone {
  const s = status.toLowerCase()
  if (s === 'approved' || s === 'verified' || s === 'valid') return 'accent'
  if (s === 'pending' || s === 'in verificare') return 'neutral'
  return 'neg'
}

function statusLabel(status: string): string {
  const s = status.toLowerCase()
  if (s === 'approved' || s === 'verified' || s === 'valid') return 'Valid'
  if (s === 'pending' || s === 'in verificare') return 'În verificare'
  return 'Lipsă'
}

type ExpiryState = 'valid' | 'soon30' | 'soon7' | 'expired'

function getExpiryState(expiresAtUtc: string | null | undefined): ExpiryState | null {
  if (!expiresAtUtc) return null
  const expiry = new Date(expiresAtUtc)
  const now = new Date()
  const diffMs = expiry.getTime() - now.getTime()
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24))
  if (diffDays < 0) return 'expired'
  if (diffDays <= 7) return 'soon7'
  if (diffDays <= 30) return 'soon30'
  return 'valid'
}

function ExpiryBadge({ expiresAtUtc }: { expiresAtUtc?: string | null }) {
  const state = getExpiryState(expiresAtUtc)
  if (!state) return null

  const formatted = new Date(expiresAtUtc!).toLocaleDateString('ro-RO', { day: '2-digit', month: '2-digit', year: 'numeric' })
  const config = {
    expired: { tone: 'neg' as const, icon: LuCircleAlert, label: 'Expirat', title: `Expirat la ${formatted}` },
    soon7: { tone: 'neg' as const, icon: LuTriangleAlert, label: `Exp. ${formatted}`, title: `Expiră la ${formatted}` },
    soon30: { tone: 'neutral' as const, icon: LuTriangleAlert, label: `Exp. ${formatted}`, title: `Expiră la ${formatted}` },
    valid: { tone: 'accent' as const, icon: LuCircleCheck, label: `Exp. ${formatted}`, title: `Expiră la ${formatted}` },
  }[state]
  const IconCmp = config.icon

  return (
    <span title={config.title}>
      <Badge tone={config.tone}>
        <IconCmp aria-hidden />
        {config.label}
      </Badge>
    </span>
  )
}

interface DocumentsTabProps {
  onNavigate?: (section: string) => void
}

export function DocumentsTab({ onNavigate }: DocumentsTabProps) {
  // Static read-only mockup data
  const documents: MockDocument[] = [
    {
      id: 'demo_cert_inreg',
      originalFileName: 'certificat_inregistrare_caen_4933.pdf',
      category: 'CertificatInregistrare',
      status: 'Valid',
      fileSize: 520000,
      uploadedAtUtc: '2026-06-12T09:00:00.000Z',
    },
    {
      id: 'demo_constatator',
      originalFileName: 'certificat_constatator_caen_4933.pdf',
      category: 'CertificatConstatator',
      status: 'Valid',
      fileSize: 610000,
      uploadedAtUtc: '2026-06-12T09:05:00.000Z',
    },
    {
      id: 'demo_med',
      originalFileName: 'adeverinta_medicala_semnata.pdf',
      category: 'AdeverintaMedicala',
      status: 'Valid',
      fileSize: 840000,
      uploadedAtUtc: '2026-06-12T09:20:00.000Z',
    },
    {
      id: 'demo_cazier',
      originalFileName: 'cazier_judiciar_curat.pdf',
      category: 'CazierJudiciar',
      status: 'Valid',
      fileSize: 1040000,
      uploadedAtUtc: '2026-06-12T09:30:00.000Z',
    },
    {
      id: 'demo_atestat',
      originalFileName: 'atestat_transport_alternativ.pdf',
      category: 'AtestatTransport',
      status: 'In verificare',
      fileSize: 720000,
      uploadedAtUtc: '2026-06-12T09:40:00.000Z',
    },
    {
      id: 'demo_autorizatie',
      originalFileName: 'autorizatie_transport_alternativ.pdf',
      category: 'AutorizatieTransportAlternativ',
      status: 'Valid',
      fileSize: 940000,
      uploadedAtUtc: '2026-06-12T10:00:00.000Z',
    },
    {
      id: 'demo_talon',
      originalFileName: 'talon_itp_6_luni.pdf',
      category: 'Talon',
      status: 'Valid',
      fileSize: 310000,
      uploadedAtUtc: '2026-06-12T10:10:00.000Z',
      expiresAtUtc: '2026-12-12T00:00:00.000Z',
    },
    {
      id: 'demo_civ',
      originalFileName: 'carte_identitate_auto_toate_paginile.pdf',
      category: 'CarteIdentitateAuto',
      status: 'Valid',
      fileSize: 1180000,
      uploadedAtUtc: '2026-06-12T10:12:00.000Z',
    },
    {
      id: 'demo_rca',
      originalFileName: 'polita_rca_ridelance.pdf',
      category: 'RCA',
      status: 'Valid',
      fileSize: 280000,
      uploadedAtUtc: '2026-06-12T10:20:00.000Z',
      expiresAtUtc: '2026-07-15T00:00:00.000Z',
    },
    {
      id: 'demo_copie',
      originalFileName: 'copie_conforma_vehicul.pdf',
      category: 'CopieConforma',
      status: 'Valid',
      fileSize: 470000,
      uploadedAtUtc: '2026-06-12T10:25:00.000Z',
      expiresAtUtc: '2027-06-12T00:00:00.000Z',
    },
    {
      id: 'demo_ecuson_u',
      originalFileName: 'ecuson_uber_2026.png',
      category: 'EcusonUber',
      status: 'In verificare',
      fileSize: 640000,
      uploadedAtUtc: '2026-06-12T10:30:00.000Z',
    },
    {
      id: 'demo_asig_calatori',
      originalFileName: 'asigurare_calatori_bagaje.pdf',
      category: 'AsigurareCalatori',
      status: 'Valid',
      fileSize: 360000,
      uploadedAtUtc: '2026-06-12T10:35:00.000Z',
      expiresAtUtc: '2027-06-12T00:00:00.000Z',
    },
    {
      id: 'demo_comodat_car',
      originalFileName: 'contract_comodat_auto.pdf',
      category: 'ContractVehicul',
      status: 'Valid',
      fileSize: 42100,
      uploadedAtUtc: '2026-06-12T10:40:00.000Z',
    }
  ]

  // Maps a main doc config to its latest matching uploaded document
  const findDocForConfig = (config: MainDocConfig) => {
    const matches = documents.filter((doc) => config.categories.includes(doc.category))
    if (matches.length === 0) return null
    return matches.sort((a, b) => new Date(b.uploadedAtUtc).getTime() - new Date(a.uploadedAtUtc).getTime())[0]
  }

  // Determine all categories handled in main lists
  const allMainCategories = new Set<string>()
  PERSONAL_PFA_DOCS.forEach((d) => d.categories.forEach((c) => allMainCategories.add(c)))
  CONFORMITY_DOCS.forEach((d) => d.categories.forEach((c) => allMainCategories.add(c)))
  VEHICLE_DOCS.forEach((d) => d.categories.forEach((c) => allMainCategories.add(c)))

  const otherDocuments = documents.filter((doc) => {
    // Collect all main categories dynamically
    const mainCats = new Set<string>()
    PERSONAL_PFA_DOCS.forEach((d) => d.categories.forEach((c) => mainCats.add(c)))
    CONFORMITY_DOCS.forEach((d) => d.categories.forEach((c) => mainCats.add(c)))
    VEHICLE_DOCS.forEach((d) => d.categories.forEach((c) => mainCats.add(c)))
    return !mainCats.has(doc.category)
  })

  // Classify custom documents into PFA and Vehicle categories
  const isVehicleOtherDoc = (doc: MockDocument) => {
    const name = doc.originalFileName.toLowerCase()
    return name.includes('vehicul') || name.includes('auto') || name.includes('masina') || name.includes('talon') || name.includes('car') || name.includes('ecuson')
  }

  const pfaOtherDocs = otherDocuments.filter(d => !isVehicleOtherDoc(d))
  const vehicleOtherDocs = otherDocuments.filter(d => isVehicleOtherDoc(d))

  const formatDocumentCategory = (category: string) => {
    switch (category) {
      case 'CertificatInregistrare': return 'Certificat de Înregistrare'
      case 'CertificatConstatator': return 'Certificat constatator'
      case 'DovadaPlataArr': return 'Dovada plății tarif ARR'
      case 'AutorizatieTransportAlternativ': return 'Autorizație transport alternativ'
      case 'Talon': return 'Talon / Certificat de înmatriculare'
      case 'CarteIdentitateAuto': return 'Cartea de identitate a autoturismului'
      case 'ContractVehicul': return 'Contract închiriere / comodat / leasing'
      case 'AcordLeasing': return 'Acord de leasing'
      case 'DovadaPlataCopieConformaEcusoane': return 'Dovada plății copie conformă și ecusoane'
      case 'CopieConforma': return 'Copie conformă'
      case 'CarteIdentitate': return 'Carte de Identitate'
      case 'Buletin': return 'Buletin / CI'
      case 'PermisConducere': return 'Permis de Conducere'
      case 'AtestatTransport': return 'Atestat Transport'
      case 'AtestatSofer': return 'Atestat Șofer'
      case 'AdeverintaMedicala': return 'Adeverință Medicală'
      case 'CazierJudiciar': return 'Cazier Judiciar'
      case 'ITP': return 'ITP Valid'
      case 'RCA': return 'Poliță RCA'
      case 'EcusonUber': return 'Ecuson Uber'
      case 'EcusonBolt': return 'Ecuson Bolt'
      case 'AsigurareCalatori': return 'Asigurare Călători'
      default: return 'Alt Document'
    }
  }

  const renderDocRow = (config: MainDocConfig) => {
    const doc = findDocForConfig(config)

    return (
      <div key={config.id} className="p-demo-doc">
        <div className="p-demo-doc__row">
          <div className="p-demo-doc__text">
            <strong title={config.tooltip} style={{ cursor: config.tooltip ? 'help' : undefined }}>
              {config.title}
            </strong>
            {doc && (
              <small className="p-ellipsis" title={doc.originalFileName}>
                {doc.originalFileName}
              </small>
            )}
          </div>
          <div className="p-demo-doc__actions">
            {doc ? (
              <>
                <ExpiryBadge expiresAtUtc={doc.expiresAtUtc} />
                <Badge tone={statusTone(doc.status)}>{statusLabel(doc.status)}</Badge>
                <Button size="sm" variant="ghost" icon={LuDownload}>
                  Descarcă
                </Button>
              </>
            ) : (
              <Badge tone="neg">Lipsă</Badge>
            )}
            <IconButton icon={LuPlus} label="Încarcă document" size="sm" outline />
          </div>
        </div>
        {config.complianceNote && <p className="p-demo-doc__note">{config.complianceNote}</p>}
        {config.purchaseLink && (
          <Button variant="link" size="sm" onClick={() => onNavigate?.('support')}>
            Solicită detalii
          </Button>
        )}
      </div>
    )
  }

  const renderOtherDocList = (docsList: MockDocument[]) => (
    <div className="p-demo-docs-list">
      {docsList.map((doc) => (
        <div key={doc.id} className="p-demo-doc">
          <div className="p-demo-doc__row">
            <div className="p-demo-doc__text">
              <strong className="p-ellipsis" title={doc.originalFileName}>
                {doc.originalFileName}
              </strong>
              <small>
                {formatDocumentCategory(doc.category)} · {(doc.fileSize / 1024).toFixed(0)} KB
              </small>
            </div>
            <div className="p-demo-doc__actions">
              <ExpiryBadge expiresAtUtc={doc.expiresAtUtc} />
              <Badge tone={statusTone(doc.status)}>{statusLabel(doc.status)}</Badge>
              <Button size="sm" variant="ghost" icon={LuDownload}>
                Descarcă
              </Button>
            </div>
          </div>
        </div>
      ))}
    </div>
  )

  return (
    <div className="p-demo-docgrid">
      <Card
        title="Documente Autorizație Transport Alternativ"
        footer={
          <Button size="sm" icon={LuPlus}>
            Încarcă alt document PFA
          </Button>
        }
      >
        <div className="p-demo-docs-list">{PERSONAL_PFA_DOCS.map(renderDocRow)}</div>
        {pfaOtherDocs.length > 0 && (
          <div className="p-demo-docs-more">
            <h3 className="p-section-label">Alte documente personale / PFA</h3>
            {renderOtherDocList(pfaOtherDocs)}
          </div>
        )}
      </Card>

      <Card title="Documente Copie Conformă și Ecusoane">
        <div className="p-demo-docs-list">{CONFORMITY_DOCS.map(renderDocRow)}</div>
      </Card>

      <Card
        title="Documente vehicul"
        footer={
          <Button size="sm" icon={LuPlus}>
            Încarcă alt document vehicul
          </Button>
        }
      >
        <div className="p-demo-docs-list">{VEHICLE_DOCS.map(renderDocRow)}</div>
        {vehicleOtherDocs.length > 0 && (
          <div className="p-demo-docs-more">
            <h3 className="p-section-label">Alte documente vehicul</h3>
            {renderOtherDocList(vehicleOtherDocs)}
          </div>
        )}
      </Card>
    </div>
  )
}
