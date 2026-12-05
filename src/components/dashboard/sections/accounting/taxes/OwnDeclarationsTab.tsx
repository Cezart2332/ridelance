import { useState } from 'react'
import { LuDownload, LuFileText } from 'react-icons/lu'

import { documentService } from '../../../../../services/document.service'
import { ownDeclarationsService, type OwnGenerationResult } from '../../../../../services/ownDeclarations.service'
import { formatDate } from '../../../../../shared/accounting/format'
import { useApi } from '../../../../../shared/accounting/ui/useApi'
import { getErrorMessage } from '../../../../../utils/errorHandler'
import { Button, Card, Empty, Money, Note, Select, Skeleton } from '../../../pfa-ui'

const MONTHS = ['Ianuarie', 'Februarie', 'Martie', 'Aprilie', 'Mai', 'Iunie', 'Iulie', 'August', 'Septembrie', 'Octombrie', 'Noiembrie', 'Decembrie']
const periodLabel = (period: string) => (period.length === 4 ? `Anul ${period}` : `${MONTHS[Number(period.slice(5, 7)) - 1]} ${period.slice(0, 4)}`)

/** Ultima lună încheiată: declarațiile lunare se fac doar după sfârșitul lunii. */
function lastClosedMonth(): { year: number; month: number } {
  const now = new Date()
  const previous = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  return { year: previous.getFullYear(), month: previous.getMonth() + 1 }
}

/**
 * PFAlone: generează D100, D301, D390 (lunare) și D212 (anuală) din ce a trecut el;
 * XML-ul îl descarcă și îl depune singur în SPV. D700 ține de onboarding.
 */
export function OwnDeclarationsTab() {
  const closed = lastClosedMonth()
  const [year, setYear] = useState(closed.year)
  const [month, setMonth] = useState(closed.month)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<OwnGenerationResult | null>(null)
  const [error, setError] = useState('')
  const list = useApi(() => ownDeclarationsService.list(year), [year])

  const run = async (work: () => Promise<OwnGenerationResult>) => {
    setBusy(true)
    setError('')
    setResult(null)
    try {
      setResult(await work())
      list.reload()
    } catch (cause) {
      setError(getErrorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  const period = `${year}-${String(month).padStart(2, '0')}`
  const years = Array.from({ length: 4 }, (_, index) => closed.year - index)

  return (
    <>
      <div className="p-filters">
        <Select aria-label="An" value={year} onChange={(e) => setYear(Number(e.target.value))}>
          {years.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </Select>
        <Select aria-label="Luna" value={month} onChange={(e) => setMonth(Number(e.target.value))}>
          {MONTHS.map((label, index) => (
            <option key={label} value={index + 1}>
              {label}
            </option>
          ))}
        </Select>
        <Button variant="primary" loading={busy} onClick={() => void run(() => ownDeclarationsService.generateMonthly(period))}>
          Generează lunare
        </Button>
        <Button disabled={busy} onClick={() => void run(() => ownDeclarationsService.generateAnnual(year))}>
          Generează D212 {year}
        </Button>
      </div>

      {result && <Note tone={result.generated ? 'pos' : 'warn'}>{result.message}</Note>}
      {(error || list.error) && <Note tone="neg">{error || list.error}</Note>}

      <Card flush bare title={`Generate în ${year}`}>
        {list.loading ? (
          <div className="p-stack p-stack--sm" style={{ padding: 16 }}>
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} h={36} />
            ))}
          </div>
        ) : list.data && list.data.length > 0 ? (
          <div className="p-table-wrap">
            <table className="p-table">
              <thead>
                <tr>
                  <th>Declarație</th>
                  <th>Perioada</th>
                  <th className="p-r">De plată</th>
                  <th>Termen</th>
                  <th className="p-r">XML</th>
                </tr>
              </thead>
              <tbody>
                {list.data.map((item) => (
                  <tr key={item.declarationId}>
                    <td className="p-strong p-mono">{item.type}</td>
                    <td className="p-muted">{periodLabel(item.period)}</td>
                    <td className="p-r">
                      <Money value={item.amount} />
                    </td>
                    <td className="p-num">{item.dueDate ? formatDate(item.dueDate) : '—'}</td>
                    <td className="p-r">
                      {item.xmlDocumentId ? (
                        <Button size="sm" variant="ghost" icon={LuDownload} onClick={() => void documentService.downloadAndSave(item.xmlDocumentId!, `${item.type}_${item.period}.xml`)}>
                          Descarcă
                        </Button>
                      ) : (
                        <span className="p-subtle">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty icon={LuFileText} title={`Nicio declarație generată în ${year}`} />
        )}
      </Card>
    </>
  )
}
