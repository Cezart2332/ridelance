import { InsuranceLinksGrid } from '../../insurance/InsuranceLinksGrid'
import { PageHeader } from '../ui'

export function InsuranceTab() {
  return (
    <div className="p-stack" style={{ gap: 20, width: '100%', maxWidth: 1280, margin: '0 auto' }}>
      <PageHeader title="Asigurări" />
      <InsuranceLinksGrid compact />
    </div>
  )
}
