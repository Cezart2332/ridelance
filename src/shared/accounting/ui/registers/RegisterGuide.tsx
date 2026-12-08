import { Tabs } from '../../../../components/dashboard/pfa-ui'

const REGISTER_GUIDE = {
  rjip: { label: 'Încasări și plăți', title: 'Registrul-jurnal de încasări și plăți (RJIP)', description: 'Arată mișcările de bani prin bancă și numerar, pe date și documente. În aplicație se formează din tranzacțiile contabile: importuri bancare, rapoarte Z, documente și operațiuni manuale. Contabilul verifică asocierile și clasificarea; un virament Uber/Bolt nu ține locul tuturor documentelor platformei.' },
  ref: { label: 'Evidență fiscală', title: 'Registrul de evidență fiscală (REF)', description: 'Arată cum sunt agregate veniturile și cheltuielile pentru calculul rezultatului fiscal anual. În aplicație se completează din operațiunile contabile și amortizarea activelor. Nu introduci aceleași sume încă o dată: corecțiile se fac în tranzacții, deductibilitate și active. Deschide un rând pentru a vedea ce operațiuni îl compun.' },
  assets: { label: 'Active și fișe MF', title: 'Active și fișe de mijloc fix', description: 'Aici sunt bunurile urmărite individual, valoarea rămasă și amortizarea. Contabilul înregistrează sau verifică bunul pe baza documentului de achiziție. Fișa MF este documentul individual al unui mijloc fix; obiectele de inventar sunt afișate separat de mijloacele fixe.' },
  inventory: { label: 'Inventar', title: 'Inventarul PFA-ului', description: 'Arată bunurile și valorile constatate la inventariere. Contabilul pornește inventarierea, PFA-ul confirmă ce există și semnalează diferențele, apoi contabilul finalizează. O propunere încă neconfirmată nu este un inventar final.' },
  year: { label: 'Arhivă anuală', title: 'Închiderea anului și arhiva', description: 'Aici urmărești anii contabili și descarci pachetele disponibile după închidere. Registrele curente se consultă în secțiunile de mai sus; arhiva păstrează situațiile anilor închiși.' },
} as const
export type RegisterSection = keyof typeof REGISTER_GUIDE

/** `selfManaged`: PFAlone își ține singur registrele, deci explicațiile despre contabil nu i se aplică. */
export function RegisterGuide({ value, onChange, selfManaged = false }: { value: RegisterSection; onChange: (value: RegisterSection) => void; selfManaged?: boolean }) {
  const guide = REGISTER_GUIDE[value]
  return (
    <section className="ac-card ac-guide">
      <Tabs
        label="Tip de registru"
        value={value}
        onChange={onChange}
        items={(Object.keys(REGISTER_GUIDE) as RegisterSection[]).map((key) => ({ value: key, label: REGISTER_GUIDE[key].label }))}
      />
      <div className="ac-stack ac-stack--sm" style={{ marginTop: 14 }}>
        <h2 className="ac-subtitle">{guide.title}</h2>
        {!selfManaged && <p className="ac-text" style={{ maxWidth: 960 }}>{guide.description}</p>}
      </div>
    </section>
  )
}
