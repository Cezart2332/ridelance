import { Button, Dialog, Note } from '../../../../components/dashboard/pfa-ui'
import { accountingApi } from '../../api/accountingApi'
import type { DeclarationType, Period } from '../../api/types'
import { formatAmount, formatLei, formatPeriod, formatValidity } from '../../format'
import { DECLARATION_TYPE_LABEL } from '../../statusLabels'
import { ErrorBlock, LoadingBlock } from '../components'
import { useAccountingNav } from '../navigation'
import { useApi } from '../useApi'

/** F4: „De unde vine suma” — liniile de calcul ale unei versiuni, cu linkuri spre documentele sursă. */
export function BreakdownDialog({
  versionId,
  type,
  pfaId,
  period,
  onClose,
}: {
  versionId: string
  type: DeclarationType
  pfaId: string
  period: Period
  onClose: () => void
}) {
  const nav = useAccountingNav()
  const breakdown = useApi(() => accountingApi.declarations.getBreakdown(versionId), [versionId])
  const data = breakdown.data

  const openDocument = (documentId: string) => nav.openPfa(pfaId, 'documente', { luna: period, document: documentId })

  const DocumentLink = ({ id, label }: { id: string; label: string }) => (
    <button type="button" className="ac-linkbtn" onClick={() => openDocument(id)}>
      {label}
    </button>
  )

  return (
    <Dialog
      open
      onClose={onClose}
      title={`De unde vine suma · ${DECLARATION_TYPE_LABEL[type]} · ${formatPeriod(period)}`}
      width={900}
      footer={<Button onClick={onClose}>Închide</Button>}
    >
      {breakdown.error && <ErrorBlock message={breakdown.error} onRetry={breakdown.reload} />}
      {!data && !breakdown.error && <LoadingBlock />}
      {data && (
        <div className="ac-stack">
          <p className="ac-text">{data.explanation}</p>

          {type === 'D390' ? (
            <div className="ac-tablewrap">
              <table className="p-table ac-table--dense">
                <thead>
                  <tr>
                    <th>Tip</th>
                    <th>Țară</th>
                    <th>Cod TVA</th>
                    <th>Furnizor</th>
                    <th className="p-r">Bază</th>
                    <th>Documente</th>
                  </tr>
                </thead>
                <tbody>
                  {data.lines.map((line) => (
                    <tr key={line.id}>
                      <td>{line.operationType}</td>
                      <td>{line.supplierCountry}</td>
                      <td>{line.supplierVatId}</td>
                      <td>{line.supplierName}</td>
                      <td className="p-r ac-num">{formatAmount(line.base)}</td>
                      <td>
                        <DocumentLink id={line.sourceDocumentId} label={line.sourceDocumentLabel} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="ac-tablewrap">
              <table className="p-table ac-table--dense">
                <thead>
                  <tr>
                    <th>Document</th>
                    <th>Calcul</th>
                    {type === 'D100' && <th>Convenție și certificat de rezidență</th>}
                  </tr>
                </thead>
                <tbody>
                  {data.lines.map((line) => (
                    <tr key={line.id}>
                      <td>
                        <DocumentLink id={line.sourceDocumentId} label={line.sourceDocumentLabel} />
                        <span className="ac-caption">
                          {line.supplierName} · {line.supplierVatId}
                        </span>
                      </td>
                      <td className="ac-num ac-nowrap">{line.explanation}</td>
                      {type === 'D100' && (
                        <td>
                          <span className="ac-text">{line.treaty ?? 'Fără convenție'}</span>
                          <span className="ac-caption">
                            {line.residenceCertValidFrom && line.residenceCertValidTo
                              ? `Certificat valabil ${formatValidity(line.residenceCertValidFrom, line.residenceCertValidTo)}`
                              : 'Fără certificat de rezidență'}
                          </span>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {data.warnings.map((warning) => (
            <Note key={warning} tone="warn">
              {warning}
            </Note>
          ))}
          {type === 'D301' && data.excludedRideIncome !== null && (
            <Note tone="accent">Veniturile din curse nu intră în bază: {formatLei(data.excludedRideIncome)}.</Note>
          )}
          <h4 className="ac-subtitle">{type === 'D390' ? '0 lei de plată, doar raportare.' : `Total: ${formatLei(data.total)}`}</h4>
        </div>
      )}
    </Dialog>
  )
}
