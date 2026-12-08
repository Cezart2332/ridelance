import { Button, Select } from '../../../../components/dashboard/pfa-ui'
import type { ExportFormat } from '../../api/types'

export function ExportButtons({ onExport, busy, csv = false }: { onExport: (format: ExportFormat) => void; busy: boolean; csv?: boolean }) {
  return (
    <div className="ac-row">
      <Button size="sm" disabled={busy} onClick={() => onExport('pdf')}>
        PDF
      </Button>
      <Button size="sm" disabled={busy} onClick={() => onExport('xlsx')}>
        Excel
      </Button>
      {csv && (
        <Button size="sm" disabled={busy} onClick={() => onExport('csv')}>
          CSV
        </Button>
      )}
    </div>
  )
}

export function YearSelect({ years, year, onChange }: { years: number[]; year: number; onChange: (year: number) => void }) {
  return (
    <Select
      aria-label="An"
      value={String(year)}
      onValueChange={(value) => onChange(Number(value))}
      style={{ width: 'auto', minWidth: 120 }}
      options={years.map((option) => ({ value: String(option), label: String(option) }))}
    />
  )
}
